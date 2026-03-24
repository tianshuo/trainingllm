import type { NextApiRequest, NextApiResponse } from 'next'
import { listQuestions, getLessonMeta, updateLessonMeta, deleteLesson } from '../../../../lib/lessons'

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, DELETE, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  if (req.method === 'OPTIONS') return res.status(200).end()

  const lessonId = req.query.lessonId as string

  if (req.method === 'GET') {
    const meta = getLessonMeta(lessonId)
    if (!meta) return res.status(404).json({ error: 'Lesson not found' })
    const questions = listQuestions(lessonId)
    return res.status(200).json({ id: lessonId, ...meta, questions })
  }

  if (req.method === 'PUT') {
    const { title } = req.body as { title?: string }
    const meta = updateLessonMeta(lessonId, { title })
    if (!meta) return res.status(404).json({ error: 'Lesson not found' })
    return res.status(200).json({ id: lessonId, ...meta })
  }

  if (req.method === 'DELETE') {
    const ok = deleteLesson(lessonId)
    if (!ok) return res.status(404).json({ error: 'Lesson not found' })
    return res.status(200).json({ success: true })
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
