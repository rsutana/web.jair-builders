import type { FetchOptions } from 'ofetch'
import { toApiError } from '~/utils/api-error'

let csrfPromise: Promise<unknown> | null = null

function readCookie(name: string): string | null {
  const match = document.cookie.split('; ').find(row => row.startsWith(name + '='))

  return match ? decodeURIComponent(match.slice(name.length + 1)) : null
}

/**
 * The only way screens talk to the Laravel API. Sends the Sanctum session cookie and
 * XSRF header, turns every failure into an ApiError, sends a 401 back to sign-in
 * and a temporary password or PIN to the page where it is replaced.
 * The store picked in the sidebar goes along as `store_id`; one in the query or body wins.
 */
export function useApi() {
  const config = useRuntimeConfig()
  const base = config.public.apiBase as string
  const { storeId } = useStores()
  const inStore = <Q extends object>(query?: Q) => ({ ...(storeId.value ? { store_id: storeId.value } : {}), ...query })

  async function ensureCsrf(force = false): Promise<void> {
    if (!force && readCookie('XSRF-TOKEN')) {
      return
    }
    csrfPromise ??= $fetch('/sanctum/csrf-cookie', { baseURL: base, credentials: 'include' }).finally(() => {
      csrfPromise = null
    })
    await csrfPromise
  }

  const client = $fetch.create({
    baseURL: `${base}/api/v1`,
    credentials: 'include',
    headers: { Accept: 'application/json' },
    async onRequest({ options }) {
      options.query = inStore(options.query)
      const method = (options.method ?? 'GET').toUpperCase()

      if (method !== 'GET' && method !== 'HEAD') {
        await ensureCsrf()
      }
      const token = readCookie('XSRF-TOKEN')

      if (token) {
        options.headers.set('X-XSRF-TOKEN', token)
      }
    },
    onResponseError({ request, response }) {
      const url = typeof request === 'string' ? request : request.url

      if (response.status === 401 && !url.endsWith('/me') && !url.endsWith('/login') && !url.endsWith('/login/pin')) {
        useAuthStore().clear()
        navigateTo({ path: '/login', query: { redirect: useRoute().fullPath } })
      }

      if (response.status === 403 && response._data?.must_change_password) {
        const auth = useAuthStore()
        auth.requireNewSecret()
        navigateTo(auth.newSecretRoute)
      }
    }
  })

  async function request<T>(url: string, options: FetchOptions<'json'> = {}): Promise<T> {
    try {
      return await client<T>(url, options as never)
    } catch (error) {
      const apiError = toApiError(error)

      if (apiError.status === 419) {
        await ensureCsrf(true)

        return await client<T>(url, options as never)
      }
      throw apiError
    }
  }

  return {
    ensureCsrf,
    get: <T>(url: string, query?: Record<string, unknown>) => request<T>(url, { method: 'GET', query }),
    post: <T>(url: string, body?: unknown, headers?: Record<string, string>) => request<T>(url, { method: 'POST', body: body as never, headers }),
    put: <T>(url: string, body?: unknown) => request<T>(url, { method: 'PUT', body: body as never }),
    patch: <T>(url: string, body?: unknown) => request<T>(url, { method: 'PATCH', body: body as never }),
    del: <T>(url: string) => request<T>(url, { method: 'DELETE' }),
    /** Absolute URL for downloads (CSV) opened in a new tab with the session cookie. */
    url: (path: string, query?: Record<string, string>) => {
      const search = new URLSearchParams(Object.entries(inStore(query)).map(([key, value]) => [key, String(value)])).toString()

      return `${base}/api/v1${path}${search ? `?${search}` : ''}`
    }
  }
}
