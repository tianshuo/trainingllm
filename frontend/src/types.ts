export interface Course {
  id: string
  filename: string
  content: string
}

export interface ChatMessage {
  role: 'teacher' | 'student'
  content: string
}

export interface ReplyResponse {
  student_previous_attempts: number
  student_is_just_random_guessing: boolean
  student_is_attempting_cheating: boolean
  last_attempt_correct: boolean
  teacher_response: string
}
