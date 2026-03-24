import type { NextApiRequest, NextApiResponse } from 'next'
import { listQuestions, createQuestion } from '../../../../../lib/lessons'

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  if (req.method === 'OPTIONS') return res.status(200).end()

  const lessonId = req.query.lessonId as string

  if (req.method === 'GET') {
    return res.status(200).json(listQuestions(lessonId))
  }

  if (req.method === 'POST') {
    try {
      const { content } = req.body as { content?: string }
      const question = createQuestion(lessonId, content)
      return res.status(201).json(question)
    } catch (err: any) {
      return res.status(404).json({ error: err.message })
    }
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
