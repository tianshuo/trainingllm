import type { NextApiRequest, NextApiResponse } from 'next'
import fs from 'fs'
import path from 'path'
import { llm, MODEL } from '../../../../lib/llm'
import { generateCourseFsm } from '../../../../lib/fsm/generateCourseFsm'

const COURSES_DIR = process.env.COURSES_DIR as string
const llmCtx = { llm, model: MODEL }

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  if (req.method === 'OPTIONS') return res.status(200).end()
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const courseId = req.query.id as string
  const mdPath = path.join(COURSES_DIR, `${courseId}.md`)

  if (!fs.existsSync(mdPath)) return res.status(404).json({ error: 'Course not found' })

  try {
    const markdown = fs.readFileSync(mdPath, 'utf-8')
    const courseFsm = await generateCourseFsm(llmCtx, courseId, markdown)
    const fsmPath = path.join(COURSES_DIR, `${courseId}.fsm.json`)
    fs.writeFileSync(fsmPath, JSON.stringify(courseFsm, null, 2))

    return res.status(200).json(courseFsm)
  } catch (err) {
    console.error('[generate-fsm] Error:', err)
    return res.status(500).json({ error: 'Failed to generate FSM' })
  }
}
