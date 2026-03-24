import type { NextApiRequest, NextApiResponse } from 'next'
import { requireLearner, getProgress, saveProgress } from '../../../lib/auth'
import { broadcast } from '../../../lib/ws'

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  if (req.method === 'OPTIONS') return res.status(200).end()
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const auth = requireLearner(req)
  if (!auth) return res.status(401).json({ error: 'Learner access required' })

  const { currentLessonIdx, currentQuestionIdx, allDone } = req.body as {
    currentLessonIdx: number
    currentQuestionIdx: number
    allDone?: boolean
  }

  const progress = getProgress(auth.userId)
  if (!progress) return res.status(404).json({ error: 'Progress not found' })

  progress.currentLessonIdx = currentLessonIdx
  progress.currentQuestionIdx = currentQuestionIdx
  progress.lastActiveAt = new Date().toISOString()

  if (allDone) {
    progress.status = 'completed'
    progress.completedAt = new Date().toISOString()
  }

  saveProgress(progress)

  broadcast({
    type: 'learner_update',
    userId: auth.userId,
    status: progress.status,
    currentLessonIdx,
    currentQuestionIdx,
    allDone,
  })

  return res.status(200).json({ success: true })
}
