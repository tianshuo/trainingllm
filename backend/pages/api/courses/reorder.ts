import type { NextApiRequest, NextApiResponse } from 'next'
import fs from 'fs'
import path from 'path'

const COURSES_DIR = process.env.COURSES_DIR as string

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  if (req.method === 'OPTIONS') return res.status(200).end()
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const { ids } = req.body as { ids: string[] }

  // Read all contents first
  const contents: Record<string, string> = {}
  for (const id of ids) {
    const fp = path.join(COURSES_DIR, `${id}.md`)
    if (fs.existsSync(fp)) contents[id] = fs.readFileSync(fp, 'utf-8')
  }

  // Write to temp files to avoid rename conflicts
  for (let i = 0; i < ids.length; i++) {
    const content = contents[ids[i]]
    if (content !== undefined) {
      fs.writeFileSync(path.join(COURSES_DIR, `__tmp_${i + 1}.md`), content, 'utf-8')
    }
  }

  // Remove originals
  for (const id of ids) {
    const fp = path.join(COURSES_DIR, `${id}.md`)
    if (fs.existsSync(fp)) fs.unlinkSync(fp)
  }

  // Rename temps to final names
  for (let i = 0; i < ids.length; i++) {
    const tmp = path.join(COURSES_DIR, `__tmp_${i + 1}.md`)
    if (fs.existsSync(tmp)) {
      fs.renameSync(tmp, path.join(COURSES_DIR, `${i + 1}.md`))
    }
  }

  return res.status(200).json({ success: true })
}
