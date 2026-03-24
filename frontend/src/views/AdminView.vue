<template>
  <div class="flex h-full">

    <!-- Left panel: User management + Learner list -->
    <div class="w-96 shrink-0 border-r border-gray-200 bg-white flex flex-col">

      <!-- Create user form -->
      <div class="shrink-0 border-b border-gray-200 p-4">
        <h2 class="text-sm font-semibold text-gray-700 mb-3">Create Learner</h2>
        <form @submit.prevent="createNewUser" class="space-y-2">
          <input
            v-model="newUserName"
            placeholder="Name *"
            class="w-full px-3 py-2 bg-gray-50 rounded-lg text-sm border border-gray-200 focus:outline-none focus:border-blue-400"
          />
          <input
            v-model="newUserPhone"
            placeholder="Phone (optional)"
            class="w-full px-3 py-2 bg-gray-50 rounded-lg text-sm border border-gray-200 focus:outline-none focus:border-blue-400"
          />
          <select
            v-model="newUserLesson"
            class="w-full px-3 py-2 bg-gray-50 rounded-lg text-sm border border-gray-200 focus:outline-none focus:border-blue-400"
          >
            <option v-for="lesson in lessons" :key="lesson.id" :value="lesson.id">
              {{ lesson.title }}
            </option>
          </select>
          <button
            type="submit"
            :disabled="!newUserName.trim() || creatingUser"
            class="w-full py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700 disabled:opacity-40 transition-colors"
          >{{ creatingUser ? 'Creating...' : 'Add Learner' }}</button>
        </form>
      </div>

      <!-- Learner list header + export -->
      <div class="px-4 py-2 bg-gray-50 border-b border-gray-100 flex items-center justify-between">
        <span class="text-xs font-semibold text-gray-500 uppercase tracking-wider">Learners ({{ learners.length }})</span>
        <div class="flex items-center gap-2">
          <button
            v-if="notStartedCount > 0"
            @click="exportInvites"
            class="text-xs text-green-600 hover:text-green-800 font-medium"
            :title="`Export ${notStartedCount} pending invites`"
          >Export ({{ notStartedCount }})</button>
          <button @click="refreshLearners" class="text-xs text-blue-500 hover:text-blue-700">Refresh</button>
        </div>
      </div>

      <!-- Learner list -->
      <div class="flex-1 overflow-y-auto">
        <div v-if="learners.length === 0" class="p-4 text-sm text-gray-400 text-center">
          No learners yet. Create one above.
        </div>

        <div
          v-for="learner in learners"
          :key="learner.userId"
          @click="selectLearner(learner)"
          class="px-4 py-3 border-b border-gray-100 cursor-pointer hover:bg-gray-50 transition-colors"
          :class="selectedLearner?.userId === learner.userId ? 'bg-blue-50 border-l-2 border-l-blue-500' : ''"
        >
          <div class="flex items-center justify-between mb-1">
            <span class="text-sm font-medium text-gray-900">{{ learner.name }}</span>
            <span
              class="text-[10px] font-semibold px-2 py-0.5 rounded-full"
              :class="statusBadge(learner.status)"
            >{{ statusLabel(learner.status) }}</span>
          </div>
          <div class="flex items-center gap-3 text-xs text-gray-400">
            <span class="font-mono">{{ learner.inviteCode }}</span>
            <span v-if="learner.phone">{{ learner.phone }}</span>
            <span v-if="learner.messageCount > 0">{{ learner.messageCount }} msgs</span>
          </div>
          <div class="flex items-center gap-3 text-[10px] text-gray-400 mt-0.5">
            <span v-if="learner.startedAt">Started: {{ formatTimeShort(learner.startedAt) }}</span>
            <span v-if="learner.completedAt">Finished: {{ formatTimeShort(learner.completedAt) }}</span>
          </div>
          <!-- Flags -->
          <div v-if="learner.flags?.isEscalated || learner.flags?.totalCheatingAttempts > 0" class="mt-1 flex gap-1.5">
            <span v-if="learner.flags.isEscalated" class="text-[10px] px-1.5 py-0.5 bg-red-100 text-red-600 rounded">ESCALATED</span>
            <span v-if="learner.flags.totalCheatingAttempts > 0" class="text-[10px] px-1.5 py-0.5 bg-orange-100 text-orange-600 rounded">
              Cheating: {{ learner.flags.totalCheatingAttempts }}
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- Right panel: Learner detail / Chat logs -->
    <div class="flex-1 flex flex-col min-w-0">
      <div v-if="!selectedLearner" class="flex-1 flex items-center justify-center text-gray-400 text-sm">
        Select a learner to view details
      </div>

      <template v-else>
        <!-- Learner info header -->
        <div class="shrink-0 bg-white border-b border-gray-200 px-6 py-4">
          <div class="flex items-center justify-between">
            <div>
              <h2 class="text-lg font-bold text-gray-900">{{ selectedLearner.name }}</h2>
              <div class="flex items-center gap-4 text-xs text-gray-500 mt-1">
                <span>Invite: <span class="font-mono font-semibold">{{ selectedLearner.inviteCode }}</span></span>
                <span>Link: <span class="font-mono text-blue-500 cursor-pointer" @click="copyInviteLink(selectedLearner.inviteCode)">{{ inviteLink(selectedLearner.inviteCode) }}</span></span>
                <span v-if="selectedLearner.phone">Phone: {{ selectedLearner.phone }}</span>
              </div>
            </div>
            <button
              @click="confirmDeleteUser(selectedLearner)"
              class="px-3 py-1.5 text-xs text-red-500 border border-red-200 rounded-lg hover:bg-red-50 transition-colors"
            >Delete</button>
          </div>

          <!-- Progress info -->
          <div v-if="learnerDetail" class="mt-3">
            <div class="flex items-center gap-3 text-xs text-gray-500">
              <span>Progress: {{ questionsCompleted }} questions completed</span>
              <span>Messages sent: {{ totalMessages }}</span>
              <span v-if="learnerDetail.progress?.lastActiveAt" class="text-gray-400">
                Last active: {{ formatTime(learnerDetail.progress.lastActiveAt) }}
              </span>
            </div>
          </div>
        </div>

        <!-- Chat logs -->
        <div class="flex-1 overflow-y-auto bg-gray-50 p-6">
          <div v-if="loadingDetail" class="text-center text-gray-400 text-sm py-8">Loading...</div>

          <div v-else-if="!learnerDetail?.chatLog?.length" class="text-center text-gray-400 text-sm py-8">
            No chat history yet.
          </div>

          <template v-else>
            <div v-for="(log, i) in learnerDetail.chatLog" :key="i" class="mb-6">
              <div class="text-xs font-semibold text-gray-500 mb-2 flex items-center gap-2">
                <span>{{ log.courseId }}</span>
                <span
                  class="text-[10px] px-1.5 py-0.5 rounded-full"
                  :class="log.completed ? 'bg-green-100 text-green-600' : 'bg-yellow-100 text-yellow-600'"
                >{{ log.completed ? 'Completed' : 'In progress' }}</span>
              </div>

              <div class="space-y-2 bg-white rounded-xl p-4 border border-gray-100">
                <div
                  v-for="(msg, j) in log.messages"
                  :key="j"
                  class="flex"
                  :class="msg.role === 'student' ? 'justify-end' : 'justify-start'"
                >
                  <div class="max-w-[80%]">
                    <div
                      class="rounded-2xl px-3 py-2 text-sm"
                      :class="msg.role === 'student'
                        ? 'bg-blue-600 text-white rounded-br-sm'
                        : 'bg-gray-100 text-gray-800 rounded-bl-sm'"
                    >{{ msg.content }}</div>
                    <div v-if="msg.timestamp" class="text-[10px] text-gray-300 mt-0.5 px-1"
                      :class="msg.role === 'student' ? 'text-right' : ''"
                    >{{ formatTimeShort(msg.timestamp) }}</div>
                  </div>
                </div>
              </div>
            </div>
          </template>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { api } from '../api'
import type { Lesson } from '../types'

interface LearnerSummary {
  userId: string
  userName: string
  name: string
  phone?: string
  inviteCode: string
  status: string
  flags: { totalCheatingAttempts: number; totalRandomGuesses: number; isEscalated: boolean }
  lastActiveAt: string
  startedAt?: string
  completedAt?: string
  questionsCompleted: number
  questionsTotal: number
  messageCount: number
}

const lessons = ref<Lesson[]>([])
const learners = ref<LearnerSummary[]>([])
const selectedLearner = ref<LearnerSummary | null>(null)
const learnerDetail = ref<any>(null)
const loadingDetail = ref(false)

// Create user form
const newUserName = ref('')
const newUserPhone = ref('')
const newUserLesson = ref('')
const creatingUser = ref(false)

// WebSocket for real-time updates
let ws: WebSocket | null = null

const notStartedCount = computed(() =>
  learners.value.filter(l => l.status === 'not_started').length
)

const questionsCompleted = computed(() => {
  if (!learnerDetail.value?.chatLog) return 0
  return learnerDetail.value.chatLog.filter((l: any) => l.completed).length
})

const totalMessages = computed(() => {
  if (!learnerDetail.value?.chatLog) return 0
  return learnerDetail.value.chatLog.reduce((sum: number, log: any) =>
    sum + (log.messages?.filter((m: any) => m.role === 'student').length ?? 0), 0)
})

onMounted(async () => {
  const [, lessonList] = await Promise.all([refreshLearners(), api.getLessons()])
  lessons.value = lessonList
  if (lessonList.length) newUserLesson.value = lessonList[0].id
  connectWebSocket()
})

onUnmounted(() => {
  ws?.close()
})

function connectWebSocket() {
  const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
  ws = new WebSocket(`${protocol}//${location.host}/ws/admin`)

  ws.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data)
      if (data.type === 'learner_update') {
        refreshLearners()
        if (selectedLearner.value?.userId === data.userId) {
          loadLearnerDetail(data.userId)
        }
      }
    } catch {}
  }

  ws.onclose = () => {
    setTimeout(connectWebSocket, 3000)
  }
}

async function refreshLearners() {
  try {
    learners.value = await api.getAdminLearners()
  } catch (err) {
    console.error('Failed to load learners:', err)
  }
}

async function createNewUser() {
  if (!newUserName.value.trim()) return
  creatingUser.value = true
  try {
    await api.createUser(
      newUserName.value.trim(),
      newUserPhone.value.trim() || undefined,
      newUserLesson.value || undefined
    )
    newUserName.value = ''
    newUserPhone.value = ''
    await refreshLearners()
  } catch (err) {
    console.error('Failed to create user:', err)
  } finally {
    creatingUser.value = false
  }
}

function exportInvites() {
  const pending = learners.value.filter(l => l.status === 'not_started')
  if (!pending.length) return

  const lines = ['Name,InviteCode,Link']
  for (const l of pending) {
    lines.push(`${l.name},${l.inviteCode},${inviteLink(l.inviteCode)}`)
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `invites_${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

async function selectLearner(learner: LearnerSummary) {
  selectedLearner.value = learner
  await loadLearnerDetail(learner.userId)
}

async function loadLearnerDetail(userId: string) {
  loadingDetail.value = true
  try {
    learnerDetail.value = await api.getAdminLearnerDetail(userId)
  } catch (err) {
    console.error('Failed to load learner detail:', err)
  } finally {
    loadingDetail.value = false
  }
}

async function confirmDeleteUser(learner: LearnerSummary) {
  if (!confirm(`Delete learner "${learner.name}"? This cannot be undone.`)) return
  try {
    await api.deleteUser(learner.userId)
    if (selectedLearner.value?.userId === learner.userId) {
      selectedLearner.value = null
      learnerDetail.value = null
    }
    await refreshLearners()
  } catch (err) {
    console.error('Failed to delete user:', err)
  }
}

function inviteLink(code: string) {
  return `${location.origin}/login?code=${code}`
}

function copyInviteLink(code: string) {
  navigator.clipboard.writeText(inviteLink(code))
}

function statusBadge(status: string) {
  switch (status) {
    case 'completed': return 'bg-green-100 text-green-700'
    case 'in_progress': return 'bg-blue-100 text-blue-700'
    default: return 'bg-gray-100 text-gray-500'
  }
}

function statusLabel(status: string) {
  switch (status) {
    case 'completed': return 'Finished'
    case 'in_progress': return 'In Progress'
    default: return 'Not Started'
  }
}

function formatTime(ts: string) {
  try { return new Date(ts).toLocaleString() } catch { return ts }
}

function formatTimeShort(ts: string) {
  try {
    const d = new Date(ts)
    return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`
  } catch { return ts }
}
</script>
