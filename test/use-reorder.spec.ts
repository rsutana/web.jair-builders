import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '~/utils/api-error'

async function setup(save: (keys: string[]) => Promise<unknown>) {
  const rows = ref(['a', 'b', 'c'])
  const reload = vi.fn()
  let api!: ReturnType<typeof useReorder<string>>
  const wrapper = await mountSuspended(defineComponent({
    setup() {
      const container = ref<HTMLElement | null>(null)
      api = useReorder<string>({ container, rows: () => rows.value, keyOf: row => row, save, reload })

      return () => h('ol', { ref: container }, api.items.value.map((row, index) => h('li', { key: row }, [
        h('button', { 'id': row, 'data-drag-handle': '', 'onKeydown': (event: KeyboardEvent) => api.onHandleKey(event, index) })
      ])))
    }
  }), { attachTo: document.body })

  return { ...api, rows, reload, wrapper }
}

describe('useReorder', () => {
  it('shows the new order at once, saves the whole list and reloads', async () => {
    const save = vi.fn(async () => {})
    const { items, move, reload } = await setup(save)

    const moving = move(0, 2)
    expect(items.value).toEqual(['b', 'c', 'a'])
    await moving

    expect(save).toHaveBeenCalledExactlyOnceWith(['b', 'c', 'a'])
    expect(reload).toHaveBeenCalledOnce()
  })

  it('goes back to the old order when saving fails', async () => {
    const { items, move } = await setup(() => Promise.reject(new ApiError('Changed', 422)))

    await move(2, 0)

    expect(items.value).toEqual(['a', 'b', 'c'])
  })

  it('saves a move made during a save afterwards, and ignores the outdated list that arrives meanwhile', async () => {
    let finish = () => {}
    const save = vi.fn((_: string[]) => new Promise<void>((resolve) => {
      finish = resolve
    }))
    const { items, move, rows } = await setup(save)

    const first = move(0, 1)
    await move(2, 0)
    rows.value = ['b', 'a', 'c']
    await nextTick()
    expect(items.value).toEqual(['c', 'b', 'a'])
    expect(save).toHaveBeenCalledOnce()

    finish()
    await vi.waitFor(() => expect(save).toHaveBeenCalledTimes(2))
    finish()
    await first
    expect(save).toHaveBeenLastCalledWith(['c', 'b', 'a'])
  })

  it('moves with the arrow keys, keeps the focus and stops at the ends', async () => {
    const save = vi.fn(async () => {})
    const { items, wrapper } = await setup(save)

    await wrapper.find('#a').trigger('keydown', { key: 'ArrowUp' })
    expect(save).not.toHaveBeenCalled()

    ;(wrapper.find('#a').element as HTMLElement).focus()
    await wrapper.find('#a').trigger('keydown', { key: 'ArrowDown' })
    await vi.waitFor(() => expect(save).toHaveBeenCalledWith(['b', 'a', 'c']))
    expect(items.value).toEqual(['b', 'a', 'c'])
    expect(document.activeElement?.id).toBe('a')
  })

  it('takes over a reloaded list', async () => {
    const { items, rows } = await setup(async () => {})

    rows.value = ['a', 'b', 'c', 'd']
    await nextTick()

    expect(items.value).toEqual(['a', 'b', 'c', 'd'])
  })
})
