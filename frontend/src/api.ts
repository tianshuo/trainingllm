import axios from 'axios'
import type { Course, ChatMessage, ReplyResponse } from './types'

const BASE = '/api'

export const api = {
  getCourses: () =>
    axios.get<Course[]>(`${BASE}/courses`).then((r) => r.data),

  createCourse: (content?: string) =>
    axios.post<Course>(`${BASE}/courses`, { content }).then((r) => r.data),

  updateCourse: (id: string, content: string) =>
    axios.put<Course>(`${BASE}/courses/${id}`, { content }).then((r) => r.data),

  deleteCourse: (id: string) =>
    axios.delete(`${BASE}/courses/${id}`).then((r) => r.data),

  reorderCourses: (ids: string[]) =>
    axios.post(`${BASE}/courses/reorder`, { ids }).then((r) => r.data),

  openQuestion: (
    courseId: string,
    previousResult?: { correct: boolean; questionNumber: number }
  ) =>
    axios
      .post<{ message: string }>(`${BASE}/chat/open`, { courseId, previousResult })
      .then((r) => r.data),

  reply: (courseId: string, conversation: ChatMessage[], attempts: number) =>
    axios
      .post<ReplyResponse>(`${BASE}/chat/reply`, { courseId, conversation, attempts })
      .then((r) => r.data),
}
