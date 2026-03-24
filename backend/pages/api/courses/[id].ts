import type { NextApiRequest, NextApiResponse } from 'next'
import fs from 'fs'
import path from 'path'

const COURSES_DIR = process.env.COURSES_DIR as string

function cors(res: NextApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, DELETE, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
}

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  cors(res)
  if (req.method === 'OPTIONS') return res.status(200).end()

  const { id } = req.query as { id: string }
  const filepath = path.join(COURSES_DIR, `${id}.md`)

  if (req.method === 'GET') {
    if (!fs.existsSync(filepath)) return res.status(404).json({ error: 'Not found' })
    const content = fs.readFileSync(filepath, 'utf-8')
    return res.status(200).json({ id, filename: `${id}.md`, content })
  }

  if (req.method === 'PUT') {
    const { content } = req.body as { content: string }
    fs.writeFileSync(filepath, content, 'utf-8')
    return res.status(200).json({ id, filename: `${id}.md`, content })
  }

  if (req.method === 'DELETE') {
    if (!fs.existsSync(filepath)) return res.status(404).json({ error: 'Not found' })
    fs.unlinkSync(filepath)
    return res.status(200).json({ success: true })
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
