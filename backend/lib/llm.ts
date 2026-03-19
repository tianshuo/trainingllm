import OpenAI from 'openai'

export const llm = new OpenAI({
  apiKey: process.env.key,
  baseURL: process.env.baseurl,
})

export const MODEL = process.env.model || 'qwen3-max'
