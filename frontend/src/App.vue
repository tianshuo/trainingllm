<template>
  <div class="flex flex-col h-full bg-gray-50">

    <header class="shrink-0 bg-white border-b border-gray-200 px-5 py-3 flex items-center justify-between">
      <div class="flex items-center gap-3">
        <div class="w-8 h-8 rounded-xl bg-blue-600 flex items-center justify-center text-white font-bold text-sm select-none">T</div>
        <div>
          <div class="text-sm font-semibold text-gray-900 leading-tight">TrainingLLM</div>
          <div class="text-xs text-gray-400">Viral Short Videos</div>
        </div>
      </div>

      <button
        @click="toggleRole"
        class="flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold border transition-colors"
        :class="role === 'editor'
          ? 'bg-violet-50 border-violet-200 text-violet-700 hover:bg-violet-100'
          : 'bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100'"
      >
        {{ role === 'editor' ? '📝 Editor mode' : '🎓 Learner mode' }}
        <span class="text-xs opacity-40 border-l pl-2">switch</span>
      </button>
    </header>

    <main class="flex-1 min-h-0">
      <EditorView v-if="role === 'editor'" />
      <LearnerView v-else />
    </main>

  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import EditorView from './views/EditorView.vue'
import LearnerView from './views/LearnerView.vue'

const role = ref<'editor' | 'learner'>('learner')
const toggleRole = () => { role.value = role.value === 'editor' ? 'learner' : 'editor' }
</script>
