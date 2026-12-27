import type { Permission } from '~/types/api'

declare module '#app' {
  interface PageMeta {
    /** Reachable without signing in (sign-in, password reset). */
    public?: boolean
    /** Signed-in users are sent to their landing page instead. */
    guestOnly?: boolean
    /** Needs this permission; others are sent to their landing page. */
    permission?: Permission
  }
}

export default defineNuxtRouteMiddleware(async (to) => {
  const auth = useAuthStore()

  if (!auth.loaded) {
    await auth.fetchMe()
  }

  if (!auth.isSignedIn) {
    return to.meta.public ? undefined : navigateTo({ path: '/login', query: to.fullPath !== '/' ? { redirect: to.fullPath } : {} })
  }

  await useLookups().load().catch(() => null)

  if (to.meta.guestOnly || to.path === '/') {
    return navigateTo(auth.landingRoute())
  }

  if (auth.user?.must_change_password && to.path !== auth.newSecretRoute) {
    return navigateTo(auth.newSecretRoute)
  }

  if (to.meta.permission && !auth.can(to.meta.permission)) {
    return navigateTo(auth.landingRoute())
  }
})
