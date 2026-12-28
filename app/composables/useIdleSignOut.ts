export const IDLE_LIMIT = 2 * 60 * 60 * 1000
const CHECK_EVERY = 60 * 1000

/**
 * Signs people with a password out after 2 hours without a tap, key or scroll in any tab. The API's session can't do
 * it alone: a page that refreshes itself keeps that session alive. Employees stay signed in on their own phone.
 */
export function useIdleSignOut() {
  const auth = useAuthStore()
  const { busy, signOut } = useSignOut()
  const { lastActive } = useIdle(IDLE_LIMIT)
  /** Shared by the tabs: the one left open behind must not sign out the one in use. */
  const lastActiveAnywhere = useLocalStorage('last-active', Date.now())

  watchThrottled(lastActive, (at) => {
    lastActiveAnywhere.value = at
  }, { throttle: CHECK_EVERY / 2 })

  watch(() => auth.user?.id, () => {
    lastActiveAnywhere.value = Date.now()
  })

  useIntervalFn(() => {
    if (!busy.value && auth.user && !auth.user.signs_in_with_pin && Date.now() - lastActiveAnywhere.value >= IDLE_LIMIT) {
      signOut('Signed out after 2 hours without activity')
    }
  }, CHECK_EVERY)
}
