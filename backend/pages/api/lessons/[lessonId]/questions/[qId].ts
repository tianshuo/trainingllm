import type { NextApiRequest, NextApiResponse } from 'next'
import { getQuestion, updateQuestion, deleteQuestion } from '../../../../../lib/lessons'

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, DELETE, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  if (req.method === 'OPTIONS') return res.status(200).end()

  const lessonId = req.query.lessonId as string
  const qId = req.query.qId as string

  if (req.method === 'GET') {
    const q = getQuestion(lessonId, qId)
    if (!q) return res.status(404).json({ error: 'Question not found' })
    return res.status(200).json(q)
  }

  if (req.method === 'PUT') {
    const { content } = req.body as { content: string }
    const q = updateQuestion(lessonId, qId, content)
    if (!q) return res.status(404).json({ error: 'Question not found' })
    return res.status(200).json(q)
  }

  if (req.method === 'DELETE') {
    const ok = deleteQuestion(lessonId, qId)
    if (!ok) return res.status(404).json({ error: 'Question not found' })
    return res.status(200).json({ success: true })
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
