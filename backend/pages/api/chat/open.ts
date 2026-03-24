import type { NextApiRequest, NextApiResponse } from 'next'
import fs from 'fs'
import { llm, MODEL } from '../../../lib/llm'
import { generateCourseFsm } from '../../../lib/fsm/generateCourseFsm'
import { createSession } from '../../../lib/fsm/userFsmManager'
import { runAgentLoop } from '../../../lib/agent/agentLoop'
import { resolveQuestionPath } from '../../../lib/lessons'
import { requireAuth, getProgress, saveProgress, createInitialProgress, getUserById } from '../../../lib/auth'
import type { CourseFSM } from '../../../lib/types'
import { broadcast } from '../../../lib/ws'

const llmCtx = { llm, model: MODEL }

function splitIntoChunks(text: string): string[] {
  const chunks: string[] = []
  const parts = text.split(/(?<=[。！？.!?\n])\s*/)
  for (const part of parts) {
    if (!part) continue
    if (part.length > 50) {
      const subParts = part.split(/(?<=[，,；;：:\s])\s*/)
      for (const sub of subParts) { if (sub) chunks.push(sub) }
    } else {
      chunks.push(part)
    }
  }
  return chunks.length > 0 ? chunks : [text]
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  if (req.method === 'OPTIONS') return res.status(200).end()
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const auth = requireAuth(req)

  const { courseId, previousResult, debug, stream: useStream } = req.body as {
    courseId: string
    previousResult?: { correct: boolean; questionNumber: number }
    debug?: boolean
    stream?: boolean
  }

  const paths = resolveQuestionPath(courseId)
  if (!paths) return res.status(404).json({ error: 'Course not found' })
  const { mdPath, fsmPath } = paths

  // Determine learner name for prompt injection
  let learnerName: string | undefined
  let userId: string | undefined
  if (auth?.type === 'learner') {
    const user = getUserById(auth.userId)
    learnerName = user?.name
    userId = auth.userId
  }

  try {
    const markdown = fs.readFileSync(mdPath, 'utf-8')

    let courseFsm: CourseFSM
    if (fs.existsSync(fsmPath)) {
      courseFsm = JSON.parse(fs.readFileSync(fsmPath, 'utf-8'))
    } else {
      courseFsm = await generateCourseFsm(llmCtx, courseId, markdown)
      fs.writeFileSync(fsmPath, JSON.stringify(courseFsm, null, 2))
    }

    // Check if learner has existing progress for this question
    let progress = userId ? getProgress(userId) : null
    const existingQP = progress?.questions[courseId]

    if (existingQP?.sessionId && existingQP.messages.length > 0 && !existingQP.completed) {
      // Resume existing session — return saved messages
      return res.status(200).json({
        message: '',
        sessionId: existingQP.sessionId,
        courseFsm,
        userFsm: existingQP.userFsm,
        resumeMessages: existingQP.messages,
        resumed: true,
      })
    }

    const { userFsm } = createSession(courseFsm, markdown)

    // Only pass debug for non-learner or explicitly enabled
    const shouldDebug = auth?.type === 'admin' ? debug : false
    const result = await runAgentLoop(llmCtx, courseFsm, userFsm, [], true, markdown, shouldDebug, learnerName)

    // Save progress for authenticated learners
    if (userId) {
      if (!progress) {
        const user = getUserById(userId)
        if (user) progress = createInitialProgress(user)
      }
      if (progress) {
        progress.status = 'in_progress'
        progress.lastActiveAt = new Date().toISOString()
        progress.questions[courseId] = {
          sessionId: userFsm.sessionId,
          messages: [{ role: 'teacher', content: result.message, timestamp: new Date().toISOString() }],
          completed: false,
          userFsm: result.userFsm,
          courseFsm,
          markdownContent: markdown,
        }
        saveProgress(progress)
        broadcast({ type: 'learner_update', userId, status: 'in_progress', courseId })
      }
    }

    // SSE streaming mode
    if (useStream) {
      res.setHeader('Content-Type', 'text/event-stream')
      res.setHeader('Cache-Control', 'no-cache')
      res.setHeader('Connection', 'keep-alive')
      res.setHeader('X-Accel-Buffering', 'no')
      res.flushHeaders()

      const chunks = splitIntoChunks(result.message)
      for (const chunk of chunks) {
        res.write(`data: ${JSON.stringify({ type: 'token', content: chunk })}\n\n`)
        await new Promise(r => setTimeout(r, 30 + Math.random() * 40))
      }

      res.write(`data: ${JSON.stringify({
        type: 'done',
        message: result.message,
        sessionId: userFsm.sessionId,
        courseFsm,
        userFsm: result.userFsm,
        debugLog: result.debugLog,
      })}\n\n`)

      return res.end()
    }

    return res.status(200).json({
      message: result.message,
      sessionId: userFsm.sessionId,
      courseFsm,
      userFsm: result.userFsm,
      debugLog: result.debugLog,
    })
  } catch (err) {
    console.error('[chat/open] Error:', err)
    if (useStream) {
      res.write(`data: ${JSON.stringify({ type: 'error', error: 'Failed to start lesson' })}\n\n`)
      return res.end()
    }
    return res.status(500).json({ error: 'Failed to start lesson' })
  }
}
