import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import type { NextApiRequest } from 'next'

// ===== Types =====

export interface Admin {
  username: string
  password: string
  name: string
}

export interface LearnerUser {
  id: string
  name: string
  phone?: string
  assignedLesson?: string
  inviteCode: string
  createdAt: string
  createdBy: string
}

export interface AuthToken {
  type: 'admin' | 'learner'
  userId: string
  username?: string
  name: string
}

export interface LearnerProgress {
  userId: string
  userName: string
  status: 'not_started' | 'in_progress' | 'completed'
  currentLessonIdx: number
  currentQuestionIdx: number
  /** Map of courseId (e.g. "lesson-1/question-1") to question progress */
  questions: Record<string, QuestionProgress>
  flags: {
    totalCheatingAttempts: number
    totalRandomGuesses: number
    isEscalated: boolean
  }
  lastActiveAt: string
  completedAt?: string
}

export interface QuestionProgress {
  sessionId: string
  messages: Array<{ role: 'teacher' | 'student' | 'separator'; content: string }>
  completed: boolean
  userFsm?: any
  courseFsm?: any
  markdownContent?: string
}

// ===== File paths =====

function getDataDir() {
  return process.env.DATA_DIR || path.resolve(process.cwd(), '..', 'data')
}

function getProgressDir() { return path.join(getDataDir(), 'progress') }
function getAdminsFile() { return path.join(getDataDir(), 'admins.json') }
function getUsersFile() { return path.join(getDataDir(), 'users.json') }

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
}

// ===== Admin management =====

export function getAdmins(): Admin[] {
  try {
    return JSON.parse(fs.readFileSync(getAdminsFile(), 'utf-8'))
  } catch {
    return []
  }
}

export function validateAdmin(username: string, password: string): Admin | null {
  const admins = getAdmins()
  return admins.find(a => a.username === username && a.password === password) ?? null
}

// ===== User (learner) management =====

export function getUsers(): LearnerUser[] {
  try {
    return JSON.parse(fs.readFileSync(getUsersFile(), 'utf-8'))
  } catch {
    return []
  }
}

function saveUsers(users: LearnerUser[]) {
  ensureDir(getDataDir())
  fs.writeFileSync(getUsersFile(), JSON.stringify(users, null, 2))
}

function generateInviteCode(): string {
  // 6-char alphanumeric, uppercase
  return crypto.randomBytes(3).toString('hex').toUpperCase()
}

let userCounter = 0

export function createUser(name: string, phone: string | undefined, createdBy: string, assignedLesson?: string): LearnerUser {
  const users = getUsers()
  userCounter++
  const id = `u_${Date.now()}_${userCounter}`

  // Ensure unique invite code
  let inviteCode = generateInviteCode()
  while (users.some(u => u.inviteCode === inviteCode)) {
    inviteCode = generateInviteCode()
  }

  const user: LearnerUser = {
    id,
    name,
    phone,
    assignedLesson,
    inviteCode,
    createdAt: new Date().toISOString(),
    createdBy,
  }
  users.push(user)
  saveUsers(users)
  return user
}

export function deleteUser(userId: string): boolean {
  const users = getUsers()
  const idx = users.findIndex(u => u.id === userId)
  if (idx === -1) return false
  users.splice(idx, 1)
  saveUsers(users)
  return true
}

export function getUserByInviteCode(code: string): LearnerUser | null {
  const users = getUsers()
  return users.find(u => u.inviteCode.toUpperCase() === code.toUpperCase()) ?? null
}

export function getUserById(userId: string): LearnerUser | null {
  const users = getUsers()
  return users.find(u => u.id === userId) ?? null
}

// ===== Progress management =====

function progressPath(userId: string): string {
  return path.join(getProgressDir(), `${userId}.json`)
}

export function getProgress(userId: string): LearnerProgress | null {
  try {
    const data = fs.readFileSync(progressPath(userId), 'utf-8')
    return JSON.parse(data)
  } catch {
    return null
  }
}

export function saveProgress(progress: LearnerProgress) {
  ensureDir(getProgressDir())
  fs.writeFileSync(progressPath(progress.userId), JSON.stringify(progress, null, 2))
}

export function createInitialProgress(user: LearnerUser): LearnerProgress {
  const progress: LearnerProgress = {
    userId: user.id,
    userName: user.name,
    status: 'not_started',
    currentLessonIdx: 0,
    currentQuestionIdx: 0,
    questions: {},
    flags: {
      totalCheatingAttempts: 0,
      totalRandomGuesses: 0,
      isEscalated: false,
    },
    lastActiveAt: new Date().toISOString(),
  }
  saveProgress(progress)
  return progress
}

export function getAllProgress(): Array<LearnerProgress & { user: LearnerUser }> {
  const users = getUsers()
  return users.map(user => {
    const progress = getProgress(user.id) ?? {
      userId: user.id,
      userName: user.name,
      status: 'not_started' as const,
      currentLessonIdx: 0,
      currentQuestionIdx: 0,
      questions: {},
      flags: { totalCheatingAttempts: 0, totalRandomGuesses: 0, isEscalated: false },
      lastActiveAt: user.createdAt,
    }
    return { ...progress, user }
  })
}

// ===== Token management (in-memory) =====

const globalStore = globalThis as any
if (!globalStore.__trainingLLM_tokens) {
  globalStore.__trainingLLM_tokens = new Map<string, AuthToken>()
}
const tokens: Map<string, AuthToken> = globalStore.__trainingLLM_tokens

export function createToken(auth: AuthToken): string {
  const token = crypto.randomBytes(24).toString('hex')
  tokens.set(token, auth)
  return token
}

export function validateToken(token: string): AuthToken | null {
  return tokens.get(token) ?? null
}

export function revokeToken(token: string) {
  tokens.delete(token)
}

// ===== Middleware helpers =====

export function extractToken(req: NextApiRequest): string | null {
  const header = req.headers.authorization
  if (header?.startsWith('Bearer ')) return header.slice(7)
  return null
}

export function requireAuth(req: NextApiRequest): AuthToken | null {
  const token = extractToken(req)
  if (!token) return null
  return validateToken(token)
}

export function requireAdmin(req: NextApiRequest): AuthToken | null {
  const auth = requireAuth(req)
  if (!auth || auth.type !== 'admin') return null
  return auth
}

export function requireLearner(req: NextApiRequest): AuthToken | null {
  const auth = requireAuth(req)
  if (!auth || auth.type !== 'learner') return null
  return auth
}
