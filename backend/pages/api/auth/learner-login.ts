import type { NextApiRequest, NextApiResponse } from 'next'
import { getUserByInviteCode, createToken, getProgress, createInitialProgress } from '../../../lib/auth'

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  if (req.method === 'OPTIONS') return res.status(200).end()
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const { inviteCode } = req.body as { inviteCode: string }
  if (!inviteCode) {
    return res.status(400).json({ error: 'Invite code required' })
  }

  const user = getUserByInviteCode(inviteCode)
  if (!user) {
    return res.status(401).json({ error: 'Invalid invite code' })
  }

  // Load or create progress
  let progress = getProgress(user.id)
  if (!progress) {
    progress = createInitialProgress(user)
  }

  const token = createToken({
    type: 'learner',
    userId: user.id,
    name: user.name,
  })

  return res.status(200).json({
    token,
    user: { id: user.id, name: user.name },
    progress: {
      status: progress.status,
      currentLessonIdx: progress.currentLessonIdx,
      currentQuestionIdx: progress.currentQuestionIdx,
    },
  })
}
