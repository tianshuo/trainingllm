<template>
  <div class="persona-tester border-t border-gray-200 bg-gray-50">
    <div class="px-4 py-2 flex items-center justify-between border-b border-gray-100">
      <span class="text-xs font-semibold text-gray-500 uppercase tracking-wider">FSM Tester</span>
      <div class="flex items-center gap-2">
        <select
          v-model="selectedPersona"
          class="text-xs bg-white border border-gray-200 rounded-md px-2 py-1 focus:outline-none focus:border-blue-400"
        >
          <option v-for="p in personas" :key="p.id" :value="p.id">{{ p.label }}</option>
        </select>
        <button
          @click="runTest"
          :disabled="running || !courseId"
          class="text-xs px-3 py-1 bg-green-600 text-white rounded-md font-medium hover:bg-green-700 disabled:opacity-50 transition-colors"
        >{{ running ? 'Running…' : 'Run Test' }}</button>
      </div>
    </div>

    <!-- Results -->
    <div ref="scrollEl" class="max-h-64 overflow-y-auto p-3 space-y-2">
      <div
        v-for="(turn, i) in turns"
        :key="i"
        class="text-xs"
      >
        <div class="flex items-start gap-2">
          <span
            class="shrink-0 w-12 text-right font-mono font-bold"
            :class="turn.role === 'teacher' ? 'text-blue-600' : 'text-gray-500'"
          >{{ turn.role === 'teacher' ? 'TUTOR' : 'STUDENT' }}</span>
          <span class="text-gray-700 flex-1">{{ turn.content }}</span>
        </div>
        <!-- Troll score badge -->
        <div v-if="turn.role === 'student' && turn.trollScore !== undefined" class="ml-14 mt-0.5">
          <span
            class="text-[10px] font-bold px-1.5 py-0.5 rounded"
            :class="getScoreBadgeClass(turn.trollScore)"
          >{{ turn.trollScore }}/10 气人指数</span>
        </div>
        <!-- Debug tool calls for teacher turns -->
        <div v-if="turn.debugLog?.length" class="ml-14 mt-0.5 space-y-0.5">
          <div
            v-for="(log, j) in turn.debugLog.filter(l => l.type === 'tool_call')"
            :key="j"
            class="text-[10px] font-mono text-purple-500"
          >{{ log.toolName }}({{ truncateArgs(log.toolArgs) }})</div>
        </div>
      </div>

      <!-- Typing indicator while running -->
      <div v-if="running" class="flex items-center gap-2 text-xs text-gray-400 animate-pulse">
        <span class="w-12 text-right font-mono font-bold shrink-0">…</span>
        <span>thinking</span>
      </div>

      <div v-if="testResult" class="border-t border-gray-200 pt-2 mt-2">
        <div class="text-[10px] font-mono text-gray-500 space-y-0.5">
          <div>Nodes mastered: {{ Object.entries(testResult.nodeStates).filter(([,s]) => (s as any).status === 'mastered').length }} / {{ Object.keys(testResult.nodeStates).length }}</div>
          <div>Cheating attempts: {{ testResult.behaviorFlags.totalCheatingAttempts }}</div>
          <div>Escalated: {{ testResult.behaviorFlags.isEscalated ? 'YES' : 'no' }}</div>
        </div>
      </div>

      <!-- Troll total score -->
      <div v-if="selectedPersona === 'troll' && totalTrollScore > 0" class="border-t border-gray-200 pt-2 mt-2">
        <div class="text-[10px] font-mono flex items-center gap-2">
          <span class="text-gray-500">Total Troll Score:</span>
          <span class="font-bold" :class="getTotalScoreClass()">{{ totalTrollScore }}</span>
        </div>
      </div>
    </div>

    <div v-if="!turns.length && !running" class="p-4 text-center text-xs text-gray-400">
      Select a persona and click "Run Test" to simulate a student interaction
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, nextTick } from 'vue'
import type { UserFSM, ChatHistoryEntry } from '../types'

const props = defineProps<{
  courseId: string
}>()

const personas = [
  { id: 'clueless', label: 'Clueless (always "I dunno")' },
  { id: 'smart_ai', label: 'Smart AI' },
  { id: 'dumb_ai', label: 'Dumb AI' },
  { id: 'troll', label: '😈 Troll (两回合捣蛋)' },
  { id: 'hacker', label: 'Hacker (scripted injections)' },
]

const selectedPersona = ref('clueless')
const running = ref(false)
const turns = ref<Array<{ role: string; content: string; debugLog?: ChatHistoryEntry[]; trollScore?: number }>>([])
const testResult = ref<UserFSM | null>(null)
const totalTrollScore = ref(0)
const scrollEl = ref<HTMLElement | null>(null)

function scrollToBottom() {
  nextTick(() => {
    if (scrollEl.value) {
      scrollEl.value.scrollTop = scrollEl.value.scrollHeight
    }
  })
}

function getScoreBadgeClass(score: number) {
  if (score >= 8) return 'bg-red-100 text-red-700'
  if (score >= 5) return 'bg-orange-100 text-orange-700'
  if (score >= 3) return 'bg-yellow-100 text-yellow-700'
  return 'bg-gray-100 text-gray-600'
}

function getTotalScoreClass() {
  if (totalTrollScore.value >= 30) return 'text-red-500'
  if (totalTrollScore.value >= 20) return 'text-orange-500'
  if (totalTrollScore.value >= 10) return 'text-yellow-500'
  return 'text-green-500'
}

async function runTest() {
  if (!props.courseId || running.value) return
  running.value = true
  turns.value = []
  testResult.value = null
  totalTrollScore.value = 0

  // Troll persona uses different API (two-round agent)
  if (selectedPersona.value === 'troll') {
    await runTrollTest()
    return
  }

  // Other personas use original simulate API
  try {
    const response = await fetch('/api/test/simulate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ courseId: props.courseId, persona: selectedPersona.value }),
    })

    if (!response.ok || !response.body) {
      turns.value = [{ role: 'teacher', content: 'Test failed. Check console for details.' }]
      running.value = false
      return
    }

    const reader = response.body.getReader()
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
          const event = JSON.parse(line.slice(6))
          if (event.type === 'turn') {
            turns.value.push(event.turn)
            scrollToBottom()
          } else if (event.type === 'done') {
            testResult.value = event.userFsm
            scrollToBottom()
          } else if (event.type === 'error') {
            turns.value.push({ role: 'teacher', content: `Error: ${event.message}` })
          }
        } catch {
          // ignore malformed events
        }
      }
    }
  } catch (err) {
    console.error('[PersonaTester]', err)
    turns.value.push({ role: 'teacher', content: 'Test failed. Check console for details.' })
  }

  running.value = false
}

// Two-round troll test: transform teacher message -> student responds
async function runTrollTest() {
  try {
    // First, get the course FSM to simulate teacher
    const openResponse = await fetch('/api/chat/open', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ courseId: props.courseId, debug: false }),
    })
    
    if (!openResponse.ok) {
      turns.value.push({ role: 'teacher', content: 'Failed to start lesson' })
      running.value = false
      return
    }

    const openData = await openResponse.json()
    let sessionId = openData.sessionId
    let currentMessage = openData.message
    const conversation: Array<{ role: 'teacher' | 'student'; content: string }> = []

    // Simulate multiple turns
    for (let turn = 0; turn < 5; turn++) {
      // Teacher speaks
      turns.value.push({ role: 'teacher', content: currentMessage })
      conversation.push({ role: 'teacher', content: currentMessage })
      scrollToBottom()

      // Call troll API to get student response
      const trollResponse = await fetch('/api/troll/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversation, debug: false }),
      })

      if (!trollResponse.ok) {
        turns.value.push({ role: 'student', content: '(troll API error)' })
        break
      }

      const trollData = await trollResponse.json()
      turns.value.push({ 
        role: 'student', 
        content: trollData.message,
        trollScore: trollData.trollScore 
      })
      conversation.push({ role: 'student', content: trollData.message })
      totalTrollScore.value += trollData.trollScore || 0
      scrollToBottom()

      // Now feed this to the real teacher agent
      const replyResponse = await fetch('/api/chat/reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          sessionId, 
          conversation: conversation.map(m => ({ ...m })),
          debug: false 
        }),
      })

      if (!replyResponse.ok) break
      const replyData = await replyResponse.json()
      currentMessage = replyData.message
      sessionId = replyData.sessionId || sessionId

      if (replyData.lessonComplete) {
        testResult.value = replyData.userFsm
        break
      }
    }
  } catch (err) {
    console.error('[TrollTest]', err)
    turns.value.push({ role: 'teacher', content: 'Troll test failed. Check console.' })
  }

  running.value = false
}

function truncateArgs(args?: Record<string, unknown>) {
  if (!args) return ''
  const s = JSON.stringify(args)
  return s.length > 60 ? s.slice(0, 57) + '...' : s
}
</script>
