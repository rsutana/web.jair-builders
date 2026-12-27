import type { ApiError } from '~/utils/api-error'
import { toApiError } from '~/utils/api-error'

/**
 * Busy flag + last error for one async button action, so screens never hand-roll
 * `busy = true; try … catch … finally busy = false`.
 *
 * `run()` resolves to the action's result, or `undefined` when it failed. The failure is shown as a
 * toast, so screens add no message of their own; `error` stays for marking fields and extra handling.
 * `isSilent` is for a page that can't show anything without the result and says so itself.
 */
export function useAction(options: { isSilent?: boolean } = {}) {
  const toast = useToast()
  const busy = ref(false)
  const error = ref<ApiError | null>(null)

  async function run<T>(fn: () => Promise<T>): Promise<T | undefined> {
    busy.value = true
    error.value = null
    try {
      return await fn()
    } catch (caught) {
      const apiError = toApiError(caught)
      error.value = apiError

      if (!options.isSilent) {
        // One id: a second failure replaces the first. Longer than a result, as it needs reading.
        toast.add({ id: 'action-error', title: apiError.message, color: 'error', icon: 'i-lucide-circle-alert', duration: 8000 })
      }

      return undefined
    } finally {
      busy.value = false
    }
  }

  return { busy, error, run }
}
