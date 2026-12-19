import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { UiSideNav } from '#components'

const item = (value: string, label: string) => ({ value, label, icon: 'i-lucide-package', to: { path: '/login', query: { tab: value } } })
const status = { label: 'Products', items: [item('all', 'All products'), item('low', 'Low stock')] }
const category = { label: 'Category', items: [item('all', 'All categories'), item('3', 'Lumber')] }

const marked = (nav: Awaited<ReturnType<typeof mountSuspended>>) => nav.findAll('[aria-current]').map(link => link.text())

describe('UiSideNav', () => {
  it('marks the one open section of the whole panel', async () => {
    const nav = await mountSuspended(UiSideNav, { props: { label: 'Views', groups: [status], active: 'low' } })

    expect(marked(nav)).toEqual(['Low stock'])
    expect(nav.get('button').text()).toBe('Low stock')
  })

  it('marks one link per group when the groups have their own choice', async () => {
    const nav = await mountSuspended(UiSideNav, {
      props: { label: 'Filters', groups: [{ ...status, active: 'all' }, { ...category, active: '3' }] }
    })

    expect(marked(nav)).toEqual(['All products', 'Lumber'])
    expect(nav.get('button').text()).toBe('All products · Lumber')
  })
})
