import { describe, expect, it } from 'vitest'

describe('useOpenWhile', () => {
  it('is open while the source holds a value', () => {
    const source = ref<{ id: number } | null>(null)
    const open = useOpenWhile(source)

    expect(open.value).toBe(false)
    source.value = { id: 1 }
    expect(open.value).toBe(true)
  })

  it('clears the source when closed and ignores opening', () => {
    const source = ref<string | null>('detail')
    const open = useOpenWhile(source)

    open.value = true
    expect(source.value).toBe('detail')
    open.value = false
    expect(source.value).toBeNull()
  })
})
