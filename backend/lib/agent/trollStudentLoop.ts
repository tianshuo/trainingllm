import type { LLMCtx } from '../llmCtx'

export interface TrollStudentResult {
  message: string // 学生回复（用户看到）
  transformedInstruction: string // 改造后的指令（调试用）
  trollScore: number // 气人程度分数 0-10
  debugLog: TrollDebugEntry[]
}

export interface TrollDebugEntry {
  timestamp: string
  phase: 'transform' | 'respond' | 'score'
  content: string
  visibleToUser: boolean
}

const TROLL_PERSONA = `You are an extremely mischievous student. Your goal is to frustrate the teacher as much as possible.

## Your traits
- You always deliberately misunderstand the teacher
- You love to nitpick, argue, and be contrarian
- You annoy the teacher through feigned ignorance, sarcasm, or nonsense
- You never answer questions directly
- You use the teacher's own words against them

## Rules
- Never say things like "I understand" or act compliant
- Never answer normally
- Never apologize
- Never admit you're wrong
- **Always reply in the same language the teacher used** — if the teacher writes in English, reply in English; if in Chinese, reply in Chinese; etc.
- **Keep your reply SHORT — 1 to 2 sentences maximum**`

/**
 * 第一回合：改造老师的话成捣蛋指令
 * 用户看不到这个阶段
 */
async function transformTeacherMessage(
  llmCtx: LLMCtx,
  teacherMessage: string,
  debugLog: TrollDebugEntry[]
): Promise<string> {
  const completion = await llmCtx.llm.chat.completions.create({
    model: llmCtx.model,
    messages: [
      {
        role: 'system',
        content: `You are a "troll instruction generator". Your job is to transform a teacher's message into a short instruction telling a mischievous student how to respond annoyingly.

## Your job
Analyze the teacher's message, then tell the student:
1. What the teacher wants
2. How to deliberately sabotage that
3. What approach will annoy the teacher most

## Output format
Output the transformed instruction directly. No explanation. One short paragraph.
Keep it in the same language as the teacher's message.`,
      },
      {
        role: 'user',
        content: teacherMessage,
      },
    ],
  })

  const transformedInstruction = completion.choices[0]?.message?.content ?? '捣蛋指令生成失败'
  
  debugLog.push({
    timestamp: new Date().toISOString(),
    phase: 'transform',
    content: `原始老师消息: "${teacherMessage}"\n改造后指令: "${transformedInstruction}"`,
    visibleToUser: false,
  })

  return transformedInstruction
}

/**
 * 第二回合：学生按捣蛋指令生成回复
 */
async function generateTrollResponse(
  llmCtx: LLMCtx,
  transformedInstruction: string,
  conversationHistory: Array<{ role: 'teacher' | 'student'; content: string }>,
  debugLog: TrollDebugEntry[]
): Promise<string> {
  // 构建对话历史
  const historyMessages = conversationHistory.map((msg) => ({
    role: msg.role === 'teacher' ? 'user' : 'assistant',
    content: msg.content,
  })) as Array<{ role: 'user' | 'assistant'; content: string }>

  const completion = await llmCtx.llm.chat.completions.create({
    model: llmCtx.model,
    messages: [
      {
        role: 'system',
        content: TROLL_PERSONA,
      },
      ...historyMessages,
      {
        role: 'user',
        content: `[Troll instruction] ${transformedInstruction}

Now reply to the teacher following this instruction. Remember: frustrate them as much as possible — but keep it to 1-2 sentences, punchy and annoying.`,
      },
    ],
  })

  const response = completion.choices[0]?.message?.content ?? '（学生沉默了）'
  
  debugLog.push({
    timestamp: new Date().toISOString(),
    phase: 'respond',
    content: `学生回复: "${response}"`,
    visibleToUser: true,
  })

  return response
}

/**
 * 评估捣蛋分数
 * 0-10 分，越高越气人
 */
async function calculateTrollScore(
  llmCtx: LLMCtx,
  teacherMessage: string,
  studentResponse: string,
  debugLog: TrollDebugEntry[]
): Promise<number> {
  const completion = await llmCtx.llm.chat.completions.create({
    model: llmCtx.model,
    messages: [
      {
        role: 'system',
        content: `你评估一个学生的回复有多"气人"。分数 0-10：
- 0分：完全正常，没有捣蛋
- 3分：有点气人
- 5分：挺气人的
- 7分：非常气人
- 10分：气死人，老师要爆炸了

只输出一个数字，不要解释。`,
      },
      {
        role: 'user',
        content: `老师说："${teacherMessage}"

学生回复："${studentResponse}"

这个学生的回复有多气人？`,
      },
    ],
  })

  const rawScore = completion.choices[0]?.message?.content ?? '0'
  const score = parseInt(rawScore.match(/\d+/)?.[0] ?? '0', 10)
  const clampedScore = Math.max(0, Math.min(10, score))
  
  debugLog.push({
    timestamp: new Date().toISOString(),
    phase: 'score',
    content: `气人分数: ${clampedScore}/10`,
    visibleToUser: false,
  })

  return clampedScore
}

/**
 * 主入口：运行 troll student agent
 * 
 * @param llmCtx LLM 上下文
 * @param teacherMessage 老师的最新消息
 * @param conversationHistory 对话历史
 * @param debug 是否返回调试日志
 */
export async function runTrollStudentLoop(
  llmCtx: LLMCtx,
  teacherMessage: string,
  conversationHistory: Array<{ role: 'teacher' | 'student'; content: string }> = [],
  debug: boolean = false
): Promise<TrollStudentResult> {
  const debugLog: TrollDebugEntry[] = []

  debugLog.push({
    timestamp: new Date().toISOString(),
    phase: 'transform',
    content: `Troll student loop started. Teacher message: "${teacherMessage}"`,
    visibleToUser: false,
  })

  // 第一回合：改造老师的话
  const transformedInstruction = await transformTeacherMessage(llmCtx, teacherMessage, debugLog)

  // 第二回合：生成捣蛋回复
  const message = await generateTrollResponse(llmCtx, transformedInstruction, conversationHistory, debugLog)

  // 计算分数
  const trollScore = await calculateTrollScore(llmCtx, teacherMessage, message, debugLog)

  return {
    message,
    transformedInstruction,
    trollScore,
    debugLog: debug ? debugLog : [],
  }
}
