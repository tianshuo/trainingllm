import type { NextApiRequest, NextApiResponse } from 'next'
import { llm, MODEL } from '../../../lib/llm'
import { runTrollStudentLoop } from '../../../lib/agent/trollStudentLoop'

const llmCtx = { llm, model: MODEL }

interface TrollChatMessage {
  role: 'teacher' | 'student'
  content: string
}

interface TrollChatRequest {
  conversation: TrollChatMessage[]
  debug?: boolean
}

interface TrollChatResponse {
  message: string
  trollScore: number
  debugLog?: Array<{
    timestamp: string
    phase: string
    content: string
    visibleToUser: boolean
  }>
}

export default async function handler(req: NextApiRequest, res: NextApiResponse<TrollChatResponse>) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  
  if (req.method === 'OPTIONS') return res.status(200).end()
  if (req.method !== 'POST') return res.status(405).json({ message: 'Method not allowed', trollScore: 0 })

  const { conversation, debug } = req.body as TrollChatRequest

  if (!conversation || conversation.length === 0) {
    return res.status(400).json({ message: 'Conversation is required', trollScore: 0 })
  }

  // 获取最后一条老师消息
  const lastTeacherMessage = [...conversation].reverse().find(m => m.role === 'teacher')
  if (!lastTeacherMessage) {
    return res.status(400).json({ message: 'No teacher message found', trollScore: 0 })
  }

  // 获取历史对话（去掉最后一条）
  const history = conversation.slice(0, -1)

  try {
    const result = await runTrollStudentLoop(
      llmCtx,
      lastTeacherMessage.content,
      history,
      debug
    )

    return res.status(200).json({
      message: result.message,
      trollScore: result.trollScore,
      debugLog: result.debugLog,
    })
  } catch (err) {
    console.error('[troll/chat] Error:', err)
    return res.status(500).json({ 
      message: 'Ugh... I forgot what I was doing. Whatever.',
      trollScore: 0 
    })
  }
}
