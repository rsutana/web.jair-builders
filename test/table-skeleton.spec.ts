import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { UiStatTile, UiTableSkeleton, USkeleton } from '#components'

describe('UiTableSkeleton', () => {
  const columns = [
    { accessorKey: 'name', header: 'Product', meta: mainColumn },
    { accessorKey: 'cost', header: () => h('span', 'Cost'), meta: hideBelow.md },
    openColumn()
  ]

  it('has a cell for every column and hides the same ones as the table', async () => {
    const skeleton = await mountSuspended({ render: () => h('table', h('tbody', h(UiTableSkeleton, { columns, rows: 3 }))) })
    const rows = skeleton.findAll('tr')

    expect(rows).toHaveLength(3)
    expect(rows[1]!.findAll('td')).toHaveLength(3)
    expect(rows[1]!.findAll('td').map(cell => cell.classes('max-md:hidden'))).toEqual([false, true, false])
  })

  it('says once that it is loading', async () => {
    const skeleton = await mountSuspended({ render: () => h('table', h('tbody', h(UiTableSkeleton, { columns }))) })

    expect(skeleton.findAll('.sr-only').map(text => text.text())).toEqual(['Loading'])
  })
})

describe('UiStatTile', () => {
  it('keeps its label but shows no value while loading', async () => {
    const props = { label: 'Overdue', value: '₱0.00', sub: 'Past the due date' }
    const loading = await mountSuspended(UiStatTile, { props: { ...props, loading: true } })
    const done = await mountSuspended(UiStatTile, { props })

    expect(loading.text()).toContain('Overdue')
    expect(loading.text()).not.toMatch(/₱|Past/)
    expect(loading.findComponent(USkeleton).exists()).toBe(true)
    expect(done.text()).toContain('₱0.00')
    expect(done.findComponent(USkeleton).exists()).toBe(false)
  })
})
