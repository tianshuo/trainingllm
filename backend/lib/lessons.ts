import fs from 'fs'
import path from 'path'

const COURSES_DIR = () => process.env.COURSES_DIR as string

export interface LessonMeta {
  title: string
  order: number
}

export interface LessonInfo {
  id: string
  title: string
  order: number
  questions: QuestionInfo[]
}

export interface QuestionInfo {
  id: string
  filename: string
  content: string
}

/** List all lessons sorted by order */
export function listLessons(): LessonInfo[] {
  const dir = COURSES_DIR()
  if (!fs.existsSync(dir)) return []

  const entries = fs.readdirSync(dir, { withFileTypes: true })
  const lessons: LessonInfo[] = []

  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const metaPath = path.join(dir, entry.name, 'meta.json')
    if (!fs.existsSync(metaPath)) continue

    const meta: LessonMeta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'))
    const questions = listQuestions(entry.name)

    lessons.push({
      id: entry.name,
      title: meta.title,
      order: meta.order,
      questions,
    })
  }

  return lessons.sort((a, b) => a.order - b.order)
}

/** List questions inside a lesson, sorted by filename */
export function listQuestions(lessonId: string): QuestionInfo[] {
  const lessonDir = path.join(COURSES_DIR(), lessonId)
  if (!fs.existsSync(lessonDir)) return []

  const files = fs.readdirSync(lessonDir).filter((f) => f.endsWith('.md')).sort()
  return files.map((f) => {
    const id = f.replace('.md', '')
    return {
      id,
      filename: f,
      content: fs.readFileSync(path.join(lessonDir, f), 'utf-8'),
    }
  })
}

/** Get a single question */
export function getQuestion(lessonId: string, qId: string): QuestionInfo | null {
  const filepath = path.join(COURSES_DIR(), lessonId, `${qId}.md`)
  if (!fs.existsSync(filepath)) return null
  return {
    id: qId,
    filename: `${qId}.md`,
    content: fs.readFileSync(filepath, 'utf-8'),
  }
}

/** Get lesson meta */
export function getLessonMeta(lessonId: string): LessonMeta | null {
  const metaPath = path.join(COURSES_DIR(), lessonId, 'meta.json')
  if (!fs.existsSync(metaPath)) return null
  return JSON.parse(fs.readFileSync(metaPath, 'utf-8'))
}

/** Create a new lesson directory with meta.json */
export function createLesson(title: string): LessonInfo {
  const dir = COURSES_DIR()
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })

  // Find next available lesson ID
  const existing = fs.readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && e.name.startsWith('lesson-'))
    .map((e) => parseInt(e.name.replace('lesson-', ''), 10))
    .filter((n) => !isNaN(n))

  const nextNum = existing.length > 0 ? Math.max(...existing) + 1 : 1
  const lessonId = `lesson-${nextNum}`
  const lessonDir = path.join(dir, lessonId)

  fs.mkdirSync(lessonDir, { recursive: true })

  const order = nextNum
  const meta: LessonMeta = { title, order }
  fs.writeFileSync(path.join(lessonDir, 'meta.json'), JSON.stringify(meta, null, 2))

  return { id: lessonId, title, order, questions: [] }
}

/** Create a new question inside a lesson */
export function createQuestion(lessonId: string, content?: string): QuestionInfo {
  const lessonDir = path.join(COURSES_DIR(), lessonId)
  if (!fs.existsSync(lessonDir)) throw new Error('Lesson not found')

  const files = fs.readdirSync(lessonDir).filter((f) => f.endsWith('.md'))
  const nums = files.map((f) => parseInt(f.replace('question-', '').replace('.md', ''), 10)).filter((n) => !isNaN(n))
  const nextNum = nums.length > 0 ? Math.max(...nums) + 1 : 1
  const qId = `question-${nextNum}`
  const filepath = path.join(lessonDir, `${qId}.md`)

  const defaultContent = content ?? '## New Question\n\nWrite your trainer prompt here...'
  fs.writeFileSync(filepath, defaultContent)

  return { id: qId, filename: `${qId}.md`, content: defaultContent }
}

/** Update lesson meta */
export function updateLessonMeta(lessonId: string, updates: Partial<LessonMeta>): LessonMeta | null {
  const metaPath = path.join(COURSES_DIR(), lessonId, 'meta.json')
  if (!fs.existsSync(metaPath)) return null

  const meta: LessonMeta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'))
  if (updates.title !== undefined) meta.title = updates.title
  if (updates.order !== undefined) meta.order = updates.order
  fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2))
  return meta
}

/** Update question content */
export function updateQuestion(lessonId: string, qId: string, content: string): QuestionInfo | null {
  const filepath = path.join(COURSES_DIR(), lessonId, `${qId}.md`)
  if (!fs.existsSync(filepath)) return null
  fs.writeFileSync(filepath, content)

  // Delete cached FSM so it gets regenerated
  const fsmPath = path.join(COURSES_DIR(), lessonId, `${qId}.fsm.json`)
  if (fs.existsSync(fsmPath)) fs.unlinkSync(fsmPath)

  return { id: qId, filename: `${qId}.md`, content }
}

/** Delete a lesson directory */
export function deleteLesson(lessonId: string): boolean {
  const lessonDir = path.join(COURSES_DIR(), lessonId)
  if (!fs.existsSync(lessonDir)) return false
  fs.rmSync(lessonDir, { recursive: true })
  return true
}

/** Delete a question */
export function deleteQuestion(lessonId: string, qId: string): boolean {
  const filepath = path.join(COURSES_DIR(), lessonId, `${qId}.md`)
  if (!fs.existsSync(filepath)) return false
  fs.unlinkSync(filepath)
  // Also remove FSM
  const fsmPath = path.join(COURSES_DIR(), lessonId, `${qId}.fsm.json`)
  if (fs.existsSync(fsmPath)) fs.unlinkSync(fsmPath)
  return true
}

/** Reorder lessons by updating their order field */
export function reorderLessons(lessonIds: string[]) {
  for (let i = 0; i < lessonIds.length; i++) {
    updateLessonMeta(lessonIds[i], { order: i + 1 })
  }
}

/** Reorder questions by renaming files */
export function reorderQuestions(lessonId: string, questionIds: string[]) {
  const lessonDir = path.join(COURSES_DIR(), lessonId)
  if (!fs.existsSync(lessonDir)) return

  // Read all content first
  const contents: Record<string, string> = {}
  const fsmContents: Record<string, string | null> = {}
  for (const qId of questionIds) {
    const mdPath = path.join(lessonDir, `${qId}.md`)
    if (fs.existsSync(mdPath)) contents[qId] = fs.readFileSync(mdPath, 'utf-8')
    const fsmPath = path.join(lessonDir, `${qId}.fsm.json`)
    fsmContents[qId] = fs.existsSync(fsmPath) ? fs.readFileSync(fsmPath, 'utf-8') : null
  }

  // Write to temp files, delete originals, rename
  for (let i = 0; i < questionIds.length; i++) {
    const oldId = questionIds[i]
    const newId = `question-${i + 1}`
    const tmpMd = path.join(lessonDir, `__tmp_${newId}.md`)
    fs.writeFileSync(tmpMd, contents[oldId])
    if (fsmContents[oldId]) {
      fs.writeFileSync(path.join(lessonDir, `__tmp_${newId}.fsm.json`), fsmContents[oldId]!)
    }
  }

  // Delete originals
  for (const qId of questionIds) {
    const mdPath = path.join(lessonDir, `${qId}.md`)
    if (fs.existsSync(mdPath)) fs.unlinkSync(mdPath)
    const fsmPath = path.join(lessonDir, `${qId}.fsm.json`)
    if (fs.existsSync(fsmPath)) fs.unlinkSync(fsmPath)
  }

  // Rename temps
  for (let i = 0; i < questionIds.length; i++) {
    const newId = `question-${i + 1}`
    fs.renameSync(path.join(lessonDir, `__tmp_${newId}.md`), path.join(lessonDir, `${newId}.md`))
    const tmpFsm = path.join(lessonDir, `__tmp_${newId}.fsm.json`)
    if (fs.existsSync(tmpFsm)) fs.renameSync(tmpFsm, path.join(lessonDir, `${newId}.fsm.json`))
  }
}

/** Resolve the markdown file path for a question (supports both old flat and new nested layout) */
export function resolveQuestionPath(courseId: string): { mdPath: string; fsmPath: string } | null {
  const dir = COURSES_DIR()

  // New format: courseId = "lesson-1/question-1"
  if (courseId.includes('/')) {
    const mdPath = path.join(dir, `${courseId}.md`)
    const fsmPath = path.join(dir, `${courseId}.fsm.json`)
    if (fs.existsSync(mdPath)) return { mdPath, fsmPath }
    return null
  }

  // Old flat format: courseId = "2" → courses/2.md
  const mdPath = path.join(dir, `${courseId}.md`)
  const fsmPath = path.join(dir, `${courseId}.fsm.json`)
  if (fs.existsSync(mdPath)) return { mdPath, fsmPath }

  return null
}
