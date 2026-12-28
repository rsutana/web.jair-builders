import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { get } = vi.hoisted(() => ({ get: vi.fn() }))
mockNuxtImport('useApi', () => () => ({ get }))

interface Row { id: number, name: string }
interface Full extends Row { notes: string }

describe('useRecordPanel', () => {
  let scope: ReturnType<typeof effectScope>
  let panel: ReturnType<typeof useRecordPanel<Row, Full>>
  /** Answers in the order they were asked for. */
  let answers: { resolve: (record: Full) => void, reject: (error: Error) => void }[]
  const cement = { id: 1, name: 'Cement' }
  const nail = { id: 2, name: 'Nail' }

  beforeEach(() => {
    answers = []
    get.mockReset().mockImplementation(() => new Promise((resolve, reject) => answers.push({ resolve, reject })))
    scope = effectScope()
    panel = scope.run(() => useRecordPanel<Row, Full>(id => `/things/${id}`))!
  })
  afterEach(() => scope.stop())

  it('opens at once with the row, and has the record when it arrives', async () => {
    panel.open(cement)

    expect(panel.isOpen.value).toBe(true)
    expect(panel.row.value).toEqual(cement)
    expect(panel.record.value).toBeNull()
    expect(get).toHaveBeenCalledExactlyOnceWith('/things/1')

    answers[0]!.resolve({ ...cement, notes: 'Dry place' })
    await flushPromises()
    expect(panel.record.value?.notes).toBe('Dry place')
  })

  it('never shows the answer for a row that was left', async () => {
    panel.open(cement)
    panel.open(nail)
    answers[1]!.resolve({ ...nail, notes: 'New' })
    answers[0]!.resolve({ ...cement, notes: 'Old' })
    await flushPromises()

    expect(panel.record.value).toMatchObject({ id: 2, notes: 'New' })
  })

  it('stays closed when the answer comes after closing', async () => {
    panel.open(cement)
    panel.isOpen.value = false
    answers[0]!.resolve({ ...cement, notes: 'Late' })
    await flushPromises()

    expect(panel.isOpen.value).toBe(false)
    expect(panel.record.value).toBeNull()
  })

  it('closes when the record can not be loaded', async () => {
    panel.open(cement)
    answers[0]!.reject(new Error('Offline'))
    await flushPromises()

    expect(panel.isOpen.value).toBe(false)
  })

  it('keeps what is on screen while it reloads, also when that fails', async () => {
    panel.set({ ...cement, notes: 'First' })
    panel.reload()
    expect(panel.record.value?.notes).toBe('First')
    answers[0]!.reject(new Error('Offline'))
    await flushPromises()
    expect([panel.isOpen.value, panel.record.value?.notes]).toEqual([true, 'First'])

    panel.reload()
    answers[1]!.resolve({ ...cement, notes: 'Second' })
    await flushPromises()
    expect(panel.record.value?.notes).toBe('Second')
  })

  it('opens without a row to add something, and drops what was asked before', async () => {
    panel.open(cement)
    panel.openNew()
    answers[0]!.resolve({ ...cement, notes: 'Old' })
    await flushPromises()

    expect([panel.isOpen.value, panel.row.value, panel.record.value]).toEqual([true, null, null])
  })
})
