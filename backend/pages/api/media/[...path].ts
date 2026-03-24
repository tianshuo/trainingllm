import type { NextApiRequest, NextApiResponse } from 'next'
import fs from 'fs'
import path from 'path'

export const config = {
  api: { responseLimit: false },
}

const MIME_MAP: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.pdf': 'application/pdf',
}

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  if (req.method === 'OPTIONS') return res.status(200).end()
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })

  const segments = req.query.path as string[]
  if (!segments?.length) return res.status(400).json({ error: 'No path specified' })

  const coursesDir = path.resolve(process.env.COURSES_DIR as string)
  const relPath = segments.join(path.sep)
  const absPath = path.resolve(coursesDir, relPath)

  // Path traversal guard: resolved path must be inside COURSES_DIR
  if (!absPath.startsWith(coursesDir + path.sep) && absPath !== coursesDir) {
    return res.status(403).json({ error: 'Forbidden' })
  }

  if (!fs.existsSync(absPath) || !fs.statSync(absPath).isFile()) {
    return res.status(404).json({ error: 'Not found' })
  }

  const ext = path.extname(absPath).toLowerCase()
  const mimeType = MIME_MAP[ext] ?? 'application/octet-stream'
  const stat = fs.statSync(absPath)

  res.setHeader('Content-Type', mimeType)
  res.setHeader('Content-Length', stat.size)
  res.setHeader('Cache-Control', 'public, max-age=3600')

  fs.createReadStream(absPath).pipe(res)
}
