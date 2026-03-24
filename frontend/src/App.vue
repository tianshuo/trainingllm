<template>
  <div class="flex flex-col h-full bg-gray-50">
    <!-- Header (shown when logged in) -->
    <header v-if="isLoggedIn" class="shrink-0 bg-white border-b border-gray-200 px-5 py-3 flex items-center justify-between">
      <div class="flex items-center gap-3">
        <div class="w-8 h-8 rounded-xl bg-blue-600 flex items-center justify-center text-white font-bold text-sm select-none">T</div>
        <div>
          <div class="text-sm font-semibold text-gray-900 leading-tight">内部培训</div>
          <div class="text-xs text-gray-400">注意：为了改善培训体验，您的回答过程可能会被记录</div>
        </div>
      </div>

      <div class="flex items-center gap-3">
        <!-- Admin nav links -->
        <template v-if="isAdmin">
          <router-link
            to="/admin"
            class="px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
            :class="$route.path === '/admin' ? 'bg-violet-100 text-violet-700' : 'text-gray-500 hover:text-gray-700'"
          >Dashboard</router-link>
          <router-link
            to="/admin/editor"
            class="px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
            :class="$route.path === '/admin/editor' ? 'bg-violet-100 text-violet-700' : 'text-gray-500 hover:text-gray-700'"
          >Editor</router-link>
        </template>

        <!-- User info + logout -->
        <div class="flex items-center gap-2 pl-3 border-l border-gray-200">
          <span class="text-xs text-gray-500">{{ userName }}</span>
          <button
            @click="logout"
            class="px-3 py-1.5 rounded-lg text-xs font-medium text-red-500 hover:bg-red-50 transition-colors"
          >Logout</button>
        </div>
      </div>
    </header>

    <main class="flex-1 min-h-0">
      <router-view />
    </main>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { isLoggedIn, isAdmin, userName, clearAuth } from './auth'

const router = useRouter()

function logout() {
  clearAuth()
  router.push('/login')
}
</script>
