import type { NextApiRequest, NextApiResponse } from 'next'
import { requireAdmin, deleteUser, getUserById } from '../../../lib/auth'

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, DELETE, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  if (req.method === 'OPTIONS') return res.status(200).end()

  const admin = requireAdmin(req)
  if (!admin) return res.status(401).json({ error: 'Admin access required' })

  const { id } = req.query as { id: string }

  if (req.method === 'GET') {
    const user = getUserById(id)
    if (!user) return res.status(404).json({ error: 'User not found' })
    return res.status(200).json(user)
  }

  if (req.method === 'DELETE') {
    const deleted = deleteUser(id)
    if (!deleted) return res.status(404).json({ error: 'User not found' })
    return res.status(200).json({ success: true })
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
