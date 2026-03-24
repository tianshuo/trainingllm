import type { NextApiRequest, NextApiResponse } from 'next'
import { requireAdmin, getProgress, getUserById } from '../../../../lib/auth'

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  if (req.method === 'OPTIONS') return res.status(200).end()
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })

  const admin = requireAdmin(req)
  if (!admin) return res.status(401).json({ error: 'Admin access required' })

  const { id } = req.query as { id: string }

  const user = getUserById(id)
  if (!user) return res.status(404).json({ error: 'User not found' })

  const progress = getProgress(id)
  if (!progress) {
    return res.status(200).json({
      user,
      progress: null,
      chatLog: [],
    })
  }

  // Build a flat chat log from all question progress
  const chatLog: Array<{ courseId: string; messages: any[]; completed: boolean }> = []
  for (const [courseId, qp] of Object.entries(progress.questions)) {
    chatLog.push({
      courseId,
      messages: qp.messages,
      completed: qp.completed,
    })
  }

  return res.status(200).json({
    user,
    progress,
    chatLog,
  })
}
