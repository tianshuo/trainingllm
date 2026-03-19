import type { NextApiRequest, NextApiResponse } from 'next'
import fs from 'fs'
import path from 'path'
import { llm, MODEL } from '../../../lib/llm'

const COURSES_DIR = process.env.COURSES_DIR as string

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  if (req.method === 'OPTIONS') return res.status(200).end()
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const { courseId, previousResult } = req.body as {
    courseId: string
    previousResult?: { correct: boolean; questionNumber: number }
  }

  const filepath = path.join(COURSES_DIR, `${courseId}.md`)
  if (!fs.existsSync(filepath)) return res.status(404).json({ error: 'Course not found' })

  const trainerPrompt = fs.readFileSync(filepath, 'utf-8')

  let transitionNote = ''
  if (previousResult) {
    transitionNote = previousResult.correct
      ? `\n\nContext: The student just correctly answered question ${previousResult.questionNumber}. Briefly acknowledge their win as you transition — make it feel continuous, not like a fresh start.`
      : `\n\nContext: The student struggled with question ${previousResult.questionNumber} and eventually needed to be shown the answer. Give them a gentle, encouraging reset as you introduce this new question.`
  }

  const systemPrompt = `You are an enthusiastic, warm tutor teaching a course on viral short videos. You're conversational and fun — not stiff or robotic.

Your job right now: open the next question for the student.
- Set the scene briefly
- Ask the question naturally
- Do NOT hint at or give away the correct answer
- Keep it short and punchy (2–4 sentences max after the question itself)`

  const userMessage = `Trainer prompt for this lesson:\n\n${trainerPrompt}${transitionNote}\n\nThe student hasn't answered yet. Open this question in an engaging way.`

  try {
    const completion = await llm.chat.completions.create({
      model: MODEL,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
    })

    const message = completion.choices[0]?.message?.content ?? "Alright, let's dive in!"
    return res.status(200).json({ message })
  } catch (err) {
    console.error('LLM error:', err)
    return res.status(500).json({ error: 'LLM call failed' })
  }
}
