// ===== Course FSM (static, generated from markdown) =====

export interface CourseFSMNode {
  id: string
  type: 'intro' | 'question' | 'explanation' | 'summary'
  label: string
  objective: string
  correctAnswers: string[]
  acceptableVariants: string[]
  hints: string[]
  optional: boolean
  maxAttempts: number
}

export interface CourseFSMEdge {
  from: string
  to: string
  condition: 'correct' | 'revealed' | 'skipped' | 'acknowledged'
}

export interface CourseFSM {
  id: string
  version: number
  generatedAt: string
  sourceHash: string
  nodes: CourseFSMNode[]
  edges: CourseFSMEdge[]
}

// ===== User FSM (dynamic, per learner session) =====

export interface StateTransition {
  timestamp: string
  fromStatus: string
  toStatus: string
  trigger: string
  toolCall?: string
  userMessage?: string
}

export interface UserNodeState {
  status: 'not_reached' | 'active' | 'mastered' | 'revealed' | 'skipped'
  attempts: number
  hintsGiven: number
  cheatingAttempts: number
  history: StateTransition[]
}

export interface BehaviorFlags {
  totalCheatingAttempts: number
  totalRandomGuesses: number
  isEscalated: boolean
}

export interface UserFSM {
  sessionId: string
  courseId: string
  courseFsmVersion: number
  currentNodeId: string
  startedAt: string
  nodeStates: Record<string, UserNodeState>
  behaviorFlags: BehaviorFlags
}

// ===== Chat History =====

export interface ChatHistoryEntry {
  timestamp: string
  type: 'user_message' | 'agent_response' | 'tool_call' | 'tool_result' | 'system_event'
  role?: 'teacher' | 'student'
  content: string
  toolName?: string
  toolArgs?: Record<string, unknown>
  toolResult?: unknown
  visibleToUser: boolean
}

export interface ChatSession {
  sessionId: string
  courseId: string
  startedAt: string
  messages: ChatHistoryEntry[]
}

// ===== API types =====

export interface ChatMessage {
  role: 'teacher' | 'student' | 'separator'
  content: string
}

export interface OpenResponse {
  message: string
  sessionId: string
  courseFsm: CourseFSM
  userFsm: UserFSM
  debugLog?: ChatHistoryEntry[]
}

export interface ReplyResponse {
  message: string
  userFsm: UserFSM
  lessonComplete: boolean
  debugLog?: ChatHistoryEntry[]
}
