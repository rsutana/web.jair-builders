import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { UiSearchSelect, USelectMenu } from '#components'

const grouped = [
  [{ type: 'label' as const, label: 'Paint', value: -1 }, { label: 'Boysen', value: 1 }, { label: 'Davies', value: 2 }],
  [{ type: 'label' as const, label: 'Other brands', value: -2 }, { label: 'DEWALT', value: 3 }]
]

describe('UiSearchSelect', () => {
  async function shown(items: typeof grouped | { label: string, value: number }[], searchTerm: string) {
    const select = await mountSuspended(UiSearchSelect, { props: { items, searchTerm } })

    return (select.findComponent(USelectMenu).props('items') as { label: string }[][]).map(group => group.map(({ label }) => label))
  }

  it('shows everything until something is typed', async () => {
    expect(await shown(grouped, '')).toEqual([['Paint', 'Boysen', 'Davies'], ['Other brands', 'DEWALT']])
    expect(await shown([{ label: 'Boysen', value: 1 }], '')).toEqual([['Boysen']])
  })

  it('finds misspelled options and drops the headings of groups without any', async () => {
    expect(await shown(grouped, 'boysn')).toEqual([['Paint', 'Boysen']])
    expect(await shown(grouped, 'paint')).toEqual([])
  })

  it('passes the choice on', async () => {
    const select = await mountSuspended(UiSearchSelect, { props: { items: grouped, modelValue: 1 } })
    select.findComponent(USelectMenu).vm.$emit('update:modelValue', 3)

    expect(select.emitted('update:modelValue')).toEqual([[3]])
  })
})
