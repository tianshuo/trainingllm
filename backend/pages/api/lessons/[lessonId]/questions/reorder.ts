import type { NextApiRequest, NextApiResponse } from 'next'
import { reorderQuestions } from '../../../../../lib/lessons'

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  if (req.method === 'OPTIONS') return res.status(200).end()
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const lessonId = req.query.lessonId as string
  const { ids } = req.body as { ids: string[] }
  reorderQuestions(lessonId, ids)
  return res.status(200).json({ success: true })
}
