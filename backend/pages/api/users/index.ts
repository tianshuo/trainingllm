import type { NextApiRequest, NextApiResponse } from 'next'
import { requireAdmin, getUsers, createUser } from '../../../lib/auth'

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  if (req.method === 'OPTIONS') return res.status(200).end()

  const admin = requireAdmin(req)
  if (!admin) return res.status(401).json({ error: 'Admin access required' })

  if (req.method === 'GET') {
    const users = getUsers()
    return res.status(200).json(users)
  }

  if (req.method === 'POST') {
    const { name, phone, assignedLesson } = req.body as { name: string; phone?: string; assignedLesson?: string }
    if (!name?.trim()) {
      return res.status(400).json({ error: 'Name is required' })
    }
    const user = createUser(name.trim(), phone?.trim() || undefined, admin.username!, assignedLesson || undefined)
    return res.status(201).json(user)
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
