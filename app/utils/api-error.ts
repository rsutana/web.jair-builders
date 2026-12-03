import type { FetchError } from 'ofetch'
import type { RequiredAuthorization } from '~/types/api'

/**
 * One shape for every failed API call so screens never parse raw responses.
 */
export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly errors: Record<string, string[]> = {},
    public readonly data: Record<string, unknown> = {}
  ) {
    super(message)
    this.name = 'ApiError'
  }

  get isValidation(): boolean {
    return this.status === 422
  }

  get isLocked(): boolean {
    return this.status === 423
  }

  get retryAfter(): number | null {
    return typeof this.data.retry_after === 'number' ? this.data.retry_after : null
  }

  get requiredAuthorizations(): RequiredAuthorization[] {
    return (this.data.required_authorizations as RequiredAuthorization[] | undefined) ?? []
  }

  /** First message for a field, for `UFormField :error`. */
  field(name: string): string | undefined {
    return this.errors[name]?.[0]
  }
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error
  }

  const fetchError = error as FetchError<Record<string, unknown>> | undefined
  const status = fetchError?.response?.status ?? fetchError?.statusCode ?? 0
  const data = (fetchError?.data ?? {}) as Record<string, unknown>

  if (status === 0) {
    return new ApiError('Can’t reach the server. Check the connection and try again.', 0)
  }

  const message = typeof data.message === 'string' && data.message
    ? data.message
    : status >= 500 ? 'Something went wrong on the server. Try again; if it keeps happening, tell the Owner.' : 'The request failed.'

  return new ApiError(message, status, (data.errors as Record<string, string[]>) ?? {}, data)
}
