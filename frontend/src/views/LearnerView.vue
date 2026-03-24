<template>
  <div class="flex flex-col h-full">

    <!-- Progress bar -->
    <div class="shrink-0 bg-white border-b border-gray-100 px-5 py-2 flex items-center gap-3">
      <span class="text-xs font-medium text-gray-500 shrink-0">
        <template v-if="allDone">Complete!</template>
        <template v-else-if="currentLesson">
          {{ currentLesson.title }} — Q{{ currentQuestionIdx + 1 }}/{{ currentLesson.questions.length }}
        </template>
      </span>

      <!-- Lesson-level progress -->
      <div class="flex gap-1.5 flex-1">
        <template v-for="(lesson, li) in lessons" :key="lesson.id">
          <div
            v-for="(q, qi) in lesson.questions"
            :key="q.id"
            class="h-1.5 rounded-full transition-all duration-500"
            :class="isQuestionBefore(li, qi) ? 'bg-green-400 flex-1'
                  : li === currentLessonIdx && qi === currentQuestionIdx ? 'bg-blue-500 flex-[2]'
                  : 'bg-gray-200 flex-1'"
          />
        </template>
      </div>

      <!-- FSM node progress (mini) -->
      <div v-if="courseFsm && userFsm && !allDone" class="flex gap-1 shrink-0">
        <div
          v-for="node in courseFsm.nodes"
          :key="node.id"
          class="w-2 h-2 rounded-full transition-colors"
          :class="nodeStatusColor(userFsm.nodeStates[node.id]?.status)"
          :title="`${node.label}: ${userFsm.nodeStates[node.id]?.status ?? 'unknown'}`"
        />
      </div>

      <!-- Attempt counter -->
      <span
        v-if="!questionDone && !allDone && !isReadonly && currentAttempts > 0"
        class="text-xs shrink-0 font-medium tabular-nums"
        :class="currentAttempts >= 4 ? 'text-orange-500' : 'text-gray-400'"
      >{{ currentAttempts }}/{{ currentMaxAttempts }}</span>
    </div>

    <!-- All done -->
    <div v-if="allDone" class="flex-1 flex items-center justify-center p-8 bg-white">
      <div class="text-center max-w-xs">
        <div class="text-6xl mb-4">🎬</div>
        <h2 class="text-xl font-bold text-gray-800 mb-2">Course complete!</h2>
        <p class="text-gray-500 text-sm mb-2">You've finished all lessons.</p>
        <p v-if="isReadonly" class="text-gray-400 text-xs">Your course is complete. You can review your chat history above.</p>
      </div>
    </div>

    <!-- Chat -->
    <div v-else ref="chatArea" class="flex-1 overflow-y-auto bg-gray-50 px-4 py-5 space-y-4">

      <template v-for="(msg, i) in messages" :key="i">
        <!-- Separator -->
        <div v-if="msg.role === 'separator'" class="flex items-center gap-3 py-1">
          <div class="flex-1 h-px bg-gray-200"/>
          <span class="text-xs text-gray-400 shrink-0">{{ msg.content || 'Next question' }}</span>
          <div class="flex-1 h-px bg-gray-200"/>
        </div>

        <!-- Chat bubble -->
        <div
          v-else
          class="flex items-end gap-2"
          :class="msg.role === 'student' ? 'justify-end' : 'justify-start'"
        >
          <!-- Teacher avatar -->
          <div
            v-if="msg.role === 'teacher'"
            class="shrink-0 w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold mb-0.5"
          >T</div>

          <div class="flex flex-col gap-1" :class="msg.role === 'student' ? 'items-end' : 'items-start'">
            <div
              class="max-w-sm rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm"
              :class="msg.role === 'student'
                ? 'bg-blue-600 text-white rounded-br-sm'
                : 'bg-white text-gray-800 border border-gray-100 rounded-bl-sm prose-chat'"
              v-html="msg.role === 'teacher' ? renderMd(msg.content) : escapeHtml(msg.content)"
            />
          </div>

          <!-- Student avatar -->
          <div
            v-if="msg.role === 'student'"
            class="shrink-0 w-7 h-7 rounded-full bg-gray-300 flex items-center justify-center text-gray-600 text-xs font-bold mb-0.5"
          >{{ avatarInitial }}</div>
        </div>
      </template>

      <!-- Typing indicator (show while waiting for agent, hide once streaming starts) -->
      <div v-if="loading && !streaming" class="flex items-end gap-2">
        <div class="shrink-0 w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold">T</div>
        <div class="bg-white border border-gray-100 rounded-2xl rounded-bl-sm px-4 py-3 shadow-sm flex gap-1.5 items-center">
          <span class="w-2 h-2 bg-gray-400 rounded-full dot-bounce" style="animation-delay:0ms"/>
          <span class="w-2 h-2 bg-gray-400 rounded-full dot-bounce" style="animation-delay:200ms"/>
          <span class="w-2 h-2 bg-gray-400 rounded-full dot-bounce" style="animation-delay:400ms"/>
        </div>
      </div>

    </div>

    <!-- Input bar -->
    <div class="shrink-0 bg-white border-t border-gray-200 px-4 py-3">
      <!-- Readonly notice -->
      <div v-if="isReadonly && !allDone" class="text-center text-xs text-gray-400 py-2">
        This course is complete. Chat is read-only.
      </div>
      <!-- Next button -->
      <div v-else-if="questionDone && !isReadonly" class="flex justify-center">
        <button
          @click="goNext"
          class="px-6 py-2.5 bg-green-600 text-white rounded-xl text-sm font-semibold hover:bg-green-700 transition-colors flex items-center gap-2"
        >
          {{ isLastQuestion ? 'Finish course' : 'Next question' }}
          <span>→</span>
        </button>
      </div>
      <!-- Input form -->
      <form v-else-if="!isReadonly" @submit.prevent="submit" class="flex gap-2">
        <input
          v-model="inputText"
          ref="inputEl"
          :disabled="loading"
          placeholder="Type your answer..."
          autocomplete="off"
          class="flex-1 px-4 py-2.5 bg-gray-100 rounded-xl text-sm border border-transparent focus:outline-none focus:border-blue-400 focus:bg-white disabled:opacity-50 transition-colors"
        />
        <button
          type="submit"
          :disabled="loading || !inputText.trim()"
          class="px-4 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-semibold hover:bg-blue-700 disabled:opacity-40 transition-colors"
        >Send</button>
      </form>
    </div>

  </div>
</template>

<script setup lang="ts">
import { ref, computed, nextTick, onMounted } from 'vue'
import { marked, type Renderer } from 'marked'
import { api } from '../api'
import { authState } from '../auth'
import type { Lesson, ChatMessage, CourseFSM, UserFSM } from '../types'

// ─── Markdown renderer with media support ────────────────────────────────────

const VIDEO_EXTS = new Set(['mp4', 'webm', 'mov', 'avi', 'mkv'])
const AUDIO_EXTS = new Set(['mp3', 'ogg', 'wav', 'm4a', 'flac', 'aac'])

function mediaRenderer(): Partial<Renderer> {
  return {
    image({ href, text }: { href: string; text: string; title: string | null }) {
      const src = resolveMediaUrl(href)
      const ext = src.split('?')[0].split('.').pop()?.toLowerCase() ?? ''
      const alt = escapeAttr(text ?? '')

      if (VIDEO_EXTS.has(ext)) {
        return `<video controls class="max-w-full rounded-lg my-1" style="max-height:240px"><source src="${src}" />${alt}</video>`
      }
      if (AUDIO_EXTS.has(ext)) {
        return `<audio controls class="w-full my-1"><source src="${src}" />${alt}</audio>`
      }
      return `<img src="${src}" alt="${alt}" class="max-w-full rounded-lg my-1" style="max-height:240px;object-fit:contain" />`
    },
  }
}

marked.use({ renderer: mediaRenderer() })

function resolveMediaUrl(href: string): string {
  if (!href) return href
  if (href.startsWith('http://') || href.startsWith('https://') || href.startsWith('//')) return href
  if (href.startsWith('/')) return href
  const lesson = currentLesson.value
  if (!lesson) return href
  const basePath = `/api/media/${lesson.id}`
  return `${basePath}/${href.replace(/^\.\//, '')}`
}

function escapeAttr(s: string) {
  return s.replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

// ─── State ────────────────────────────────────────────────────────────────────

const lessons           = ref<Lesson[]>([])
const currentLessonIdx  = ref(0)
const currentQuestionIdx = ref(0)
const messages          = ref<ChatMessage[]>([])
const sessionId         = ref('')
const courseFsm         = ref<CourseFSM | null>(null)
const userFsm           = ref<UserFSM | null>(null)
const questionDone      = ref(false)
const lastCorrect       = ref(false)
const allDone           = ref(false)
const loading           = ref(false)
const streaming         = ref(false)
const inputText         = ref('')
const isReadonly        = ref(false)

const chatArea = ref<HTMLElement>()
const inputEl  = ref<HTMLInputElement>()

const avatarInitial = computed(() => {
  const name = authState.value?.name ?? 'U'
  return name.charAt(0).toUpperCase()
})

const currentLesson = computed(() => lessons.value[currentLessonIdx.value])
const currentQuestion = computed(() => currentLesson.value?.questions[currentQuestionIdx.value])

const isLastQuestion = computed(() => {
  if (!currentLesson.value) return true
  const isLastQ = currentQuestionIdx.value >= currentLesson.value.questions.length - 1
  const isLastL = currentLessonIdx.value >= lessons.value.length - 1
  return isLastQ && isLastL
})

const currentAttempts = computed(() => {
  if (!userFsm.value) return 0
  return userFsm.value.nodeStates[userFsm.value.currentNodeId]?.attempts ?? 0
})

const currentMaxAttempts = computed(() => {
  if (!courseFsm.value || !userFsm.value) return 5
  const node = courseFsm.value.nodes.find(n => n.id === userFsm.value!.currentNodeId)
  return node?.maxAttempts ?? 5
})

function isQuestionBefore(lessonIdx: number, questionIdx: number): boolean {
  if (lessonIdx < currentLessonIdx.value) return true
  if (lessonIdx === currentLessonIdx.value && questionIdx < currentQuestionIdx.value) return true
  return false
}

function getCourseId(): string {
  const lesson = currentLesson.value
  const q = currentQuestion.value
  if (!lesson || !q) return ''
  return `${lesson.id}/${q.id}`
}

onMounted(async () => {
  lessons.value = await api.getLessons()

  // Check if we have existing progress to resume
  if (authState.value?.type === 'learner') {
    try {
      const progress = await api.getProgress()
      if (progress.status === 'completed') {
        // Course is done — show readonly mode
        isReadonly.value = true
        allDone.value = true
        // Load all saved messages
        await loadSavedMessages(progress)
        return
      }
      if (progress.status === 'in_progress') {
        // Resume from where we left off
        currentLessonIdx.value = progress.currentLessonIdx
        currentQuestionIdx.value = progress.currentQuestionIdx
        // Load saved messages for previously completed questions
        await loadSavedMessages(progress)
      }
    } catch (err) {
      // No progress yet, start fresh
    }
  }

  if (!allDone.value && lessons.value.length && lessons.value[0].questions.length) {
    await startQuestion(currentLessonIdx.value, currentQuestionIdx.value, undefined, messages.value.length === 0)
  }
})

async function loadSavedMessages(progress: any) {
  // Reconstruct messages from saved progress for all completed questions
  for (let li = 0; li < lessons.value.length; li++) {
    const lesson = lessons.value[li]
    for (let qi = 0; qi < lesson.questions.length; qi++) {
      const courseId = `${lesson.id}/${lesson.questions[qi].id}`
      const qp = progress.questions[courseId]
      if (!qp?.messages?.length) continue

      // Add separator if not the first question
      if (messages.value.length > 0) {
        const sep = li > 0 && qi === 0 ? lesson.title : 'Next question'
        messages.value.push({ role: 'separator', content: sep })
      }

      for (const msg of qp.messages) {
        messages.value.push({ role: msg.role, content: msg.content })
      }

      // If this is the current question and not completed, we'll handle it in startQuestion
      if (li === progress.currentLessonIdx && qi === progress.currentQuestionIdx && !qp.completed) {
        // Set FSM state from saved progress
        if (qp.userFsm) userFsm.value = qp.userFsm
        if (qp.courseFsm) courseFsm.value = qp.courseFsm
        sessionId.value = qp.sessionId
      }
    }
  }
}

async function startQuestion(
  lessonIdx: number,
  questionIdx: number,
  previousResult?: { correct: boolean; questionNumber: number },
  clearMessages = true
) {
  currentLessonIdx.value = lessonIdx
  currentQuestionIdx.value = questionIdx
  questionDone.value = false
  lastCorrect.value  = false
  if (clearMessages) messages.value = []
  loading.value = true
  streaming.value = true

  // Add empty teacher message to fill via streaming
  const teacherMsgIdx = messages.value.length
  messages.value.push({ role: 'teacher', content: '' })

  try {
    const courseId = getCourseId()
    await api.openQuestionStream(
      courseId,
      previousResult,
      // onChunk
      (chunk: string) => {
        messages.value[teacherMsgIdx].content += chunk
        scrollBottom()
      },
      // onDone
      (result: any) => {
        loading.value = false
        streaming.value = false

        if (result.resumed && result.resumeMessages) {
          // Remove the empty placeholder
          messages.value.splice(teacherMsgIdx, 1)
          sessionId.value = result.sessionId
          courseFsm.value = result.courseFsm
          userFsm.value   = result.userFsm
          scrollBottom()
          return
        }

        sessionId.value = result.sessionId
        courseFsm.value = result.courseFsm
        userFsm.value   = result.userFsm
        // Ensure full message
        if (result.message) {
          messages.value[teacherMsgIdx].content = result.message
        }
        scrollBottom()
      },
      // onError
      (err: string) => {
        loading.value = false
        streaming.value = false
        messages.value[teacherMsgIdx].content = 'Sorry, something went wrong starting the lesson. Please try again.'
        console.error('[startQuestion stream]', err)
      }
    )
  } catch (err) {
    loading.value = false
    streaming.value = false
    messages.value[teacherMsgIdx].content = 'Sorry, something went wrong starting the lesson. Please try again.'
    console.error('[startQuestion]', err)
  }

  await nextTick(); inputEl.value?.focus()
}

async function submit() {
  const text = inputText.value.trim()
  if (!text || loading.value || questionDone.value || isReadonly.value) return

  inputText.value = ''
  messages.value.push({ role: 'student', content: text })
  scrollBottom()

  loading.value = true
  streaming.value = true

  // Add empty teacher message that we'll fill via streaming
  const teacherMsgIdx = messages.value.length
  messages.value.push({ role: 'teacher', content: '' })

  try {
    await api.replyStream(
      sessionId.value,
      // Send conversation without the empty teacher message
      messages.value.slice(0, teacherMsgIdx),
      // onChunk — append text to the teacher message
      (chunk: string) => {
        messages.value[teacherMsgIdx].content += chunk
        scrollBottom()
      },
      // onDone — finalize
      (result) => {
        loading.value = false
        streaming.value = false
        // Ensure full message is set (in case chunks were missed)
        messages.value[teacherMsgIdx].content = result.message
        userFsm.value = result.userFsm
        scrollBottom()

        if (result.lessonComplete) {
          questionDone.value = true
          lastCorrect.value  = true
        }
      },
      // onError
      (err: string) => {
        loading.value = false
        streaming.value = false
        messages.value[teacherMsgIdx].content = 'Sorry, I had trouble processing that. Please try again.'
        console.error('[submit stream]', err)
      }
    )
  } catch (err) {
    loading.value = false
    streaming.value = false
    messages.value[teacherMsgIdx].content = 'Sorry, I had trouble processing that. Please try again.'
    console.error('[submit]', err)
  }

  await nextTick(); inputEl.value?.focus()
}

async function goNext() {
  const prev = { correct: lastCorrect.value, questionNumber: currentQuestionIdx.value + 1 }

  let nextLI = currentLessonIdx.value
  let nextQI = currentQuestionIdx.value + 1

  if (nextQI >= (currentLesson.value?.questions.length ?? 0)) {
    nextLI++
    nextQI = 0
  }

  if (nextLI >= lessons.value.length) {
    allDone.value = true
    // Report completion to server
    try {
      await api.updateProgress({ currentLessonIdx: nextLI, currentQuestionIdx: 0, allDone: true })
    } catch {}
    return
  }

  // Save progress
  try {
    await api.updateProgress({ currentLessonIdx: nextLI, currentQuestionIdx: nextQI })
  } catch {}

  const nextLesson = lessons.value[nextLI]
  if (!nextLesson.questions.length) {
    currentLessonIdx.value = nextLI
    currentQuestionIdx.value = 0
    await goNext()
    return
  }

  const separator = nextLI !== currentLessonIdx.value
    ? `${nextLesson.title}`
    : 'Next question'
  messages.value.push({ role: 'separator', content: separator })
  await startQuestion(nextLI, nextQI, prev, false)
}

function nodeStatusColor(status?: string) {
  switch (status) {
    case 'mastered': return 'bg-green-400'
    case 'active': return 'bg-blue-500'
    case 'revealed': return 'bg-orange-400'
    case 'skipped': return 'bg-gray-300'
    default: return 'bg-gray-200'
  }
}

function renderMd(t: string) { return marked.parse(t) as string }
function escapeHtml(t: string) {
  return t.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')
}
function scrollBottom() {
  nextTick(() => { if (chatArea.value) chatArea.value.scrollTop = chatArea.value.scrollHeight })
}
</script>
