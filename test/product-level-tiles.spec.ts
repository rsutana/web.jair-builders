import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it, vi } from 'vitest'
import { ProductsLevelTiles } from '#components'

describe('ProductsLevelTiles', () => {
  const counts = { all: 1200, low: 2, out: 0, nocost: 3, damaged: 4 }
  const pressed = (tiles: Awaited<ReturnType<typeof mountSuspended>>) => tiles.findAll('button').filter(button => button.attributes('aria-pressed') === 'true').map(button => button.text())

  it('shows the count of each stock level', async () => {
    const tiles = await mountSuspended(ProductsLevelTiles, { route: '/login', props: { counts } })

    expect(tiles.findAll('button').map(button => button.text())).toEqual(['All products', 'Low stock', 'Out of stock', 'No cost yet'])
    expect(tiles.findAll('.font-display').map(value => value.text())).toEqual(['1,200', '2', '0', '3'])
    expect(pressed(tiles)).toEqual(['All products'])
  })

  it('filters by the pressed tile, keeps the other filters, and shows all when pressed again', async () => {
    const tiles = await mountSuspended(ProductsLevelTiles, { route: '/login?category=3', props: { counts } })
    const low = tiles.findAll('button')[1]!

    await low.trigger('click')
    await vi.waitFor(() => expect(useRouter().currentRoute.value.query).toEqual({ category: '3', filter: 'low' }))
    expect(pressed(tiles)).toEqual(['Low stock'])

    await low.trigger('click')
    await vi.waitFor(() => expect(useRouter().currentRoute.value.query).toEqual({ category: '3' }))
    expect(pressed(tiles)).toEqual(['All products'])
  })
})
