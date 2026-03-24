import fs from 'fs'
import path from 'path'
import type { CourseFSM, UserFSM, UserNodeState, StateTransition, ChatSession, ChatHistoryEntry } from '../types'

const CHAT_HISTORY_DIR = path.resolve(process.cwd(), 'chat_history')

// Use globalThis to survive Next.js hot reloads in dev mode
type SessionData = { userFsm: UserFSM; courseFsm: CourseFSM; chatSession: ChatSession; markdownContent: string }
const globalStore = globalThis as any
if (!globalStore.__trainingLLM_sessions) {
  globalStore.__trainingLLM_sessions = new Map<string, SessionData>()
  globalStore.__trainingLLM_sessionCounter = 0
}
const sessions: Map<string, SessionData> = globalStore.__trainingLLM_sessions
const getNextId = () => ++globalStore.__trainingLLM_sessionCounter

/**
 * Pure function — builds initial UserFSM + ChatSession data without any side effects.
 * Used by both createSession (Next.js adapter) and the agent-sdk.
 */
export function createSessionData(
  courseFsm: CourseFSM
): { userFsm: UserFSM; chatSession: ChatSession } {
  const sessionId = `session_${Date.now()}_${getNextId()}`
  const firstNode = courseFsm.nodes[0]

  const nodeStates: Record<string, UserNodeState> = {}
  for (const node of courseFsm.nodes) {
    nodeStates[node.id] = {
      status: node.id === firstNode.id ? 'active' : 'not_reached',
      attempts: 0,
      hintsGiven: 0,
      cheatingAttempts: 0,
      history: node.id === firstNode.id
        ? [{ timestamp: new Date().toISOString(), fromStatus: 'not_reached', toStatus: 'active', trigger: 'session_start' }]
        : [],
    }
  }

  const userFsm: UserFSM = {
    sessionId,
    courseId: courseFsm.id,
    courseFsmVersion: courseFsm.version,
    currentNodeId: firstNode.id,
    startedAt: new Date().toISOString(),
    nodeStates,
    behaviorFlags: {
      totalCheatingAttempts: 0,
      totalRandomGuesses: 0,
      isEscalated: false,
    },
  }

  const chatSession: ChatSession = {
    sessionId,
    courseId: courseFsm.id,
    startedAt: userFsm.startedAt,
    messages: [],
  }

  return { userFsm, chatSession }
}

/** Next.js adapter: creates session data and registers it in the in-memory store. */
export function createSession(courseFsm: CourseFSM, markdownContent: string): { userFsm: UserFSM; chatSession: ChatSession } {
  const { userFsm, chatSession } = createSessionData(courseFsm)
  sessions.set(userFsm.sessionId, { userFsm, courseFsm, chatSession, markdownContent })
  return { userFsm, chatSession }
}

export function getSession(sessionId: string) {
  return sessions.get(sessionId) ?? null
}

export function updateNodeState(
  userFsm: UserFSM,
  nodeId: string,
  newStatus: UserNodeState['status'],
  trigger: string,
  toolCall?: string,
  userMessage?: string
): { success: boolean; error?: string } {
  const nodeState = userFsm.nodeStates[nodeId]
  if (!nodeState) return { success: false, error: `Unknown node: ${nodeId}` }

  const transition: StateTransition = {
    timestamp: new Date().toISOString(),
    fromStatus: nodeState.status,
    toStatus: newStatus,
    trigger,
    toolCall,
    userMessage,
  }

  nodeState.status = newStatus
  nodeState.history.push(transition)
  return { success: true }
}

export function advanceNode(
  userFsm: UserFSM,
  courseFsm: CourseFSM,
  targetNodeId: string
): { success: boolean; error?: string } {
  // Verify edge exists
  const edgeExists = courseFsm.edges.some(
    (e) => e.from === userFsm.currentNodeId && e.to === targetNodeId
  )
  if (!edgeExists) {
    return { success: false, error: `No edge from ${userFsm.currentNodeId} to ${targetNodeId}` }
  }

  // Activate target node
  const targetState = userFsm.nodeStates[targetNodeId]
  if (!targetState) return { success: false, error: `Unknown node: ${targetNodeId}` }

  const transition: StateTransition = {
    timestamp: new Date().toISOString(),
    fromStatus: targetState.status,
    toStatus: 'active',
    trigger: 'advance',
  }
  targetState.status = 'active'
  targetState.history.push(transition)

  userFsm.currentNodeId = targetNodeId
  return { success: true }
}

export function addDebugEntry(sessionId: string, entry: ChatHistoryEntry) {
  const session = sessions.get(sessionId)
  if (session) {
    session.chatSession.messages.push(entry)
  }
}

export function incrementAttempts(userFsm: UserFSM, nodeId: string) {
  const nodeState = userFsm.nodeStates[nodeId]
  if (nodeState) nodeState.attempts++
}

export function incrementHints(userFsm: UserFSM, nodeId: string) {
  const nodeState = userFsm.nodeStates[nodeId]
  if (nodeState) nodeState.hintsGiven++
}

export function getNextNodeId(courseFsm: CourseFSM, currentNodeId: string): string | null {
  const edges = courseFsm.edges.filter((e) => e.from === currentNodeId)
  if (edges.length === 0) return null
  // Prefer 'correct' edge, then 'acknowledged', then first available
  const preferred = edges.find((e) => e.condition === 'correct')
    ?? edges.find((e) => e.condition === 'acknowledged')
    ?? edges[0]
  return preferred.to
}

export function isLastNode(courseFsm: CourseFSM, nodeId: string): boolean {
  return !courseFsm.edges.some((e) => e.from === nodeId)
}

// ===== Chat History Persistence =====

function ensureHistoryDir() {
  if (!fs.existsSync(CHAT_HISTORY_DIR)) {
    fs.mkdirSync(CHAT_HISTORY_DIR, { recursive: true })
  }
}

/** Persist the current chat session to disk */
export function persistSession(sessionId: string) {
  const session = sessions.get(sessionId)
  if (!session) return

  ensureHistoryDir()
  const filepath = path.join(CHAT_HISTORY_DIR, `${sessionId}.json`)
  fs.writeFileSync(filepath, JSON.stringify({
    ...session.chatSession,
    userFsm: session.userFsm,
  }, null, 2))
}

/** Append to the escalated sessions log */
export function logEscalation(sessionId: string, reason: string) {
  ensureHistoryDir()
  const filepath = path.join(CHAT_HISTORY_DIR, '_escalated.jsonl')
  const entry = {
    sessionId,
    timestamp: new Date().toISOString(),
    reason,
  }
  fs.appendFileSync(filepath, JSON.stringify(entry) + '\n')
}
