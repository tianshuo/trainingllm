import type { NextApiRequest, NextApiResponse } from 'next'
import fs from 'fs'
import path from 'path'

const COURSES_DIR = process.env.COURSES_DIR as string

function ensureDir() {
  if (!fs.existsSync(COURSES_DIR)) fs.mkdirSync(COURSES_DIR, { recursive: true })
}

function getCourseFiles() {
  ensureDir()
  return fs
    .readdirSync(COURSES_DIR)
    .filter((f) => f.endsWith('.md'))
    .sort((a, b) => parseInt(a) - parseInt(b))
}

function cors(res: NextApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
}

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  cors(res)
  if (req.method === 'OPTIONS') return res.status(200).end()

  if (req.method === 'GET') {
    const files = getCourseFiles()
    const courses = files.map((filename) => ({
      id: filename.replace('.md', ''),
      filename,
      content: fs.readFileSync(path.join(COURSES_DIR, filename), 'utf-8'),
    }))
    return res.status(200).json(courses)
  }

  if (req.method === 'POST') {
    const files = getCourseFiles()
    const nums = files.map((f) => parseInt(f)).filter((n) => !isNaN(n))
    const nextId = nums.length > 0 ? Math.max(...nums) + 1 : 1
    const filename = `${nextId}.md`
    const content =
      (req.body as { content?: string }).content ||
      '## New Lesson\n\nWrite your trainer prompt here...'
    fs.writeFileSync(path.join(COURSES_DIR, filename), content, 'utf-8')
    return res.status(201).json({ id: String(nextId), filename, content })
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
