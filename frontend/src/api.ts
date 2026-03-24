import axios from 'axios'
import { getToken } from './auth'
import type { Course, ChatMessage, CourseFSM, OpenResponse, ReplyResponse, Lesson, QuestionInfo } from './types'

const BASE = '/api'

// Add auth header to all requests
const http = axios.create()
http.interceptors.request.use((config) => {
  const token = getToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

export const api = {
  // === Auth ===
  adminLogin: (username: string, password: string) =>
    http.post<{ token: string; name: string; username: string }>(`${BASE}/auth/admin-login`, { username, password }).then(r => r.data),

  learnerLogin: (inviteCode: string) =>
    http.post<{ token: string; user: { id: string; name: string }; progress: any }>(`${BASE}/auth/learner-login`, { inviteCode }).then(r => r.data),

  getMe: () =>
    http.get(`${BASE}/auth/me`).then(r => r.data),

  // === User management (admin) ===
  getUsers: () =>
    http.get<any[]>(`${BASE}/users`).then(r => r.data),

  createUser: (name: string, phone?: string, assignedLesson?: string) =>
    http.post(`${BASE}/users`, { name, phone, assignedLesson }).then(r => r.data),

  deleteUser: (id: string) =>
    http.delete(`${BASE}/users/${id}`).then(r => r.data),

  // === Admin dashboard ===
  getAdminLearners: () =>
    http.get<any[]>(`${BASE}/admin/learners`).then(r => r.data),

  getAdminLearnerDetail: (id: string) =>
    http.get(`${BASE}/admin/learners/${id}`).then(r => r.data),

  // === Progress ===
  getProgress: () =>
    http.get(`${BASE}/progress`).then(r => r.data),

  updateProgress: (data: { currentLessonIdx: number; currentQuestionIdx: number; allDone?: boolean }) =>
    http.post(`${BASE}/progress/update`, data).then(r => r.data),

  // === Legacy course CRUD (kept for backward compat) ===
  getCourses: () =>
    http.get<Course[]>(`${BASE}/courses`).then((r) => r.data),

  createCourse: (content?: string) =>
    http.post<Course>(`${BASE}/courses`, { content }).then((r) => r.data),

  updateCourse: (id: string, content: string) =>
    http.put<Course>(`${BASE}/courses/${id}`, { content }).then((r) => r.data),

  deleteCourse: (id: string) =>
    http.delete(`${BASE}/courses/${id}`).then((r) => r.data),

  reorderCourses: (ids: string[]) =>
    http.post(`${BASE}/courses/reorder`, { ids }).then((r) => r.data),

  // === Lesson CRUD ===
  getLessons: () =>
    http.get<Lesson[]>(`${BASE}/lessons`).then((r) => r.data),

  createLesson: (title?: string) =>
    http.post<Lesson>(`${BASE}/lessons`, { title }).then((r) => r.data),

  getLesson: (lessonId: string) =>
    http.get<Lesson>(`${BASE}/lessons/${lessonId}`).then((r) => r.data),

  updateLesson: (lessonId: string, title: string) =>
    http.put(`${BASE}/lessons/${lessonId}`, { title }).then((r) => r.data),

  deleteLesson: (lessonId: string) =>
    http.delete(`${BASE}/lessons/${lessonId}`).then((r) => r.data),

  reorderLessons: (ids: string[]) =>
    http.post(`${BASE}/lessons/reorder`, { ids }).then((r) => r.data),

  // === Question CRUD ===
  getQuestions: (lessonId: string) =>
    http.get<QuestionInfo[]>(`${BASE}/lessons/${lessonId}/questions`).then((r) => r.data),

  createQuestion: (lessonId: string, content?: string) =>
    http.post<QuestionInfo>(`${BASE}/lessons/${lessonId}/questions`, { content }).then((r) => r.data),

  getQuestion: (lessonId: string, qId: string) =>
    http.get<QuestionInfo>(`${BASE}/lessons/${lessonId}/questions/${qId}`).then((r) => r.data),

  updateQuestion: (lessonId: string, qId: string, content: string) =>
    http.put<QuestionInfo>(`${BASE}/lessons/${lessonId}/questions/${qId}`, { content }).then((r) => r.data),

  deleteQuestion: (lessonId: string, qId: string) =>
    http.delete(`${BASE}/lessons/${lessonId}/questions/${qId}`).then((r) => r.data),

  reorderQuestions: (lessonId: string, ids: string[]) =>
    http.post(`${BASE}/lessons/${lessonId}/questions/reorder`, { ids }).then((r) => r.data),

  // === FSM ===
  generateFsm: (courseId: string) =>
    http.post<CourseFSM>(`${BASE}/fsm/generate`, { courseId }).then((r) => r.data),

  getFsm: (courseId: string) =>
    http.post<CourseFSM>(`${BASE}/fsm/get`, { courseId }).then((r) => r.data),

  // === Chat (FSM-based) ===
  openQuestion: (
    courseId: string,
    previousResult?: { correct: boolean; questionNumber: number },
    debug?: boolean
  ) =>
    http
      .post<OpenResponse & { resumed?: boolean; resumeMessages?: any[] }>(`${BASE}/chat/open`, { courseId, previousResult, debug })
      .then((r) => r.data),

  openQuestionStream: (
    courseId: string,
    previousResult: { correct: boolean; questionNumber: number } | undefined,
    onChunk: (text: string) => void,
    onDone: (data: OpenResponse) => void,
    onError: (err: string) => void,
  ) => {
    const token = getToken()
    return fetch(`${BASE}/chat/open`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ courseId, previousResult, stream: true }),
    }).then(async (resp) => {
      if (!resp.ok || !resp.body) {
        // Fallback: try to parse JSON (e.g. resume response)
        try {
          const json = await resp.json()
          if (json.resumed) {
            onDone(json)
            return
          }
        } catch {}
        onError('Stream failed')
        return
      }

      const contentType = resp.headers.get('content-type') ?? ''
      if (contentType.includes('application/json')) {
        // Non-streaming response (e.g. resumed session)
        const json = await resp.json()
        onDone(json)
        return
      }

      const reader = resp.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          try {
            const data = JSON.parse(line.slice(6))
            if (data.type === 'token') {
              onChunk(data.content)
            } else if (data.type === 'done') {
              onDone(data)
            } else if (data.type === 'error') {
              onError(data.error)
            }
          } catch {}
        }
      }
    }).catch((err) => {
      onError(err.message ?? 'Stream failed')
    })
  },

  reply: (
    sessionId: string,
    conversation: ChatMessage[],
    debug?: boolean
  ) =>
    http
      .post<ReplyResponse>(`${BASE}/chat/reply`, { sessionId, conversation, debug })
      .then((r) => r.data),

  replyStream: (
    sessionId: string,
    conversation: ChatMessage[],
    onChunk: (text: string) => void,
    onDone: (data: ReplyResponse) => void,
    onError: (err: string) => void,
  ) => {
    const token = getToken()
    return fetch(`${BASE}/chat/reply`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ sessionId, conversation, stream: true }),
    }).then(async (resp) => {
      if (!resp.ok || !resp.body) {
        onError('Stream failed')
        return
      }
      const reader = resp.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          try {
            const data = JSON.parse(line.slice(6))
            if (data.type === 'token') {
              onChunk(data.content)
            } else if (data.type === 'done') {
              onDone({
                message: data.message,
                userFsm: data.userFsm,
                lessonComplete: data.lessonComplete,
                debugLog: data.debugLog,
              })
            } else if (data.type === 'error') {
              onError(data.error)
            }
          } catch {}
        }
      }
    }).catch((err) => {
      onError(err.message ?? 'Stream failed')
    })
  },
}
