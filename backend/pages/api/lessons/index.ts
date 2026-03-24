import type { NextApiRequest, NextApiResponse } from 'next'
import { listLessons, createLesson } from '../../../lib/lessons'

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  if (req.method === 'OPTIONS') return res.status(200).end()

  if (req.method === 'GET') {
    return res.status(200).json(listLessons())
  }

  if (req.method === 'POST') {
    const { title } = req.body as { title?: string }
    const lesson = createLesson(title ?? 'New Lesson')
    return res.status(201).json(lesson)
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
