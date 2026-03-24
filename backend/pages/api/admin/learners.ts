import type { NextApiRequest, NextApiResponse } from 'next'
import { requireAdmin, getAllProgress } from '../../../lib/auth'

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  if (req.method === 'OPTIONS') return res.status(200).end()
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })

  const admin = requireAdmin(req)
  if (!admin) return res.status(401).json({ error: 'Admin access required' })

  const all = getAllProgress()
  const result = all.map(p => {
    // Count student messages across all questions
    let messageCount = 0
    for (const qp of Object.values(p.questions)) {
      messageCount += (qp.messages ?? []).filter((m: any) => m.role === 'student').length
    }

    // Find earliest question start as startedAt
    let startedAt: string | undefined
    for (const qp of Object.values(p.questions)) {
      if (qp.messages?.length) {
        const first = qp.messages.find((m: any) => m.timestamp)
        if (first?.timestamp && (!startedAt || first.timestamp < startedAt)) {
          startedAt = first.timestamp
        }
      }
    }
    // Fallback: use lastActiveAt if status is in_progress but no timestamps yet
    if (!startedAt && p.status !== 'not_started') {
      startedAt = p.lastActiveAt
    }

    return {
      userId: p.userId,
      userName: p.userName,
      name: p.user.name,
      phone: p.user.phone,
      inviteCode: p.user.inviteCode,
      status: p.status,
      currentLessonIdx: p.currentLessonIdx,
      currentQuestionIdx: p.currentQuestionIdx,
      flags: p.flags,
      lastActiveAt: p.lastActiveAt,
      startedAt,
      completedAt: p.completedAt,
      questionsCompleted: Object.values(p.questions).filter(q => q.completed).length,
      questionsTotal: Object.keys(p.questions).length,
      messageCount,
    }
  })

  return res.status(200).json(result)
}
