import { defineStore } from 'pinia'
import type { Permission, User } from '~/types/api'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null)
  const loaded = ref(false)

  /** Can approve overrides with their own PIN (their own overrides are self-approved). */
  const canApprove = computed(() => can('authorize-overrides'))
  const isSignedIn = computed(() => user.value !== null)

  function can(permission: Permission): boolean {
    return user.value?.permissions?.includes(permission) ?? false
  }

  /** People who see reports start on the dashboard, employees on their own page, everyone else on the POS. */
  function landingRoute(): string {
    if (can('view-reports')) return '/dashboard'

    return can('use-time-clock') && !can('use-pos') ? '/my' : '/pos'
  }

  /** Where the user replaces a temporary password or PIN. */
  const newSecretRoute = computed(() => user.value?.signs_in_with_pin ? '/account/pin' : '/account/password')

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

  /** Never remembered: only phones stay signed in, see `loginWithPin`. */
  async function login(login: string, password: string): Promise<User> {
    return signIn('/login', { login, password })
  }

  async function loginWithPin(mobile: string, pin: string, remember: boolean): Promise<User> {
    return signIn('/login/pin', { mobile, pin, remember })
  }

  async function signIn(path: string, body: Record<string, unknown>): Promise<User> {
    const api = useApi()
    await api.ensureCsrf(true)
    user.value = await api.post<User>(path, body)
    loaded.value = true
    // Roles and permissions are in there only for people who manage users: the last person's list is not this one's.
    useLookups().lookups.value = null

    return user.value
  }

  async function logout(): Promise<void> {
    try {
      await useApi().post('/logout')
    } catch (error) {
      // 401: the session had already ended.
      if (toApiError(error).status !== 401) {
        throw error
      }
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

  function requireNewSecret(): void {
    if (user.value) {
      user.value = { ...user.value, must_change_password: true }
    }
  }

  return { user, loaded, canApprove, isSignedIn, can, landingRoute, newSecretRoute, fetchMe, login, loginWithPin, logout, clear, setUser, requireNewSecret }
})
