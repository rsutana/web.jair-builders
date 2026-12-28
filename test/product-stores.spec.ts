import { describe, expect, it } from 'vitest'
import type { Product, UserStore } from '~/types/api'
import { ownPrices, parseAmount, productStoreForms, productStocksBody } from '~/utils/product-stores'

const STORES = [{ id: 1, name: 'Main store' }, { id: 2, name: 'Antipolo' }] as UserStore[]
const PRODUCT = {
  price: 100, min_price: 90, wholesale_price: 95, wholesale_min_qty: 10,
  stores: [
    { store_id: 1, reorder_level: 5, max_stock: 20, prices: null },
    { store_id: 2, reorder_level: 2, max_stock: 8, prices: { price: 110, min_price: 110, wholesale_price: 105, wholesale_min_qty: 5 } }
  ]
} as unknown as Product

describe('parseAmount', () => {
  it.each([['1,250.50', 1250.5], ['', null], ['abc', null]])('%s → %s', (text, expected) => {
    expect(parseAmount(text)).toBe(expected)
  })
})

describe('product stores in the form', () => {
  it('fills a row per store, blank minimum when it equals the price', () => {
    const [main, antipolo] = productStoreForms(STORES, PRODUCT)

    expect(main).toMatchObject({ store_id: 1, reorder_level: 5, has_own_price: false, price: '' })
    expect(antipolo).toMatchObject({ store_id: 2, max_stock: 8, has_own_price: true, price: '110', min_price: '' })
  })

  it('sends no prices when only a level changed', () => {
    const initial = productStoreForms(STORES, PRODUCT)
    const rows = productStoreForms(STORES, PRODUCT)
    rows[0]!.reorder_level = 7

    expect(productStocksBody(rows, initial, PRODUCT)).toEqual([
      { store_id: 1, reorder_level: 7, max_stock: 20 },
      { store_id: 2, reorder_level: 2, max_stock: 8 }
    ])
  })

  it('sends a changed price whole, and null to go back to the normal one', () => {
    const initial = productStoreForms(STORES, PRODUCT)
    const rows = productStoreForms(STORES, PRODUCT)
    Object.assign(rows[0]!, { has_own_price: true, price: '98' })
    rows[1]!.has_own_price = false

    const [main, antipolo] = productStocksBody(rows, initial, PRODUCT)

    expect(main!.prices).toEqual({ price: 98, min_price: 98, wholesale_price: 95, wholesale_min_qty: 10 })
    expect(antipolo!.prices).toBeNull()
  })

  it('drops a wholesale price that is no discount any more', () => {
    const [, antipolo] = productStoreForms(STORES, PRODUCT)

    expect(ownPrices({ ...antipolo!, price: '104' }, PRODUCT)).toEqual({ price: 104, min_price: 104, wholesale_price: null, wholesale_min_qty: null })
  })

  it('asks opening stock only for a new product', () => {
    const rows = productStoreForms(STORES)
    rows[0]!.opening_qty = 12

    expect(productStocksBody(rows, productStoreForms(STORES))).toEqual([
      { store_id: 1, reorder_level: 0, max_stock: 0, opening_qty: 12 },
      { store_id: 2, reorder_level: 0, max_stock: 0, opening_qty: null }
    ])
  })
})
