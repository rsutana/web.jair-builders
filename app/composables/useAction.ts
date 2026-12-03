import type { ApiError } from '~/utils/api-error'
import { toApiError } from '~/utils/api-error'

/**
 * Busy flag + last error for one async button action, so screens never hand-roll
 * `busy = true; try … catch … finally busy = false`.
 *
 * `run()` resolves to the action's result, or `undefined` when it failed; check
 * `error.value` afterwards for extra failure handling. With `toastErrors` the
 * message is shown as an error toast instead of being kept in `error`.
 */
export function useAction(options: { toastErrors?: boolean } = {}) {
  const busy = ref(false)
  const error = ref<ApiError | null>(null)

  async function run<T>(fn: () => Promise<T>): Promise<T | undefined> {
    busy.value = true
    error.value = null
    try {
      return await fn()
    } catch (caught) {
      const apiError = toApiError(caught)

      if (options.toastErrors) {
        useToast().add({ title: apiError.message, color: 'error' })
      } else {
        error.value = apiError
      }

      return undefined
    } finally {
      busy.value = false
    }
  }

  return { busy, error, run }
}
