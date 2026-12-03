import { defineStore } from 'pinia'
import type { Permission, User } from '~/types/api'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null)
  const loaded = ref(false)

  const isOwner = computed(() => user.value?.role === 'owner')
  const isSignedIn = computed(() => user.value !== null)

  function can(permission: Permission): boolean {
    return user.value?.permissions?.includes(permission) ?? false
  }

  /** Clerks start on the POS, Owners on the dashboard. */
  function landingRoute(): string {
    return isOwner.value ? '/dashboard' : '/pos'
  }

  async function fetchMe(): Promise<User | null> {
    try {
      user.value = await useApi().get<User>('/me')
    } catch {
      user.value = null
    } finally {
      loaded.value = true
    }

    return user.value
  }

  async function login(login: string, password: string, remember: boolean): Promise<User> {
    const api = useApi()
    await api.ensureCsrf(true)
    user.value = await api.post<User>('/login', { login, password, remember })
    loaded.value = true

    return user.value
  }

  async function logout(): Promise<void> {
    try {
      await useApi().post('/logout')
    } finally {
      clear()
    }
  }

  function clear(): void {
    user.value = null
    loaded.value = true
  }

  function setUser(next: User): void {
    user.value = next
  }

  return { user, loaded, isOwner, isSignedIn, can, landingRoute, fetchMe, login, logout, clear, setUser }
})
