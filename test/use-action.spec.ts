import { describe, expect, it } from 'vitest'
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

  it('shows the failure as a toast instead of keeping it with toastErrors', async () => {
    const { error, run } = useAction({ toastErrors: true })

    const result = await run(() => Promise.reject(new ApiError('Server said no', 409)))

    expect(result).toBeUndefined()
    expect(error.value).toBeNull()
  })
})
