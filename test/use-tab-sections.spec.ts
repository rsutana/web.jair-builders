import { describe, expect, it } from 'vitest'

const groups = [
  { label: 'Levels', items: [{ value: 'onhand', label: 'On hand', icon: 'i-lucide-package' }] },
  { label: 'History', items: [{ value: 'ledger', label: 'Movements', icon: 'i-lucide-history' }] }
]

describe('useTabSections', () => {
  it('opens the first section when the URL names none or an unknown one', async () => {
    const { tab } = useTabSections(groups)

    expect(tab.value).toBe('onhand')
    await navigateTo('/login?tab=nope')
    expect(tab.value).toBe('onhand')
  })

  it('follows the tab in the URL', async () => {
    const { tab } = useTabSections(groups)

    await navigateTo('/login?tab=ledger')
    expect(tab.value).toBe('ledger')
  })

  it('links every section to its tab on the same page', async () => {
    await navigateTo('/login')
    const { sections } = useTabSections(groups)

    expect(sections.value[1]?.items[0]?.to).toEqual({ path: '/login', query: { tab: 'ledger' } })
  })
})
