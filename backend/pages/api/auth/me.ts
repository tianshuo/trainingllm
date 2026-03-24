import type { NextApiRequest, NextApiResponse } from 'next'
import { requireAuth, getProgress, getUserById } from '../../../lib/auth'

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  if (req.method === 'OPTIONS') return res.status(200).end()
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })

  const auth = requireAuth(req)
  if (!auth) return res.status(401).json({ error: 'Unauthorized' })

  if (auth.type === 'admin') {
    return res.status(200).json({ type: 'admin', username: auth.username, name: auth.name })
  }

  const user = getUserById(auth.userId)
  if (!user) return res.status(401).json({ error: 'User not found' })

  const progress = getProgress(auth.userId)

  return res.status(200).json({
    type: 'learner',
    user: { id: user.id, name: user.name },
    progress: progress ? {
      status: progress.status,
      currentLessonIdx: progress.currentLessonIdx,
      currentQuestionIdx: progress.currentQuestionIdx,
    } : null,
  })
}
