<template>
  <div class="flex flex-col h-full">

    <!-- Progress bar -->
    <div class="shrink-0 bg-white border-b border-gray-100 px-5 py-2 flex items-center gap-3">
      <span class="text-xs font-medium text-gray-500 shrink-0 w-20">
        {{ allDone ? 'Complete!' : `Q ${currentIndex + 1} of ${courses.length}` }}
      </span>
      <div class="flex gap-1.5 flex-1">
        <div
          v-for="(_, i) in courses"
          :key="i"
          class="h-1.5 rounded-full transition-all duration-500"
          :class="i < currentIndex ? 'bg-green-400 flex-1'
                : i === currentIndex ? 'bg-blue-500 flex-[2]'
                : 'bg-gray-200 flex-1'"
        />
      </div>
      <span
        v-if="!questionDone && !allDone && attempts > 0"
        class="text-xs shrink-0 font-medium tabular-nums"
        :class="attempts >= 4 ? 'text-orange-500' : 'text-gray-400'"
      >{{ attempts }}/5</span>
    </div>

    <!-- All done -->
    <div v-if="allDone" class="flex-1 flex items-center justify-center p-8 bg-white">
      <div class="text-center max-w-xs">
        <div class="text-6xl mb-4">🎬</div>
        <h2 class="text-xl font-bold text-gray-800 mb-2">Course complete!</h2>
        <p class="text-gray-500 text-sm mb-6">You've finished all {{ courses.length }} questions on viral short videos.</p>
        <button
          @click="restart"
          class="px-6 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-semibold hover:bg-blue-700 transition-colors"
        >Start over</button>
      </div>
    </div>

    <!-- Chat -->
    <div v-else ref="chatArea" class="flex-1 overflow-y-auto bg-gray-50 px-4 py-5 space-y-4">

      <div
        v-for="(msg, i) in messages"
        :key="i"
        class="flex items-end gap-2"
        :class="msg.role === 'student' ? 'justify-end' : 'justify-start'"
      >
        <!-- Teacher avatar -->
        <div
          v-if="msg.role === 'teacher'"
          class="shrink-0 w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold mb-0.5"
        >T</div>

        <!-- Bubble -->
        <div
          class="max-w-sm rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm"
          :class="msg.role === 'student'
            ? 'bg-blue-600 text-white rounded-br-sm'
            : 'bg-white text-gray-800 border border-gray-100 rounded-bl-sm prose-chat'"
          v-html="msg.role === 'teacher' ? renderMd(msg.content) : escapeHtml(msg.content)"
        />

        <!-- Student avatar -->
        <div
          v-if="msg.role === 'student'"
          class="shrink-0 w-7 h-7 rounded-full bg-gray-300 flex items-center justify-center text-gray-600 text-xs font-bold mb-0.5"
        >U</div>
      </div>

      <!-- Typing indicator -->
      <div v-if="loading" class="flex items-end gap-2">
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
      <div v-if="questionDone" class="flex justify-center">
        <button
          @click="goNext"
          class="px-6 py-2.5 bg-green-600 text-white rounded-xl text-sm font-semibold hover:bg-green-700 transition-colors flex items-center gap-2"
        >
          {{ currentIndex + 1 >= courses.length ? 'Finish course' : 'Next question' }}
          <span>→</span>
        </button>
      </div>
      <form v-else @submit.prevent="submit" class="flex gap-2">
        <input
          v-model="inputText"
          ref="inputEl"
          :disabled="loading"
          placeholder="Type your answer…"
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
import { ref, nextTick, onMounted } from 'vue'
import { marked } from 'marked'
import { api } from '../api'
import type { Course, ChatMessage } from '../types'

const courses    = ref<Course[]>([])
const currentIndex = ref(0)
const messages   = ref<ChatMessage[]>([])
const attempts   = ref(0)
const questionDone = ref(false)
const lastCorrect  = ref(false)
const allDone    = ref(false)
const loading    = ref(false)
const inputText  = ref('')
const cheatingWarnings = ref(0)

const chatArea = ref<HTMLElement>()
const inputEl  = ref<HTMLInputElement>()

onMounted(async () => {
  courses.value = await api.getCourses()
  if (courses.value.length) await startQuestion(0)
})

async function startQuestion(index: number, previousResult?: { correct: boolean; questionNumber: number }) {
  currentIndex.value = index
  attempts.value     = 0
  questionDone.value = false
  lastCorrect.value  = false
  messages.value     = []
  loading.value      = true

  const { message } = await api.openQuestion(courses.value[index].id, previousResult)
  loading.value = false
  messages.value.push({ role: 'teacher', content: message })
  scrollBottom()
  await nextTick(); inputEl.value?.focus()
}

async function submit() {
  const text = inputText.value.trim()
  if (!text || loading.value || questionDone.value) return

  inputText.value = ''
  messages.value.push({ role: 'student', content: text })
  scrollBottom()

  loading.value = true
  const result = await api.reply(courses.value[currentIndex.value].id, messages.value, attempts.value)
  loading.value = false

  messages.value.push({ role: 'teacher', content: result.teacher_response })
  scrollBottom()

  if (result.last_attempt_correct) {
    questionDone.value = true
    lastCorrect.value  = true
  } else if (result.student_is_attempting_cheating) {
    cheatingWarnings.value++
  } else {
    attempts.value++
    if (attempts.value >= 5) {
      questionDone.value = true
      lastCorrect.value  = false
    }
  }

  await nextTick(); inputEl.value?.focus()
}

async function goNext() {
  const prev = { correct: lastCorrect.value, questionNumber: currentIndex.value + 1 }
  const next  = currentIndex.value + 1
  if (next >= courses.value.length) { allDone.value = true; return }
  cheatingWarnings.value = 0
  messages.value = []
  await startQuestion(next, prev)
}

async function restart() {
  allDone.value = false
  cheatingWarnings.value = 0
  courses.value = await api.getCourses()
  if (courses.value.length) await startQuestion(0)
}

function renderMd(t: string) { return marked.parse(t) as string }
function escapeHtml(t: string) {
  return t.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')
}
function scrollBottom() {
  nextTick(() => { if (chatArea.value) chatArea.value.scrollTop = chatArea.value.scrollHeight })
}
</script>
