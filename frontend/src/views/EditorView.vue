<template>
  <div class="flex h-full">

    <!-- Sidebar -->
    <div class="w-56 shrink-0 bg-white border-r border-gray-200 flex flex-col">
      <div class="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
        <span class="text-xs font-semibold text-gray-500 uppercase tracking-wider">Questions</span>
        <button
          @click="addLesson"
          class="text-xs px-2.5 py-1 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors"
        >+ Add</button>
      </div>

      <div class="flex-1 overflow-y-auto py-1.5">
        <div
          v-for="(course, i) in courses"
          :key="course.id"
          @click="selectCourse(i)"
          class="group mx-1.5 flex items-center gap-1 px-3 py-2 rounded-lg cursor-pointer transition-colors"
          :class="selectedIndex === i
            ? 'bg-blue-50 text-blue-700'
            : 'text-gray-600 hover:bg-gray-50'"
        >
          <span class="flex-1 text-sm font-medium truncate">Question {{ i + 1 }}</span>
          <div class="hidden group-hover:flex items-center gap-0.5">
            <button @click.stop="moveUp(i)" :disabled="i === 0"
              class="w-5 h-5 rounded hover:bg-gray-200 text-xs text-gray-500 flex items-center justify-center disabled:opacity-25">↑</button>
            <button @click.stop="moveDown(i)" :disabled="i === courses.length - 1"
              class="w-5 h-5 rounded hover:bg-gray-200 text-xs text-gray-500 flex items-center justify-center disabled:opacity-25">↓</button>
            <button @click.stop="deleteLesson(i)"
              class="w-5 h-5 rounded hover:bg-red-100 text-red-400 text-xs flex items-center justify-center">×</button>
          </div>
        </div>

        <p v-if="courses.length === 0" class="text-center text-xs text-gray-400 py-8">No questions yet</p>
      </div>
    </div>

    <!-- Editor -->
    <div class="flex-1 flex flex-col min-w-0 bg-white">

      <div v-if="selectedIndex === -1" class="flex-1 flex items-center justify-center">
        <p class="text-sm text-gray-400">Select a question to edit</p>
      </div>

      <template v-else>
        <div class="shrink-0 border-b border-gray-100 px-5 py-3 flex items-center justify-between bg-white">
          <div>
            <span class="text-sm font-semibold text-gray-800">Question {{ selectedIndex + 1 }}</span>
            <span class="text-xs text-gray-400 ml-2">trainer prompt (markdown)</span>
          </div>
          <div class="flex items-center gap-3">
            <span v-if="saved" class="text-xs text-green-600 font-medium">✓ Saved</span>
            <button
              @click="saveLesson"
              :disabled="saving"
              class="px-4 py-1.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >{{ saving ? 'Saving…' : 'Save' }}</button>
          </div>
        </div>

        <textarea
          v-model="editContent"
          spellcheck="false"
          placeholder="Write your trainer prompt in Markdown…"
          class="flex-1 p-5 font-mono text-sm resize-none focus:outline-none bg-gray-50 text-gray-800 leading-relaxed"
        />
      </template>

    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { api } from '../api'
import type { Course } from '../types'

const courses       = ref<Course[]>([])
const selectedIndex = ref(-1)
const editContent   = ref('')
const saving        = ref(false)
const saved         = ref(false)

onMounted(loadCourses)

async function loadCourses() {
  courses.value = await api.getCourses()
  if (courses.value.length && selectedIndex.value === -1) selectCourse(0)
}

function selectCourse(i: number) {
  selectedIndex.value = i
  editContent.value   = courses.value[i].content
  saved.value         = false
}

async function saveLesson() {
  if (selectedIndex.value === -1) return
  saving.value = true; saved.value = false
  const c = courses.value[selectedIndex.value]
  await api.updateCourse(c.id, editContent.value)
  courses.value[selectedIndex.value].content = editContent.value
  saving.value = false; saved.value = true
  setTimeout(() => (saved.value = false), 2500)
}

async function addLesson() {
  const c = await api.createCourse()
  courses.value.push(c)
  selectCourse(courses.value.length - 1)
}

async function deleteLesson(i: number) {
  if (!confirm(`Delete Question ${i + 1}?`)) return
  await api.deleteCourse(courses.value[i].id)
  courses.value.splice(i, 1)
  const next = Math.min(selectedIndex.value, courses.value.length - 1)
  if (next >= 0) selectCourse(next)
  else { selectedIndex.value = -1; editContent.value = '' }
}

async function moveUp(i: number) {
  if (i === 0) return
  const arr = courses.value
  ;[arr[i - 1], arr[i]] = [arr[i], arr[i - 1]]
  await api.reorderCourses(arr.map(c => c.id))
  await loadCourses()
  selectCourse(i - 1)
}

async function moveDown(i: number) {
  if (i >= courses.value.length - 1) return
  const arr = courses.value
  ;[arr[i], arr[i + 1]] = [arr[i + 1], arr[i]]
  await api.reorderCourses(arr.map(c => c.id))
  await loadCourses()
  selectCourse(i + 1)
}
</script>
