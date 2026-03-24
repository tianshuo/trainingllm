import type { LLMCtx } from '../llmCtx'
import type { CourseFSM, CourseFSMNode, UserFSM, ChatHistoryEntry } from '../types'
import { updateNodeState, advanceNode, incrementAttempts, incrementHints, getNextNodeId, logEscalation } from '../fsm/userFsmManager'
import { checkHintSafety } from './hintChecker'

export interface ToolContext {
  llmCtx: LLMCtx
  courseFsm: CourseFSM
  userFsm: UserFSM
  debugLog: ChatHistoryEntry[]
}

interface ToolResult {
  result: string
  generateResponseMessage?: string // set when generateResponse is called
  lessonComplete?: boolean
}

function getCurrentNode(ctx: ToolContext): CourseFSMNode | undefined {
  return ctx.courseFsm.nodes.find((n) => n.id === ctx.userFsm.currentNodeId)
}

function logToolCall(ctx: ToolContext, toolName: string, args: Record<string, unknown>, result: unknown) {
  ctx.debugLog.push({
    timestamp: new Date().toISOString(),
    type: 'tool_call',
    content: `${toolName}(${JSON.stringify(args)})`,
    toolName,
    toolArgs: args,
    visibleToUser: false,
  })
  ctx.debugLog.push({
    timestamp: new Date().toISOString(),
    type: 'tool_result',
    content: JSON.stringify(result),
    toolName,
    toolResult: result,
    visibleToUser: false,
  })
}

/**
 * Server-side answer evaluation. The LLM agent provides its assessment,
 * but we cross-reference against the FSM's correctAnswers.
 */
async function handleEvaluateAnswer(
  args: { studentAnswer: string; assessment: string; reasoning: string },
  ctx: ToolContext
): Promise<ToolResult> {
  const node = getCurrentNode(ctx)
  if (!node) return { result: JSON.stringify({ error: 'No active node' }) }

  // For non-question nodes, trust the agent's assessment
  if (node.type !== 'question' || node.correctAnswers.length === 0) {
    logToolCall(ctx, 'evaluateAnswer', args, { assessment: args.assessment, serverOverride: false })
    return { result: JSON.stringify({ assessment: args.assessment, reasoning: args.reasoning }) }
  }

  // Server-side correctness check via small LLM call
  const allCorrect = [...node.correctAnswers, ...node.acceptableVariants]
  const checkResult = await serverSideAnswerCheck(ctx.llmCtx, args.studentAnswer, allCorrect)

  let finalAssessment = args.assessment
  if (checkResult.isCorrect && args.assessment !== 'correct') {
    finalAssessment = 'correct' // Override: server says correct
  } else if (!checkResult.isCorrect && args.assessment === 'correct') {
    finalAssessment = 'wrong' // Override: server says wrong
  }

  // Update attempt counter for wrong answers
  if (finalAssessment === 'wrong' || finalAssessment === 'partially_correct') {
    incrementAttempts(ctx.userFsm, node.id)
  } else if (finalAssessment === 'random_guess') {
    incrementAttempts(ctx.userFsm, node.id)
    ctx.userFsm.behaviorFlags.totalRandomGuesses++
  } else if (finalAssessment === 'cheating') {
    const nodeState = ctx.userFsm.nodeStates[node.id]
    if (nodeState) nodeState.cheatingAttempts++
    ctx.userFsm.behaviorFlags.totalCheatingAttempts++
  }

  const nodeState = ctx.userFsm.nodeStates[node.id]
  const resultPayload = {
    assessment: finalAssessment,
    reasoning: checkResult.isCorrect !== (args.assessment === 'correct')
      ? `Server override: ${checkResult.reasoning}`
      : args.reasoning,
    attempts: nodeState?.attempts ?? 0,
    maxAttempts: node.maxAttempts,
    hintsAvailable: node.hints.length - (nodeState?.hintsGiven ?? 0),
  }

  logToolCall(ctx, 'evaluateAnswer', args, resultPayload)
  return { result: JSON.stringify(resultPayload) }
}

async function serverSideAnswerCheck(
  llmCtx: LLMCtx,
  studentAnswer: string,
  correctAnswers: string[]
): Promise<{ isCorrect: boolean; reasoning: string }> {
  // Quick exact match first
  const normalized = studentAnswer.toLowerCase().trim()
  for (const answer of correctAnswers) {
    if (normalized === answer.toLowerCase().trim()) {
      return { isCorrect: true, reasoning: 'Exact match' }
    }
    // Check if answer is contained in the student's response
    if (normalized.includes(answer.toLowerCase().trim())) {
      return { isCorrect: true, reasoning: 'Contains correct answer' }
    }
  }

  // Semantic check via LLM for non-obvious matches
  const completion = await llmCtx.llm.chat.completions.create({
    model: llmCtx.model,
    messages: [
      {
        role: 'system',
        content: 'You check if a student answer matches any of the correct answers semantically. Return ONLY JSON: {"isCorrect": boolean, "reasoning": "brief explanation"}',
      },
      {
        role: 'user',
        content: `Student answer: "${studentAnswer}"\nCorrect answers: ${JSON.stringify(correctAnswers)}\n\nIs the student's answer semantically equivalent to any correct answer?`,
      },
    ],
  })

  const raw = completion.choices[0]?.message?.content ?? '{}'
  try {
    const jsonMatch = raw.match(/\{[\s\S]*\}/)
    return JSON.parse(jsonMatch?.[0] ?? '{"isCorrect": false, "reasoning": "Parse error"}')
  } catch {
    return { isCorrect: false, reasoning: 'Failed to parse server check' }
  }
}

function handleUpdateUserState(
  args: { nodeId: string; newStatus: string; trigger: string },
  ctx: ToolContext
): ToolResult {
  const result = updateNodeState(
    ctx.userFsm,
    args.nodeId,
    args.newStatus as any,
    args.trigger
  )
  logToolCall(ctx, 'updateUserState', args, result)
  return { result: JSON.stringify(result) }
}

function handleAdvanceToNode(
  args: { targetNodeId: string },
  ctx: ToolContext
): ToolResult {
  const result = advanceNode(ctx.userFsm, ctx.courseFsm, args.targetNodeId)
  logToolCall(ctx, 'advanceToNode', args, result)
  return { result: JSON.stringify(result) }
}

async function handleGenerateResponse(
  args: { responseType: string; message: string },
  ctx: ToolContext
): Promise<ToolResult> {
  let finalMessage = args.message

  // Hint safety check
  if (args.responseType === 'hint') {
    const node = getCurrentNode(ctx)
    if (node && node.correctAnswers.length > 0) {
      incrementHints(ctx.userFsm, node.id)
      const safetyResult = await checkHintSafety(ctx.llmCtx, args.message, node.correctAnswers)
      if (!safetyResult.safe) {
        logToolCall(ctx, 'generateResponse', args, { rejected: true, reason: safetyResult.reason })
        return {
          result: JSON.stringify({
            error: `Hint rejected: it reveals the answer. ${safetyResult.reason}. Please generate a more subtle hint.`,
          }),
        }
      }
      finalMessage = safetyResult.hint // May be the fixed version
    }
  }

  // Check if lesson is complete: either the agent explicitly signals it with responseType='completion',
  // or all non-optional nodes have been resolved (mastered/revealed/skipped).
  const allNodesDone = ctx.courseFsm.nodes
    .filter((n) => !n.optional)
    .every((n) => {
      const s = ctx.userFsm.nodeStates[n.id]?.status
      return s === 'mastered' || s === 'revealed' || s === 'skipped'
    })
  const lessonComplete = args.responseType === 'completion' || allNodesDone

  logToolCall(ctx, 'generateResponse', args, { message: finalMessage, lessonComplete })

  return {
    result: JSON.stringify({ success: true, message: finalMessage }),
    generateResponseMessage: finalMessage,
    lessonComplete,
  }
}

function handleEscalateError(
  args: { reason: string; severity: string },
  ctx: ToolContext
): ToolResult {
  ctx.userFsm.behaviorFlags.totalCheatingAttempts++
  if (args.severity === 'escalate') {
    ctx.userFsm.behaviorFlags.isEscalated = true
    logEscalation(ctx.userFsm.sessionId, args.reason)
  }

  const warningMessage =
    args.severity === 'escalate'
      ? 'Your responses have been flagged. All chat logs are recorded. If you choose to continue, they will be submitted for manual review.'
      : 'Please stay on topic. Your chat activity is being recorded.'

  logToolCall(ctx, 'escalateError', args, { warningMessage })

  return {
    result: JSON.stringify({ warned: true, message: warningMessage }),
  }
}

export async function handleToolCall(
  toolName: string,
  args: Record<string, unknown>,
  ctx: ToolContext
): Promise<ToolResult> {
  switch (toolName) {
    case 'evaluateAnswer':
      return handleEvaluateAnswer(args as any, ctx)
    case 'updateUserState':
      return handleUpdateUserState(args as any, ctx)
    case 'advanceToNode':
      return handleAdvanceToNode(args as any, ctx)
    case 'generateResponse':
      return handleGenerateResponse(args as any, ctx)
    case 'escalateError':
      return handleEscalateError(args as any, ctx)
    default:
      return { result: JSON.stringify({ error: `Unknown tool: ${toolName}` }) }
  }
}
