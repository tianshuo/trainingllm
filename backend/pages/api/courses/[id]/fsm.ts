import type { NextApiRequest, NextApiResponse } from 'next'
import fs from 'fs'
import path from 'path'

const COURSES_DIR = process.env.COURSES_DIR as string

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  if (req.method === 'OPTIONS') return res.status(200).end()
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })

  const courseId = req.query.id as string
  const fsmPath = path.join(COURSES_DIR, `${courseId}.fsm.json`)

  if (!fs.existsSync(fsmPath)) return res.status(404).json({ error: 'FSM not found. Generate it first.' })

  const fsm = JSON.parse(fs.readFileSync(fsmPath, 'utf-8'))
  return res.status(200).json(fsm)
}
