import type { NextApiRequest, NextApiResponse } from 'next'
import { validateAdmin, createToken } from '../../../lib/auth'

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  if (req.method === 'OPTIONS') return res.status(200).end()
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const { username, password } = req.body as { username: string; password: string }
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password required' })
  }

  const admin = validateAdmin(username, password)
  if (!admin) {
    return res.status(401).json({ error: 'Invalid credentials' })
  }

  const token = createToken({
    type: 'admin',
    userId: username,
    username,
    name: admin.name,
  })

  return res.status(200).json({ token, name: admin.name, username })
}
