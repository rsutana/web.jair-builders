import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const getCurrentPosition = vi.fn()

describe('useFreshLocation', () => {
  let page: Awaited<ReturnType<typeof open>>

  async function open(permission: PermissionState) {
    Object.defineProperty(navigator, 'permissions', { configurable: true, value: { query: async () => ({ state: permission }) } })
    const wrapper = await mountSuspended(defineComponent({ setup: () => useFreshLocation(), render: () => h('div') }))
    await flushPromises()

    return wrapper
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    vi.stubGlobal('isSecureContext', true)
    getCurrentPosition.mockReset().mockImplementation((ok: (position: unknown) => void) => ok({ coords: { latitude: getCurrentPosition.mock.calls.length } }))
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition } })
  })
  afterEach(() => {
    page.unmount()
    vi.useRealTimers()
  })

  it('has the position ready before the tap', async () => {
    page = await open('granted')
    expect(getCurrentPosition).toHaveBeenCalledTimes(1)

    expect((await page.vm.locate()).coords.latitude).toBe(1)
    expect(getCurrentPosition).toHaveBeenCalledTimes(1)
  })

  it('finds it again while the page stays open, and stops when it closes', async () => {
    page = await open('granted')
    await vi.advanceTimersByTimeAsync(45_000)
    expect(getCurrentPosition).toHaveBeenCalledTimes(2)

    page.unmount()
    await vi.advanceTimersByTimeAsync(90_000)
    expect(getCurrentPosition).toHaveBeenCalledTimes(2)
  })

  it('never uses a position older than 90 seconds', async () => {
    page = await open('granted')
    vi.setSystemTime(Date.now() + 90_000)

    expect((await page.vm.locate()).coords.latitude).toBe(2)
  })

  it('asks for nothing before the first tap when permission is not given yet', async () => {
    page = await open('prompt')
    expect(getCurrentPosition).not.toHaveBeenCalled()

    await page.vm.locate()
    expect(getCurrentPosition).toHaveBeenCalledTimes(1)
  })

  it('waits for a search already running instead of starting another', async () => {
    let answer: (position: unknown) => void = () => {}
    getCurrentPosition.mockImplementation((ok) => {
      answer = ok
    })
    page = await open('granted')
    const tapped = page.vm.locate()
    answer({ coords: { latitude: 7 } })

    expect((await tapped).coords.latitude).toBe(7)
    expect(getCurrentPosition).toHaveBeenCalledTimes(1)
  })
})
