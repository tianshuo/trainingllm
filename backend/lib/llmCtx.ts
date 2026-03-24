import type OpenAI from 'openai'

/** Injectable LLM context — passed explicitly instead of using the global singleton */
export interface LLMCtx {
  llm: OpenAI
  model: string
}
