import type { NextApiRequest, NextApiResponse } from 'next'
import { llm, MODEL } from '../../../lib/llm'
import { getSession, persistSession, addDebugEntry } from '../../../lib/fsm/userFsmManager'
import { runAgentLoop } from '../../../lib/agent/agentLoop'
import { requireAuth, getProgress, saveProgress, getUserById } from '../../../lib/auth'
import type { ChatMessage } from '../../../lib/types'
import { broadcast } from '../../../lib/ws'

const llmCtx = { llm, model: MODEL }

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  if (req.method === 'OPTIONS') return res.status(200).end()
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const auth = requireAuth(req)

  const { sessionId, conversation, debug, stream: useStream } = req.body as {
    sessionId: string
    conversation: ChatMessage[]
    debug?: boolean
    stream?: boolean
  }

  const session = getSession(sessionId)
  if (!session) {
    return res.status(404).json({ error: 'Session not found. Please restart the lesson.' })
  }

  const { userFsm, courseFsm, markdownContent } = session

  // Get learner name
  let learnerName: string | undefined
  let userId: string | undefined
  if (auth?.type === 'learner') {
    const user = getUserById(auth.userId)
    learnerName = user?.name
    userId = auth.userId
  }

  // Check if learner's course is already completed (readonly)
  if (userId) {
    const progress = getProgress(userId)
    if (progress?.status === 'completed') {
      return res.status(403).json({ error: 'Course is already completed. Chat is read-only.' })
    }
  }

  try {
    const shouldDebug = auth?.type === 'admin' ? debug : false
    const result = await runAgentLoop(llmCtx, courseFsm, userFsm, conversation, false, markdownContent, shouldDebug, learnerName)

    // Persist chat history to disk
    for (const entry of result.debugLog) {
      addDebugEntry(sessionId, entry)
    }
    addDebugEntry(sessionId, {
      timestamp: new Date().toISOString(),
      type: 'user_message',
      role: 'student',
      content: conversation[conversation.length - 1]?.content ?? '',
      visibleToUser: true,
    })
    addDebugEntry(sessionId, {
      timestamp: new Date().toISOString(),
      type: 'agent_response',
      role: 'teacher',
      content: result.message,
      visibleToUser: true,
    })
    persistSession(sessionId)

    // Save progress for authenticated learners
    if (userId) {
      const progress = getProgress(userId)
      if (progress) {
        const courseId = userFsm.courseId
        if (!progress.questions[courseId]) {
          progress.questions[courseId] = {
            sessionId,
            messages: [],
            completed: false,
          }
        }
        const now = new Date().toISOString()
        progress.questions[courseId].messages = conversation
          .filter(m => m.role !== 'separator')
          .map(m => ({ role: m.role, content: m.content, timestamp: (m as any).timestamp || now }))
          .concat([{ role: 'teacher', content: result.message, timestamp: now }])
        progress.questions[courseId].userFsm = result.userFsm
        progress.questions[courseId].completed = result.lessonComplete

        progress.flags.totalCheatingAttempts = result.userFsm.behaviorFlags.totalCheatingAttempts
        progress.flags.totalRandomGuesses = result.userFsm.behaviorFlags.totalRandomGuesses
        progress.flags.isEscalated = result.userFsm.behaviorFlags.isEscalated
        progress.lastActiveAt = now

        saveProgress(progress)

        broadcast({
          type: 'learner_update',
          userId,
          status: progress.status,
          courseId,
          lessonComplete: result.lessonComplete,
          flags: progress.flags,
        })
      }
    }

    // SSE streaming mode
    if (useStream) {
      res.setHeader('Content-Type', 'text/event-stream')
      res.setHeader('Cache-Control', 'no-cache')
      res.setHeader('Connection', 'keep-alive')
      res.setHeader('X-Accel-Buffering', 'no')
      res.flushHeaders()

      // Stream message in chunks (split by sentences/phrases for natural feel)
      const chunks = splitIntoChunks(result.message)
      for (const chunk of chunks) {
        res.write(`data: ${JSON.stringify({ type: 'token', content: chunk })}\n\n`)
        // Small delay for natural typing feel
        await new Promise(r => setTimeout(r, 30 + Math.random() * 40))
      }

      // Send final event with metadata
      res.write(`data: ${JSON.stringify({
        type: 'done',
        message: result.message,
        userFsm: result.userFsm,
        lessonComplete: result.lessonComplete,
        debugLog: result.debugLog,
      })}\n\n`)

      return res.end()
    }

    // Non-streaming mode (backwards compatible)
    return res.status(200).json({
      message: result.message,
      userFsm: result.userFsm,
      lessonComplete: result.lessonComplete,
      debugLog: result.debugLog,
    })
  } catch (err) {
    console.error('[chat/reply] Error:', err)
    if (useStream) {
      res.write(`data: ${JSON.stringify({ type: 'error', error: 'Agent loop failed' })}\n\n`)
      return res.end()
    }
    return res.status(500).json({ error: 'Agent loop failed' })
  }
}

/**
 * Split a message into natural chunks for streaming.
 * Splits on sentence boundaries and punctuation for a natural feel.
 */
function splitIntoChunks(text: string): string[] {
  const chunks: string[] = []
  // Split on sentence-ending punctuation, keeping the delimiter
  const parts = text.split(/(?<=[。！？.!?\n])\s*/)

  for (const part of parts) {
    if (!part) continue
    // Further split long sentences into smaller chunks (~20-40 chars)
    if (part.length > 50) {
      // Split on commas, semicolons, colons, or Chinese commas
      const subParts = part.split(/(?<=[，,；;：:\s])\s*/)
      for (const sub of subParts) {
        if (sub) chunks.push(sub)
      }
    } else {
      chunks.push(part)
    }
  }

  return chunks.length > 0 ? chunks : [text]
}
