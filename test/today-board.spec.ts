import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TimeTodayBoard } from '#components'

const api = vi.hoisted(() => ({ get: vi.fn() }))
mockNuxtImport('useApi', () => () => api)

const person = (id: number, name: string, state: string, times = {}) => ({
  id, name, state, initials: 'XX', is_active: true, mobile: '09178001122', since: null, first_in: null, last_out: null, hours: 0, ...times
})
const at = (time: string) => `2026-12-27T${time}:00+08:00`

describe('TimeTodayBoard', () => {
  beforeEach(() => {
    clearNuxtData()
    api.get.mockReset().mockResolvedValue({
      server_time: at('13:00'),
      people: [
        person(1, 'Ben Aquino', 'working', { first_in: at('08:00'), since: at('08:00') }),
        person(2, 'Rey Mendoza', 'done', { first_in: at('08:00'), last_out: at('12:30'), hours: 4.5 }),
        person(3, 'Fay Cruz', 'done', { first_in: at('00:30') })
      ]
    })
  })
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('counts and names the people of each state', async () => {
    const board = await mountSuspended(TimeTodayBoard)
    await flushPromises()

    expect(board.findAll('.grid > div').map(tile => tile.findAll('span').slice(-2).map(line => line.text()))).toEqual([
      ['1', 'Ben Aquino'], ['0', 'Nobody'], ['2', 'Rey Mendoza, Fay Cruz'], ['0', 'Nobody']
    ])
    // Nothing to open where nobody is.
    expect(board.findAll('button').map(button => button.text())).toEqual(['Clocked in', 'Clocked out'])
  })

  it('opens the people of a tile and asks for the records of one', async () => {
    const board = await mountSuspended(TimeTodayBoard)
    await flushPromises()
    await board.findAll('button')[1]!.trigger('click')
    await flushPromises()

    const dialog = document.querySelector('[role=dialog]')!
    expect(dialog.textContent).toContain('08:00 AM – 12:30 PM · 4.50 hrs')
    expect(dialog.textContent).toContain('12:30 AM – no time out')

    dialog.querySelector<HTMLButtonElement>('[aria-label="Records of Fay Cruz"]')!.click()
    expect(board.emitted('select')).toEqual([[3]])
  })
})
