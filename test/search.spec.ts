import { describe, expect, it } from 'vitest'
import type { Product } from '~/types/api'

const add = (sku: string, name: string, barcode: string | null = null, brand?: string) => ({ sku, name, barcode, brand: brand ? { id: 1, name: brand } : null }) as Product

const products = [
  add('RB-010', 'Deformed Bar 10mm × 6m'),
  add('RB-012', 'Deformed Bar 12mm × 6m'),
  add('PNT-005', 'Latex Paint White 4L', null, 'Boysén'),
  add('PLY-014', 'Marine Plywood ¼ in', '4806605634727'),
  add('CEM-001', 'Portland Cement 40kg', '4800235220558', 'Republic'),
  add('PVC-012', 'PVC Pipe ½ in × 3m', '2000000000121', 'Atlanta')
]
const search = (term: string) => {
  const { items, isClose } = searchList(products, term, productText)

  return { skus: items.map(({ sku }) => sku), isClose }
}

// The same cases are in `ProductSearchTest.php` of the API.
describe('searchList', () => {
  it.each([
    ['any order', 'cement port', ['CEM-001']],
    ['inside a word', 'ment tland', ['CEM-001']],
    ['words of different fields', 'republic 40kg cem-0', ['CEM-001']],
    ['accents', 'BOYSEN', ['PNT-005']],
    ['fraction', '1/2', ['PVC-012']],
    ['times sign', '10mm x 6m', ['RB-010']],
    ['sku without dashes', 'cem001', ['CEM-001']],
    ['start of a barcode', '480023', ['CEM-001']],
    ['whole barcode', '2000000000121', ['PVC-012']]
  ])('finds what is typed: %s', (_, term, skus) => {
    expect(search(term)).toEqual({ skus, isClose: false })
  })

  it.each([
    ['missing letter', 'plywod', ['PLY-014']],
    ['wrong letter', 'sement', ['CEM-001']],
    ['swapped letters', 'pian', ['PNT-005']],
    ['brand', 'boysn paint', ['PNT-005']],
    ['unfinished word', 'deforned', ['RB-010', 'RB-012']],
    ['beside a size', 'defromed 12mm', ['RB-012']]
  ])('falls back to the closest spelling: %s', (_, term, skus) => {
    expect(search(term)).toEqual({ skus, isClose: true })
  })

  it.each(['14mm', 'RB-011', '4800235220559', '55 2205', 'pvd', 'cement hammer', '%'])('finds nothing rather than guess: %s', (term) => {
    expect(search(term)).toEqual({ skus: [], isClose: false })
  })

  it('leaves the list alone without a term', () => {
    expect(searchList(products, '  ', productText).items).toBe(products)
  })

  it('puts the best match first', () => {
    const names = ['Asphalt nailer', 'Common nail', 'Nail puller', 'Thumbnail tack']

    expect(searchList(names, 'nail', name => ({ name })).items).toEqual(['Nail puller', 'Asphalt nailer', 'Common nail', 'Thumbnail tack'])
  })
})

describe('isProductCode', () => {
  it('takes only a whole SKU or barcode', () => {
    const cement = products[4]!

    expect(['cem-001 ', '4800235220558', 'cem', '480023522', ''].map(term => isProductCode(cement, term))).toEqual([true, true, false, false, false])
    expect(isProductCode(products[0]!, '')).toBe(false)
  })
})

describe('matchParts', () => {
  const marked = (text: string, term: string, options = {}) => matchParts(text, term, options).map(({ text, isMatch }) => isMatch ? `[${text}]` : text).join('')

  it.each([
    ['TX MARTIE 15', 'tie mar', 'TX [MARTIE] 15'],
    ['Portland Cement', 'cem port', '[Port]land [Cem]ent'],
    ['PVC Pipe ½ in', '1/2', 'PVC Pipe [½] in'],
    ['Boysén', 'boysen', '[Boysén]'],
    ['CEM-001', 'cem001', '[CEM-001]'],
    ['Bar 10mm × 6m', '10mm x', 'Bar [10mm] [×] 6m'],
    ['Latex 4L', 'l', '[L]atex 4L'],
    ['Cement', '', 'Cement'],
    ['Cement', 'cemnt', 'Cement']
  ])('marks %s for "%s"', (text, term, expected) => {
    expect(marked(text, term)).toBe(expected)
  })

  it('marks the whole word of a close spelling', () => {
    expect(marked('Marine Plywood ¼ in', 'plywod', { isClose: true })).toBe('Marine [Plywood] ¼ in')
  })

  it('marks a barcode only from its beginning', () => {
    expect([marked('4800235220558', '480023', { isBarcode: true }), marked('4800235220558', '0235', { isBarcode: true })]).toEqual(['[480023]5220558', '4800235220558'])
  })
})
