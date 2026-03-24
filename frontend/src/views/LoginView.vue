<template>
  <div class="flex items-center justify-center h-full bg-gradient-to-br from-blue-50 to-indigo-100 relative">

    <!-- Admin login toggle (upper right corner) -->
    <div class="absolute top-4 right-4">
      <button
        @click="showAdminLogin = !showAdminLogin"
        class="text-xs text-gray-400 hover:text-gray-600 transition-colors"
      >{{ showAdminLogin ? 'Back to learner login' : 'Admin' }}</button>
    </div>

    <!-- Learner login (invite code) -->
    <div v-if="!showAdminLogin" class="bg-white rounded-2xl shadow-lg p-8 w-full max-w-sm">
      <div class="text-center mb-6">
        <div class="w-14 h-14 rounded-2xl bg-blue-600 flex items-center justify-center text-white font-bold text-2xl mx-auto mb-3">T</div>
        <h1 class="text-xl font-bold text-gray-900">内部培训</h1>
        <p class="text-sm text-gray-500 mt-1">请输入邀请码开始学习</p>
      </div>

      <form @submit.prevent="loginAsLearner" class="space-y-4">
        <div>
          <input
            v-model="inviteCode"
            placeholder="Invite code"
            autocomplete="off"
            :disabled="loading"
            class="w-full px-4 py-3 bg-gray-50 rounded-xl text-sm border border-gray-200 focus:outline-none focus:border-blue-400 focus:bg-white transition-colors text-center tracking-widest font-mono uppercase"
          />
        </div>
        <button
          type="submit"
          :disabled="loading || !inviteCode.trim()"
          class="w-full py-3 bg-blue-600 text-white rounded-xl text-sm font-semibold hover:bg-blue-700 disabled:opacity-40 transition-colors"
        >{{ loading ? 'Logging in...' : 'Start Learning' }}</button>
      </form>

      <p v-if="error" class="mt-3 text-xs text-red-500 text-center">{{ error }}</p>
    </div>

    <!-- Admin login (username + password) -->
    <div v-else class="bg-white rounded-2xl shadow-lg p-8 w-full max-w-sm">
      <div class="text-center mb-6">
        <div class="w-14 h-14 rounded-2xl bg-violet-600 flex items-center justify-center text-white font-bold text-2xl mx-auto mb-3">A</div>
        <h1 class="text-xl font-bold text-gray-900">Admin Login</h1>
        <p class="text-sm text-gray-500 mt-1">Course management & monitoring</p>
      </div>

      <form @submit.prevent="loginAsAdmin" class="space-y-4">
        <div>
          <input
            v-model="adminUsername"
            placeholder="Username"
            autocomplete="username"
            :disabled="loading"
            class="w-full px-4 py-3 bg-gray-50 rounded-xl text-sm border border-gray-200 focus:outline-none focus:border-violet-400 focus:bg-white transition-colors"
          />
        </div>
        <div>
          <input
            v-model="adminPassword"
            type="password"
            placeholder="Password"
            autocomplete="current-password"
            :disabled="loading"
            class="w-full px-4 py-3 bg-gray-50 rounded-xl text-sm border border-gray-200 focus:outline-none focus:border-violet-400 focus:bg-white transition-colors"
          />
        </div>
        <button
          type="submit"
          :disabled="loading || !adminUsername.trim() || !adminPassword.trim()"
          class="w-full py-3 bg-violet-600 text-white rounded-xl text-sm font-semibold hover:bg-violet-700 disabled:opacity-40 transition-colors"
        >{{ loading ? 'Logging in...' : 'Login' }}</button>
      </form>

      <p v-if="error" class="mt-3 text-xs text-red-500 text-center">{{ error }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { api } from '../api'
import { setAuth } from '../auth'

const router = useRouter()

const showAdminLogin = ref(false)
const loading = ref(false)
const error = ref('')

// Learner fields — auto-fill from URL ?code= param
const urlParams = new URLSearchParams(window.location.search)
const inviteCode = ref(urlParams.get('code') ?? '')

// Admin fields
const adminUsername = ref('')
const adminPassword = ref('')

async function loginAsLearner() {
  error.value = ''
  loading.value = true
  try {
    const result = await api.learnerLogin(inviteCode.value.trim())
    setAuth({
      token: result.token,
      type: 'learner',
      name: result.user.name,
      userId: result.user.id,
    })
    router.push('/learn')
  } catch (err: any) {
    error.value = err.response?.data?.error ?? 'Login failed'
  } finally {
    loading.value = false
  }
}

async function loginAsAdmin() {
  error.value = ''
  loading.value = true
  try {
    const result = await api.adminLogin(adminUsername.value.trim(), adminPassword.value)
    setAuth({
      token: result.token,
      type: 'admin',
      name: result.name,
      username: result.username,
    })
    router.push('/admin')
  } catch (err: any) {
    error.value = err.response?.data?.error ?? 'Login failed'
  } finally {
    loading.value = false
  }
}
</script>
