import type { NextApiRequest, NextApiResponse } from 'next'
import { requireLearner, getProgress } from '../../../lib/auth'

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  if (req.method === 'OPTIONS') return res.status(200).end()
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })

  const auth = requireLearner(req)
  if (!auth) return res.status(401).json({ error: 'Learner access required' })

  const progress = getProgress(auth.userId)
  if (!progress) return res.status(404).json({ error: 'Progress not found' })

  return res.status(200).json(progress)
}
