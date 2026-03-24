import type { NextApiRequest, NextApiResponse } from 'next'
import fs from 'fs'
import { resolveQuestionPath } from '../../../lib/lessons'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  if (req.method === 'OPTIONS') return res.status(200).end()
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const { courseId } = req.body as { courseId: string }
  const paths = resolveQuestionPath(courseId)
  if (!paths) return res.status(404).json({ error: 'Course not found' })

  if (!fs.existsSync(paths.fsmPath)) {
    return res.status(404).json({ error: 'FSM not generated yet' })
  }

  const fsm = JSON.parse(fs.readFileSync(paths.fsmPath, 'utf-8'))
  return res.status(200).json(fsm)
}
