import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { get } = vi.hoisted(() => ({ get: vi.fn() }))
mockNuxtImport('useApi', () => () => ({ get }))

const page = (name: string) => ({ data: [{ name }], meta: { total: 1, is_close_match: false } })

describe('useProductSearch', () => {
  let scope: ReturnType<typeof effectScope>
  let search: ReturnType<typeof useProductSearch>
  const storeId = ref<number>()

  beforeEach(() => {
    get.mockReset()
    storeId.value = undefined
    scope = effectScope()
    search = scope.run(() => useProductSearch({ storeId }))!
  })
  afterEach(() => scope.stop())

  it('ignores an answer that arrives after something else was typed', async () => {
    const answers: ((value: unknown) => void)[] = []
    get.mockImplementation(() => new Promise(resolve => answers.push(resolve)))

    search.term.value = 'cem'
    const first = search.settle()
    search.term.value = 'nail'
    const second = search.settle()
    answers[1]!(page('Nail'))
    await second
    answers[0]!(page('Cement'))

    expect(await first).toBeNull()
    expect(search.found.value).toMatchObject({ term: 'nail', products: [{ name: 'Nail' }] })
    expect(search.isLoading.value).toBe(false)
  })

  it('asks once per question, and again for another store', async () => {
    get.mockResolvedValue(page('Cement'))
    search.term.value = 'cem'
    await Promise.all([search.settle(), search.settle()])
    storeId.value = 2
    await search.settle()

    expect(get.mock.calls.map(([, query]) => query.store_id)).toEqual([undefined, 2])
  })

  it('asks again after a failure, and forgets everything when emptied', async () => {
    get.mockRejectedValueOnce(new Error('offline')).mockResolvedValue(page('Cement'))
    search.term.value = 'cem'

    expect(await search.settle()).toBeNull()
    expect(await search.settle()).toMatchObject({ total: 1 })

    search.clear()
    await flushPromises()
    expect(search.found.value).toBeNull()
    expect(await search.settle()).toBeNull()
  })
})
