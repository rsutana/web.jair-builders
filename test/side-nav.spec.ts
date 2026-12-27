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

  it('folds and unfolds a sub-menu from its row', async () => {
    const lists = { ...item('lists', 'Lists'), children: [item('units', 'Units'), item('reasons', 'Reasons')] }
    const groups = [{ label: 'Store', items: [item('users', 'Users'), lists] }]
    const nav = await mountSuspended(UiSideNav, { props: { label: 'Settings', groups, active: 'users', activeChild: 'units' } })
    const row = () => nav.get('[aria-controls$="-lists"]')

    expect(row().attributes('aria-expanded')).toBe('false')
    expect(marked(nav)).toEqual(['Users'])
    await row().trigger('click')
    expect(row().attributes('aria-expanded')).toBe('true')
    await row().trigger('click')
    expect(row().attributes('aria-expanded')).toBe('false')

    // Opening a list opens its sub-menu, also from a link elsewhere.
    await nav.setProps({ active: 'lists' })
    expect(row().attributes('aria-expanded')).toBe('true')
    expect(marked(nav)).toEqual(['Units'])
    expect(nav.get('button').text()).toBe('Lists · Units')
  })
})
