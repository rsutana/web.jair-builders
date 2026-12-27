import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
mockNuxtImport('useApi', () => () => api)

function mockLocation(result: { latitude: number, longitude: number, accuracy: number } | number) {
  vi.stubGlobal('isSecureContext', true)
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: {
      getCurrentPosition: (ok: (p: unknown) => void, fail: (e: unknown) => void) => typeof result === 'number'
        ? fail({ code: result, PERMISSION_DENIED: 1 })
        : ok({ coords: result })
    }
  })
}

describe('useTimeClock', () => {
  beforeEach(() => {
    api.get.mockReset().mockResolvedValue({ state: 'out', actions: ['time_in'] })
    api.post.mockReset().mockResolvedValue({ state: 'working', actions: ['break_start', 'time_out'] })
  })

  it('sends location and device with the tap and shows the new status', async () => {
    mockLocation({ latitude: 14.5, longitude: 121, accuracy: 12.4 })
    const { status, punch } = useTimeClock()
    await flushPromises()

    await punch('time_in')
    await punch('break_start')

    const [first, second] = api.post.mock.calls.map(([, body]) => body)
    expect(api.post.mock.calls[0]![0]).toBe('/time-clock/punches')
    expect(first).toMatchObject({ type: 'time_in', latitude: 14.5, longitude: 121, accuracy_m: 12.4 })
    expect(first.device_id).toMatch(/^[0-9a-f-]{36}$/)
    expect(second.device_id).toBe(first.device_id)
    expect(status.value?.state).toBe('working')
  })

  it.each([
    [1, /blocked/], [2, /not found/], [3, /not found/]
  ])('sends nothing without a location (error %s)', async (code, message) => {
    mockLocation(code)
    const { punch } = useTimeClock()

    await expect(punch('time_in')).rejects.toThrow(message)
    expect(api.post).not.toHaveBeenCalled()
  })

  it('explains that the page needs https', async () => {
    mockLocation({ latitude: 1, longitude: 1, accuracy: 1 })
    vi.stubGlobal('isSecureContext', false)

    await expect(currentPosition()).rejects.toThrow(/https/)
  })

  it('asks again on the next page instead of keeping the last answer', async () => {
    const page = defineComponent({ setup: () => ({ status: useTimeClock().status }), render: () => h('div') })
    const dashboard = await mountSuspended(page)
    api.get.mockResolvedValue({ state: 'on_break', actions: ['break_end', 'time_out'] })
    const timeClock = await mountSuspended(page)
    await flushPromises()

    expect(timeClock.vm.status?.state).toBe('on_break')
    dashboard.unmount()
    timeClock.unmount()
  })

  it('reloads the status when the server refuses the tap', async () => {
    mockLocation({ latitude: 14.5, longitude: 121, accuracy: 12 })
    const { punch } = useTimeClock()
    await flushPromises()
    const loads = api.get.mock.calls.length
    api.post.mockRejectedValueOnce(new Error('already timed in'))

    await expect(punch('time_in')).rejects.toThrow()
    await flushPromises()
    expect(api.get.mock.calls.length).toBeGreaterThan(loads)
  })
})
