<template>
  <div class="debug-panel border-l border-gray-200 bg-gray-900 text-green-400 flex flex-col w-80 shrink-0">
    <div class="px-3 py-2 border-b border-gray-700 flex items-center justify-between">
      <span class="text-xs font-mono font-bold text-gray-400">DEBUG LOG</span>
      <button @click="$emit('close')" class="text-gray-500 hover:text-gray-300 text-xs">×</button>
    </div>

    <div class="flex-1 overflow-y-auto p-2 space-y-1 text-[10px] font-mono">
      <div
        v-for="(entry, i) in entries"
        :key="i"
        class="py-0.5 border-b border-gray-800"
        :class="entryColor(entry.type)"
      >
        <div class="flex items-center gap-1">
          <span class="text-gray-600">{{ formatTime(entry.timestamp) }}</span>
          <span class="font-bold" :class="typeBadgeColor(entry.type)">{{ entry.type }}</span>
          <span v-if="entry.toolName" class="text-purple-400">{{ entry.toolName }}</span>
        </div>
        <div class="text-gray-300 break-all whitespace-pre-wrap">{{ truncate(entry.content, 200) }}</div>
      </div>

      <div v-if="!entries.length" class="text-center text-gray-600 py-4">
        No debug entries yet. Start chatting to see agent communications.
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ChatHistoryEntry } from '../types'

defineProps<{
  entries: ChatHistoryEntry[]
}>()

defineEmits<{
  close: []
}>()

function formatTime(ts: string) {
  try {
    return new Date(ts).toLocaleTimeString('en', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })
  } catch { return '' }
}

function entryColor(type: string) {
  switch (type) {
    case 'tool_call': return 'text-purple-400'
    case 'tool_result': return 'text-blue-400'
    case 'system_event': return 'text-yellow-400'
    case 'user_message': return 'text-green-400'
    case 'agent_response': return 'text-cyan-400'
    default: return 'text-gray-400'
  }
}

function typeBadgeColor(type: string) {
  switch (type) {
    case 'tool_call': return 'text-purple-300'
    case 'tool_result': return 'text-blue-300'
    case 'system_event': return 'text-yellow-300'
    default: return 'text-gray-400'
  }
}

function truncate(s: string, max: number) {
  return s.length > max ? s.slice(0, max) + '...' : s
}
</script>
