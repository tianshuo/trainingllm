<template>
  <div class="flex h-full">

    <!-- Sidebar: lesson → question tree -->
    <div class="w-64 shrink-0 bg-white border-r border-gray-200 flex flex-col">
      <div class="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
        <span class="text-xs font-semibold text-gray-500 uppercase tracking-wider">Lessons</span>
        <button
          @click="addLesson"
          class="text-xs px-2.5 py-1 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors"
        >+ Lesson</button>
      </div>

      <div class="flex-1 overflow-y-auto py-1.5">
        <div v-for="(lesson, li) in lessons" :key="lesson.id" class="mb-0.5">
          <!-- Lesson header -->
          <div
            class="group mx-1.5 flex items-center gap-1 px-3 py-2 rounded-lg cursor-pointer transition-colors"
            :class="expandedLesson === lesson.id ? 'bg-gray-100 text-gray-900' : 'text-gray-600 hover:bg-gray-50'"
            @click="toggleLesson(lesson.id)"
          >
            <span class="text-[10px] text-gray-400 mr-1">{{ expandedLesson === lesson.id ? '▼' : '▶' }}</span>
            <span class="flex-1 text-sm font-medium truncate">{{ lesson.title }}</span>
            <div class="hidden group-hover:flex items-center gap-0.5">
              <button @click.stop="moveLessonUp(li)" :disabled="li === 0"
                class="w-5 h-5 rounded hover:bg-gray-200 text-xs text-gray-500 flex items-center justify-center disabled:opacity-25">↑</button>
              <button @click.stop="moveLessonDown(li)" :disabled="li === lessons.length - 1"
                class="w-5 h-5 rounded hover:bg-gray-200 text-xs text-gray-500 flex items-center justify-center disabled:opacity-25">↓</button>
              <button @click.stop="removeLesson(li)"
                class="w-5 h-5 rounded hover:bg-red-100 text-red-400 text-xs flex items-center justify-center">×</button>
            </div>
          </div>

          <!-- Questions under this lesson -->
          <div v-if="expandedLesson === lesson.id" class="ml-5 mr-1.5 mb-1">
            <div
              v-for="(q, qi) in lesson.questions"
              :key="q.id"
              @click="selectQuestion(lesson.id, q.id)"
              class="group flex items-center gap-1 px-3 py-1.5 rounded-md cursor-pointer transition-colors text-sm"
              :class="selectedLessonId === lesson.id && selectedQuestionId === q.id
                ? 'bg-blue-50 text-blue-700'
                : 'text-gray-500 hover:bg-gray-50'"
            >
              <span class="flex-1 truncate">Q{{ qi + 1 }}</span>
              <div class="hidden group-hover:flex items-center gap-0.5">
                <button @click.stop="moveQuestionUp(lesson.id, qi, lesson.questions)"
                  :disabled="qi === 0"
                  class="w-4 h-4 rounded hover:bg-gray-200 text-[10px] text-gray-500 flex items-center justify-center disabled:opacity-25">↑</button>
                <button @click.stop="moveQuestionDown(lesson.id, qi, lesson.questions)"
                  :disabled="qi === lesson.questions.length - 1"
                  class="w-4 h-4 rounded hover:bg-gray-200 text-[10px] text-gray-500 flex items-center justify-center disabled:opacity-25">↓</button>
                <button @click.stop="removeQuestion(lesson.id, q.id)"
                  class="w-4 h-4 rounded hover:bg-red-100 text-red-400 text-[10px] flex items-center justify-center">×</button>
              </div>
            </div>

            <!-- Add question button -->
            <button
              @click="addQuestion(lesson.id)"
              class="w-full text-left px-3 py-1.5 text-xs text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
            >+ Add question</button>
          </div>
        </div>

        <p v-if="lessons.length === 0" class="text-center text-xs text-gray-400 py-8">No lessons yet</p>
      </div>
    </div>

    <!-- Editor + FSM pane -->
    <div class="flex-1 flex min-w-0">

      <div v-if="!selectedQuestionId" class="flex-1 flex items-center justify-center bg-white">
        <p class="text-sm text-gray-400">Select a question to edit</p>
      </div>

      <template v-else>
        <!-- Left: Markdown editor -->
        <div class="flex-1 flex flex-col min-w-0 bg-white border-r border-gray-100">
          <div class="shrink-0 border-b border-gray-100 px-5 py-3 flex items-center justify-between bg-white">
            <div class="flex items-center gap-3">
              <input
                v-model="editLessonTitle"
                @blur="saveLessonTitle"
                @keydown.enter="($event.target as HTMLInputElement).blur()"
                class="text-sm font-semibold text-gray-800 bg-transparent border-b border-transparent hover:border-gray-300 focus:border-blue-400 focus:outline-none px-0 py-0.5 w-48"
              />
              <span class="text-xs text-gray-400">/ {{ selectedQuestionId }}</span>
            </div>
            <div class="flex items-center gap-3">
              <span v-if="saved" class="text-xs text-green-600 font-medium">Saved</span>
              <button
                @click="saveContent"
                :disabled="saving"
                class="px-4 py-1.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >{{ saving ? 'Saving...' : 'Save' }}</button>
            </div>
          </div>

          <textarea
            v-model="editContent"
            spellcheck="false"
            placeholder="Write your trainer prompt in Markdown..."
            class="flex-1 p-5 font-mono text-sm resize-none focus:outline-none bg-gray-50 text-gray-800 leading-relaxed"
          />
        </div>

        <!-- Right: FSM visualization + Persona tester -->
        <div class="w-[420px] shrink-0 flex flex-col bg-white overflow-hidden">
          <div class="shrink-0 px-4 py-3 border-b border-gray-100 flex items-center justify-between">
            <span class="text-xs font-semibold text-gray-500 uppercase tracking-wider">Course FSM</span>
            <button
              @click="regenerateFsm"
              :disabled="generatingFsm"
              class="text-xs px-2.5 py-1 bg-violet-600 text-white rounded-md font-medium hover:bg-violet-700 disabled:opacity-50 transition-colors"
            >{{ generatingFsm ? 'Generating...' : 'Regenerate' }}</button>
          </div>

          <!-- FSM graph -->
          <div class="flex-1 overflow-auto min-h-0">
            <FsmVisualization
              :fsm="currentFsm"
              @nodeClick="onNodeClick"
            />

            <!-- Node detail popup -->
            <div v-if="selectedNode" class="mx-3 mb-3 p-3 bg-gray-50 rounded-lg border border-gray-200 text-xs">
              <div class="flex justify-between items-start mb-2">
                <span class="font-semibold text-gray-800">{{ selectedNode.label }}</span>
                <button @click="selectedNode = null" class="text-gray-400 hover:text-gray-600">×</button>
              </div>
              <div class="space-y-1 text-gray-600">
                <div><span class="font-medium">Type:</span> {{ selectedNode.type }}</div>
                <div><span class="font-medium">Objective:</span> {{ selectedNode.objective }}</div>
                <div v-if="selectedNode.correctAnswers?.length">
                  <span class="font-medium">Answers:</span> {{ selectedNode.correctAnswers.join(', ') }}
                </div>
                <div v-if="selectedNode.hints?.length">
                  <span class="font-medium">Hints:</span>
                  <ol class="list-decimal ml-4 mt-0.5">
                    <li v-for="h in selectedNode.hints" :key="h">{{ h }}</li>
                  </ol>
                </div>
                <div><span class="font-medium">Optional:</span> {{ selectedNode.optional ? 'yes' : 'no' }}</div>
                <div><span class="font-medium">Max attempts:</span> {{ selectedNode.maxAttempts }}</div>
              </div>
            </div>
          </div>

          <!-- Persona tester -->
          <PersonaTester :courseId="currentCourseId" />
        </div>
      </template>

    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { api } from '../api'
import type { Lesson, CourseFSM, CourseFSMNode } from '../types'
import FsmVisualization from '../components/FsmVisualization.vue'
import PersonaTester from '../components/PersonaTester.vue'

const lessons           = ref<Lesson[]>([])
const expandedLesson    = ref<string>('')
const selectedLessonId  = ref<string>('')
const selectedQuestionId = ref<string>('')
const editContent       = ref('')
const editLessonTitle   = ref('')
const saving            = ref(false)
const saved             = ref(false)
const currentFsm        = ref<CourseFSM | null>(null)
const selectedNode      = ref<CourseFSMNode | null>(null)
const generatingFsm     = ref(false)

const currentCourseId = computed(() => {
  if (!selectedLessonId.value || !selectedQuestionId.value) return ''
  return `${selectedLessonId.value}/${selectedQuestionId.value}`
})

onMounted(loadLessons)

async function loadLessons() {
  lessons.value = await api.getLessons()
  // Auto-expand first lesson
  if (lessons.value.length && !expandedLesson.value) {
    expandedLesson.value = lessons.value[0].id
    if (lessons.value[0].questions.length) {
      selectQuestion(lessons.value[0].id, lessons.value[0].questions[0].id)
    }
  }
}

function toggleLesson(lessonId: string) {
  expandedLesson.value = expandedLesson.value === lessonId ? '' : lessonId
}

async function selectQuestion(lessonId: string, qId: string) {
  selectedLessonId.value = lessonId
  selectedQuestionId.value = qId
  saved.value = false
  selectedNode.value = null

  const lesson = lessons.value.find((l) => l.id === lessonId)
  const q = lesson?.questions.find((q) => q.id === qId)
  editContent.value = q?.content ?? ''
  editLessonTitle.value = lesson?.title ?? ''

  // Try to load existing FSM
  try {
    currentFsm.value = await api.getFsm(`${lessonId}/${qId}`)
  } catch {
    currentFsm.value = null
  }
}

async function saveContent() {
  if (!selectedLessonId.value || !selectedQuestionId.value) return
  saving.value = true; saved.value = false
  await api.updateQuestion(selectedLessonId.value, selectedQuestionId.value, editContent.value)

  // Update local state
  const lesson = lessons.value.find((l) => l.id === selectedLessonId.value)
  const q = lesson?.questions.find((q) => q.id === selectedQuestionId.value)
  if (q) q.content = editContent.value

  saving.value = false; saved.value = true
  setTimeout(() => (saved.value = false), 2500)

  // Auto-regenerate FSM after save
  regenerateFsm()
}

async function regenerateFsm() {
  if (!currentCourseId.value) return
  generatingFsm.value = true
  try {
    currentFsm.value = await api.generateFsm(currentCourseId.value)
  } catch (err) {
    console.error('[regenerateFsm]', err)
  }
  generatingFsm.value = false
}

function onNodeClick(nodeId: string) {
  if (!currentFsm.value) return
  const node = currentFsm.value.nodes.find((n) => n.id === nodeId)
  selectedNode.value = selectedNode.value?.id === nodeId ? null : (node ?? null)
}

async function saveLessonTitle() {
  if (!selectedLessonId.value || !editLessonTitle.value.trim()) return
  await api.updateLesson(selectedLessonId.value, editLessonTitle.value.trim())
  const lesson = lessons.value.find((l) => l.id === selectedLessonId.value)
  if (lesson) lesson.title = editLessonTitle.value.trim()
}

async function addLesson() {
  const lesson = await api.createLesson()
  lessons.value.push(lesson)
  expandedLesson.value = lesson.id
}

async function removeLesson(i: number) {
  const lesson = lessons.value[i]
  if (!confirm(`Delete "${lesson.title}" and all its questions?`)) return
  await api.deleteLesson(lesson.id)
  lessons.value.splice(i, 1)
  if (selectedLessonId.value === lesson.id) {
    selectedLessonId.value = ''
    selectedQuestionId.value = ''
    editContent.value = ''
  }
}

async function addQuestion(lessonId: string) {
  const q = await api.createQuestion(lessonId)
  const lesson = lessons.value.find((l) => l.id === lessonId)
  if (lesson) {
    lesson.questions.push(q)
    selectQuestion(lessonId, q.id)
  }
}

async function removeQuestion(lessonId: string, qId: string) {
  if (!confirm(`Delete this question?`)) return
  await api.deleteQuestion(lessonId, qId)
  const lesson = lessons.value.find((l) => l.id === lessonId)
  if (lesson) {
    lesson.questions = lesson.questions.filter((q) => q.id !== qId)
    if (selectedQuestionId.value === qId) {
      selectedQuestionId.value = ''
      editContent.value = ''
    }
  }
}

async function moveLessonUp(i: number) {
  if (i === 0) return
  const arr = lessons.value;
  [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]]
  await api.reorderLessons(arr.map((l) => l.id))
  await loadLessons()
}

async function moveLessonDown(i: number) {
  if (i >= lessons.value.length - 1) return
  const arr = lessons.value;
  [arr[i], arr[i + 1]] = [arr[i + 1], arr[i]]
  await api.reorderLessons(arr.map((l) => l.id))
  await loadLessons()
}

async function moveQuestionUp(lessonId: string, qi: number, questions: any[]) {
  if (qi === 0) return
  const ids = questions.map((q) => q.id);
  [ids[qi - 1], ids[qi]] = [ids[qi], ids[qi - 1]]
  await api.reorderQuestions(lessonId, ids)
  await loadLessons()
}

async function moveQuestionDown(lessonId: string, qi: number, questions: any[]) {
  if (qi >= questions.length - 1) return
  const ids = questions.map((q) => q.id);
  [ids[qi], ids[qi + 1]] = [ids[qi + 1], ids[qi]]
  await api.reorderQuestions(lessonId, ids)
  await loadLessons()
}
</script>
