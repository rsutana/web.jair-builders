import { beforeAll, describe, expect, it } from 'vitest'

const groups = [
  { label: 'Levels', items: [{ value: 'onhand', label: 'On hand', icon: 'i-lucide-package' }] },
  { label: 'History', items: [{ value: 'ledger', label: 'Movements', icon: 'i-lucide-history' }] }
]

describe('useTabSections', () => {
  beforeAll(() => {
    useRouter().addRoute({ path: '/sections/:section?', component: { render: () => null }, meta: { public: true } })
  })

  it.each(['/sections', '/sections/nope'])('opens the first section on %s', async (path) => {
    await navigateTo(path)

    expect(useRoute().path).toBe(path)
    expect(useTabSections('/sections', groups).tab.value).toBe('onhand')
  })

  it('follows the section in the URL', async () => {
    await navigateTo('/sections')
    const { tab } = useTabSections('/sections', groups)

    await navigateTo('/sections/ledger')
    expect(tab.value).toBe('ledger')
    await navigateTo('/sections/onhand')
    expect(tab.value).toBe('onhand')
  })

  it('links every section to its own path', () => {
    const { sections } = useTabSections('/sections', groups)

    expect(sections.value.flatMap(group => group.items.map(item => item.to))).toEqual(['/sections/onhand', '/sections/ledger'])
  })
})
