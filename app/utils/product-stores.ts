import type { PriceSet, Product, UserStore } from '~/types/api'

/** One store in the product form. Texts are what is typed. */
export interface ProductStoreForm {
  store_id: number
  name: string
  reorder_level?: number
  max_stock?: number
  opening_qty?: number
  has_own_price: boolean
  price: string
  min_price: string
}

/** "1,250.50" → 1250.5; blank or not a number → null. */
export function parseAmount(value: string): number | null {
  const number = Number.parseFloat(value.replaceAll(',', ''))

  return Number.isNaN(number) ? null : number
}

/** A form row per store; `product` fills in what it has there now. */
export function productStoreForms(stores: UserStore[], product?: Product): ProductStoreForm[] {
  return stores.map(({ id, name }) => {
    const row = product?.stores?.find(({ store_id }) => store_id === id)
    const prices = row?.prices

    return {
      store_id: id,
      name,
      reorder_level: row?.reorder_level,
      max_stock: row?.max_stock,
      opening_qty: undefined,
      has_own_price: !!prices,
      price: prices ? String(prices.price) : '',
      // Blank means "same as the selling price", like the normal minimum.
      min_price: prices && prices.min_price !== prices.price ? String(prices.min_price) : ''
    }
  })
}

/** The store's own prices from the form. The form has no wholesale fields, so the store's (or the normal) wholesale stays while it is still a discount. */
export function ownPrices(row: ProductStoreForm, product?: Product): Partial<PriceSet> | null {
  if (!row.has_own_price) return null
  const price = parseAmount(row.price)
  const wholesale = product?.stores?.find(({ store_id }) => store_id === row.store_id)?.prices ?? product
  const keepsWholesale = !!wholesale?.wholesale_price && !!wholesale.wholesale_min_qty && price !== null && wholesale.wholesale_price < price

  return {
    price: price ?? undefined,
    min_price: parseAmount(row.min_price) ?? price ?? undefined,
    wholesale_price: keepsWholesale ? wholesale.wholesale_price : null,
    wholesale_min_qty: keepsWholesale ? wholesale.wholesale_min_qty : null
  }
}

/** `stocks` of the product request. Prices go along only when they changed, so saving something else logs no price change. */
export function productStocksBody(rows: ProductStoreForm[], initial: ProductStoreForm[], product?: Product) {
  return rows.map((row, index) => {
    const was = initial[index]
    const isRepriced = !was || row.has_own_price !== was.has_own_price || (row.has_own_price && (row.price !== was.price || row.min_price !== was.min_price))

    return {
      store_id: row.store_id,
      reorder_level: row.reorder_level ?? 0,
      max_stock: row.max_stock ?? 0,
      ...(product ? {} : { opening_qty: row.opening_qty ?? null }),
      ...(isRepriced ? { prices: ownPrices(row, product) } : {})
    }
  })
}
