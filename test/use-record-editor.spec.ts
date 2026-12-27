import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '~/utils/api-error'

const api = vi.hoisted(() => ({ post: vi.fn(), patch: vi.fn(), del: vi.fn() }))
mockNuxtImport('useApi', () => () => api)

interface Row { id: number, name: string, order: number | null }

function editor() {
  const reload = vi.fn(async () => {})

  return { reload, ...useRecordEditor({
    path: '/rows',
    toForm: (row: Row | null) => ({ name: row?.name ?? '', order: row?.order as number | null | undefined }),
    reload
  }) }
}

describe('useRecordEditor', () => {
  beforeEach(() => vi.resetAllMocks())

  it('adds a record, sends empty fields as null, then closes and reloads', async () => {
    api.post.mockResolvedValue({ id: 1, name: 'Tibay', order: 1 })
    const { edit, form, save, editorOpen, reload } = editor()

    edit(null)
    expect(editorOpen.value).toBe(true)
    form.name = 'Tibay'
    await save()

    expect(api.post).toHaveBeenCalledWith('/rows', { name: 'Tibay', order: null })
    expect(editorOpen.value).toBe(false)
    expect(reload).toHaveBeenCalledOnce()
  })

  it('fills the form from the record and patches it', async () => {
    api.patch.mockResolvedValue({ id: 7, name: 'Agos Pro', order: 2 })
    const { edit, form, save } = editor()

    edit({ id: 7, name: 'Agos', order: 2 })
    expect(form.name).toBe('Agos')
    form.name = 'Agos Pro'
    await save()

    expect(api.patch).toHaveBeenCalledWith('/rows/7', { name: 'Agos Pro', order: 2 })
  })

  it('stays open with the error when saving fails, and starts clean next time', async () => {
    api.post.mockRejectedValue(new ApiError('Invalid', 422, { name: ['Taken.'] }))
    const { edit, save, editorOpen, error, reload } = editor()

    edit(null)
    await save()

    expect(editorOpen.value).toBe(true)
    expect(error.value?.field('name')).toBe('Taken.')
    expect(reload).not.toHaveBeenCalled()

    edit(null)
    expect(error.value).toBeNull()
  })

  it('deletes the record, and keeps the confirmation open when that is refused', async () => {
    const { removing, remove, removeOpen, reload } = editor()

    removing.value = { id: 3, name: 'Tibay', order: null }
    api.del.mockRejectedValueOnce(new ApiError('Still used', 422))
    await remove()
    expect(removeOpen.value).toBe(true)

    api.del.mockResolvedValueOnce(undefined)
    await remove()
    expect(api.del).toHaveBeenLastCalledWith('/rows/3')
    expect(removeOpen.value).toBe(false)
    expect(reload).toHaveBeenCalledTimes(2)
  })

  it('uses the given key and leaves out what toBody drops', async () => {
    api.patch.mockResolvedValue({ code: 'bag', name: 'Sack' })
    const { edit, form, save } = useRecordEditor({
      path: '/lookups/units',
      keyOf: (row: { code: string, name: string }) => row.code,
      toForm: row => ({ name: row?.name ?? '', behavior: 'cash' }),
      toBody: ({ name, behavior }, row) => row ? { name } : { name, behavior },
      reload: async () => {}
    })

    edit({ code: 'bag', name: 'Bag' })
    form.name = 'Sack'
    await save()

    expect(api.patch).toHaveBeenCalledWith('/lookups/units/bag', { name: 'Sack' })
  })
})
