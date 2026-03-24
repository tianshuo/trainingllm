/**
 * TrainingLLM Agent SDK
 *
 * Framework-agnostic library — no Next.js dependency.
 * Any Node.js server (Express, Fastify, raw http, etc.) can import and use this.
 *
 * Usage:
 *   import { TrainingAgent } from './agent-sdk'
 *
 *   const agent = new TrainingAgent({ apiKey: '...', baseURL: '...', model: 'qwen3-max' })
 *   const fsm = await agent.generateFsm('my-course', markdownString)
 *   const session = agent.createSession(fsm, markdownString)
 *   const opening = await agent.open(session)
 *   const reply = await agent.reply(session, conversation)
 */

import OpenAI from 'openai'
import type { LLMCtx } from '../lib/llmCtx'
import { runAgentLoop } from '../lib/agent/agentLoop'
import { generateCourseFsm } from '../lib/fsm/generateCourseFsm'
import { createSessionData } from '../lib/fsm/userFsmManager'
import type { CourseFSM, UserFSM, ChatMessage, ChatHistoryEntry } from '../lib/types'

// ─── Public types ────────────────────────────────────────────────────────────

export interface TrainingAgentConfig {
  apiKey: string
  baseURL?: string
  model?: string
}

/**
 * Fully serializable session blob — store it however you like (in-memory, Redis, DB).
 * Pass it back on every call; the SDK never holds state internally.
 */
export interface AgentSession {
  sessionId: string
  courseId: string
  courseFsm: CourseFSM
  userFsm: UserFSM
  markdownContent: string
  startedAt: string
}

export interface OpenResult {
  message: string
  session: AgentSession
  lessonComplete: boolean
  debugLog: ChatHistoryEntry[]
}

export interface ReplyResult {
  message: string
  session: AgentSession
  lessonComplete: boolean
  debugLog: ChatHistoryEntry[]
}

// Re-export core types so SDK consumers don't need to reach into lib/
export type { CourseFSM, UserFSM, ChatMessage, ChatHistoryEntry } from '../lib/types'

// ─── TrainingAgent class ─────────────────────────────────────────────────────

export class TrainingAgent {
  private readonly llmCtx: LLMCtx

  constructor(config: TrainingAgentConfig) {
    this.llmCtx = {
      llm: new OpenAI({
        apiKey: config.apiKey,
        baseURL: config.baseURL,
      }),
      model: config.model ?? 'qwen3-max',
    }
  }

  /**
   * Generate a CourseFSM from a markdown trainer prompt.
   * LLM call — cache the result and pass it to createSession to avoid re-generating.
   */
  async generateFsm(courseId: string, markdownContent: string): Promise<CourseFSM> {
    return generateCourseFsm(this.llmCtx, courseId, markdownContent)
  }

  /**
   * Create a new AgentSession — pure data, no LLM call.
   * Call this once per learner. Persist and pass the returned session on every subsequent call.
   */
  createSession(courseFsm: CourseFSM, markdownContent: string): AgentSession {
    const { userFsm } = createSessionData(courseFsm)
    return {
      sessionId: userFsm.sessionId,
      courseId: courseFsm.id,
      courseFsm,
      userFsm,
      markdownContent,
      startedAt: userFsm.startedAt,
    }
  }

  /**
   * Generate the tutor's opening message for a new session.
   * Mutates session.userFsm in place; persist the returned session.
   */
  async open(session: AgentSession, debug = false): Promise<OpenResult> {
    const result = await runAgentLoop(
      this.llmCtx,
      session.courseFsm,
      session.userFsm,
      [],
      true,
      session.markdownContent,
      debug
    )
    return {
      message: result.message,
      session,
      lessonComplete: result.lessonComplete,
      debugLog: result.debugLog,
    }
  }

  /**
   * Generate the tutor's reply to a student message.
   * `conversation` is the full message history including the latest student message.
   * Mutates session.userFsm in place; persist the returned session.
   */
  async reply(
    session: AgentSession,
    conversation: ChatMessage[],
    debug = false
  ): Promise<ReplyResult> {
    const result = await runAgentLoop(
      this.llmCtx,
      session.courseFsm,
      session.userFsm,
      conversation,
      false,
      session.markdownContent,
      debug
    )
    return {
      message: result.message,
      session,
      lessonComplete: result.lessonComplete,
      debugLog: result.debugLog,
    }
  }
}
