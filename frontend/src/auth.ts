import { ref, computed } from 'vue'
import { api } from './api'

export interface AuthState {
  token: string
  type: 'admin' | 'learner'
  name: string
  username?: string
  userId?: string
}

const STORAGE_KEY = 'trainingllm_auth'

function loadFromStorage(): AuthState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

export const authState = ref<AuthState | null>(loadFromStorage())

export const isLoggedIn = computed(() => !!authState.value)
export const isAdmin = computed(() => authState.value?.type === 'admin')
export const isLearner = computed(() => authState.value?.type === 'learner')
export const userName = computed(() => authState.value?.name ?? '')

export function setAuth(state: AuthState) {
  authState.value = state
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

export function clearAuth() {
  authState.value = null
  localStorage.removeItem(STORAGE_KEY)
}

export function getToken(): string | null {
  return authState.value?.token ?? null
}
