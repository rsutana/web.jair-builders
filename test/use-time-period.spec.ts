import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const route = vi.hoisted(() => ({ path: '/time-records', query: {} as Record<string, string> }))
const navigate = vi.hoisted(() => vi.fn())
mockNuxtImport('useRoute', () => () => route)
mockNuxtImport('navigateTo', () => navigate)

describe('useTimePeriod', () => {
  beforeEach(() => navigate.mockReset())

  it.each([
    [{}, { period: 'last_7_days' }],
    [{ period: 'pay_period' }, { period: 'pay_period' }],
    [{ period: 'decade' }, { period: 'last_7_days' }],
    [{ period: 'custom', from: '2026-12-01', to: '2026-12-05' }, { period: 'custom', from: '2026-12-01', to: '2026-12-05' }],
    [{ period: 'custom', from: '2026-12-01' }, { period: 'last_7_days' }]
  ])('reads %j', (query, expected) => {
    route.query = query as Record<string, string>

    expect(useTimePeriod().query.value).toEqual(expected)
  })

  it('has a custom range only while one is picked', () => {
    route.query = { period: 'custom', from: '2026-12-01', to: '2026-12-05' }
    expect(useTimePeriod().customRange.value).toEqual({ from: '2026-12-01', to: '2026-12-05' })

    route.query = { period: 'last_month' }
    expect(useTimePeriod().customRange.value).toBeUndefined()
  })

  it('keeps the other filters and drops the old range', () => {
    route.query = { period: 'custom', from: '2026-12-01', to: '2026-12-05', employee: '3' }
    useTimePeriod().pick('last_month')

    expect(navigate).toHaveBeenCalledWith({ path: '/time-records', query: { employee: '3', period: 'last_month' } })
  })

  it('keeps picked days in the URL', () => {
    route.query = { employee: '3', period: 'last_month' }
    useTimePeriod().pickRange({ from: '2026-12-01', to: '2026-12-05' })

    expect(navigate).toHaveBeenCalledWith({ path: '/time-records', query: { employee: '3', period: 'custom', from: '2026-12-01', to: '2026-12-05' } })
  })

  it('goes back to the last 7 days when the days are cleared', () => {
    route.query = { employee: '3', period: 'custom', from: '2026-12-01', to: '2026-12-05' }
    useTimePeriod().pickRange(undefined)

    expect(navigate).toHaveBeenCalledWith({ path: '/time-records', query: { employee: '3', period: undefined } })
  })
})
