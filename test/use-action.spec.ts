import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '~/utils/api-error'

describe('useAction', () => {
  it('returns the result and toggles busy around the call', async () => {
    const { busy, error, run } = useAction()
    let busyDuring = false

    const result = await run(async () => {
      busyDuring = busy.value

      return 42
    })

    expect(result).toBe(42)
    expect(busyDuring).toBe(true)
    expect(busy.value).toBe(false)
    expect(error.value).toBeNull()
  })

  it('keeps the failure as an ApiError and resolves to undefined', async () => {
    const { busy, error, run } = useAction()

    const result = await run(() => Promise.reject({ response: { status: 422 }, statusCode: 422, data: { message: 'Invalid', errors: { name: ['Required.'] } } }))

    expect(result).toBeUndefined()
    expect(busy.value).toBe(false)
    expect(error.value).toBeInstanceOf(ApiError)
    expect(error.value?.field('name')).toBe('Required.')
  })

  it('clears the previous error on the next run', async () => {
    const { error, run } = useAction()

    await run(() => Promise.reject(new ApiError('Nope', 409)))
    expect(error.value?.message).toBe('Nope')

    await run(async () => 'ok')
    expect(error.value).toBeNull()
  })

  it('shows a failure as one toast, the latest message winning', async () => {
    const { toasts, clear } = useToast()
    clear()
    const { run } = useAction()

    await run(() => Promise.reject(new ApiError('First', 409)))
    await run(() => Promise.reject(new ApiError('Second', 409)))

    await vi.waitFor(() => expect(toasts.value.map(toast => toast.title)).toEqual(['Second']))
  })

  it('shows no toast when silent, and still keeps the error', async () => {
    const { toasts, clear } = useToast()
    clear()
    const { error, run } = useAction({ isSilent: true })

    await run(() => Promise.reject(new ApiError('Server said no', 409)))
    await nextTick()

    expect(toasts.value).toEqual([])
    expect(error.value?.message).toBe('Server said no')
  })
})
