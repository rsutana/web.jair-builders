import type { CounterProduct, ProductOption } from '~/types/api'

/**
 * Search for lists the browser already has (POS tiles, pickers). `ProductSearch` of the API follows the same
 * rules: every typed word must be there, in any order; when nothing matches as typed the closest spellings
 * count instead; words with a digit are never guessed, or 10mm would find 12mm. Change both.
 */
export interface SearchText {
  name: string
  brand?: string | null
  sku?: string
  barcode?: string | null
}

export interface TextPart { text: string, isMatch: boolean }

const SYMBOLS: Record<string, string> = { '½': '1/2', '¼': '1/4', '¾': '3/4', '⅓': '1/3', '⅔': '2/3', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8', '×': 'x', '²': '2', '³': '3' }
const MIN_BARCODE_START = 6
const MIN_PLAIN_SKU = 4

function cleanCharacter(character: string): string {
  return SYMBOLS[character] ?? character.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
}

function clean(text: string): string {
  return [...text].map(cleanCharacter).join('').replace(/\s+/g, ' ').trim()
}

function plain(text: string): string {
  return text.replace(/[^a-z0-9]/g, '')
}

function typedWords(term: string): string[] {
  return [...new Set(clean(term).split(' ').filter(Boolean))]
}

/** Without its dashes, for words that look like a SKU: "1/2" is not 12. */
function plainSku(word: string): string | null {
  return /^[a-z0-9-]+$/.test(word) && plain(word).length >= MIN_PLAIN_SKU ? plain(word) : null
}

function matchesBarcode(barcode: string, word: string): boolean {
  return barcode === word || (/^\d+$/.test(word) && word.length >= MIN_BARCODE_START && barcode.startsWith(word))
}

function allowedWrongLetters(word: string): number {
  if (!/^[a-z]{4,}$/.test(word)) return 0

  return word.length < 6 ? 1 : 2
}

/** Wrong, missing, extra or swapped letters between what was typed and the start of a word: it may still be unfinished. */
function distance(typed: string, word: string): number {
  let beforePrevious: number[] = []
  let previous = Array.from({ length: word.length + 1 }, (_, index) => index)

  for (let i = 1; i <= typed.length; i++) {
    const current = [i]
    for (let j = 1; j <= word.length; j++) {
      const isSwapped = i > 1 && j > 1 && typed[i - 1] === word[j - 2] && typed[i - 2] === word[j - 1]
      current[j] = Math.min(
        previous[j]! + 1,
        current[j - 1]! + 1,
        previous[j - 1]! + (typed[i - 1] === word[j - 1] ? 0 : 1),
        isSwapped ? beforePrevious[j - 2]! + 1 : Infinity
      )
    }
    beforePrevious = previous
    previous = current
  }

  return Math.min(...previous)
}

function isCloseTo(typed: string, word: string): number | null {
  const allowed = allowedWrongLetters(typed)
  const wrong = allowed && !/\d/.test(word) ? distance(typed, word) : Infinity

  return wrong <= allowed ? wrong : null
}

function toRow(text: SearchText) {
  const sku = clean(text.sku ?? '')

  return { name: clean(text.name), brand: clean(text.brand ?? ''), sku, plainSku: plain(sku), barcode: clean(text.barcode ?? '') }
}

type Row = ReturnType<typeof toRow>

function has(row: Row, word: string): boolean {
  const code = plainSku(word)

  return row.name.includes(word) || row.sku.includes(word) || row.brand.includes(word)
    || (!!row.barcode && matchesBarcode(row.barcode, word)) || (!!code && row.plainSku.includes(code))
}

/** 0 is the SKU or barcode itself, 1 a name that starts like this, 2 words that do, 3 letters somewhere inside. */
function rank(row: Row, words: string[]): number {
  const term = words.join(' ')
  const text = ` ${row.name} ${row.sku} ${row.brand}`

  if (term === row.sku || term === row.barcode || (/^[a-z0-9 -]+$/.test(term) && plain(term) === row.plainSku)) return 0
  if (row.name.startsWith(term)) return 1

  return words.every(word => startsAWord(text, word)) ? 2 : 3
}

function startsAWord(text: string, word: string): boolean {
  for (let at = text.indexOf(word); at !== -1; at = text.indexOf(word, at + 1)) {
    if (at === 0 || !/[a-z0-9]/.test(text[at - 1]!)) return true
  }

  return false
}

function wrongLetters(row: Row, words: string[]): number | null {
  const known = `${row.name} ${row.brand}`.split(/[^a-z0-9]+/).filter(Boolean)
  let total = 0

  for (const word of words) {
    if (has(row, word)) continue
    const best = Math.min(...known.map(other => isCloseTo(word, other) ?? Infinity))
    if (best === Infinity) return null
    total += best
  }

  return total
}

/** What matches the term, best first and otherwise in the order given; everything without a term. `isClose`: only spelled like it. */
export function searchList<T>(items: T[], term: string, textOf: (item: T) => SearchText): { items: T[], isClose: boolean } {
  const words = typedWords(term)
  if (!words.length) return { items, isClose: false }

  const rows = items.map(item => ({ item, row: toRow(textOf(item)) }))
  const scored = (score: (row: Row) => number | null) => rows
    .map(({ item, row }) => ({ item, score: score(row) }))
    .filter((entry): entry is { item: T, score: number } => entry.score !== null)
    .sort((a, b) => a.score - b.score)
    .map(({ item }) => item)

  const matches = scored(row => words.every(word => has(row, word)) ? rank(row, words) : null)
  if (matches.length) return { items: matches, isClose: false }

  const close = scored(row => wrongLetters(row, words))

  return { items: close, isClose: close.length > 0 }
}

export function productText(product: Pick<CounterProduct, 'name' | 'brand' | 'sku' | 'barcode'>): SearchText {
  return { name: product.name, brand: product.brand?.name, sku: product.sku, barcode: product.barcode }
}

/** Typed or scanned exactly: safe to add without asking. */
export function isProductCode(product: Pick<ProductOption, 'sku' | 'barcode'>, term: string): boolean {
  const code = clean(term)

  return !!code && (clean(product.sku) === code || clean(product.barcode ?? '') === code)
}

/**
 * The text cut where the typed words are in it, for highlighting. A close spelling marks its whole word.
 * A barcode is only marked when it is what the search looked at: its beginning or all of it.
 */
export function matchParts(text: string, term: string, options: { isClose?: boolean, isBarcode?: boolean } = {}): TextPart[] {
  const characters = [...text]
  let cleaned = ''
  /** Which character of the text each cleaned one comes from. */
  const origins: number[] = []
  characters.forEach((character, index) => {
    const now = cleanCharacter(character)
    cleaned += now
    origins.push(...Array.from({ length: now.length }, () => index))
  })

  const isMarked = characters.map(() => false)
  const mark = (from: number, to: number) => isMarked.fill(true, origins[from]!, origins[to - 1]! + 1)

  for (const word of typedWords(term)) {
    if (options.isBarcode) {
      if (matchesBarcode(cleaned, word)) mark(0, word.length)
      continue
    }

    // One letter or digit says little inside a word.
    const starts = [...occurrences(cleaned, word)].filter(at => word.length > 1 || at === 0 || cleaned[at - 1] === ' ')
    starts.forEach(at => mark(at, at + word.length))
    if (starts.length) continue

    markWithoutDashes(cleaned, plainSku(word), mark)
    if (options.isClose) markClosest(cleaned, word, mark)
  }

  return characters.reduce<TextPart[]>((parts, character, index) => {
    const last = parts.at(-1)
    if (last?.isMatch === isMarked[index]) {
      last!.text += character
    } else {
      parts.push({ text: character, isMatch: isMarked[index]! })
    }

    return parts
  }, [])
}

function* occurrences(text: string, word: string): Generator<number> {
  for (let at = text.indexOf(word); at !== -1; at = text.indexOf(word, at + word.length)) yield at
}

/** "cem001" in "CEM-001". */
function markWithoutDashes(cleaned: string, code: string | null, mark: (from: number, to: number) => void) {
  if (!code) return
  const kept = [...cleaned.matchAll(/[^-]/g)].map(({ index }) => index)
  const at = cleaned.replaceAll('-', '').indexOf(code)
  if (at !== -1) mark(kept[at]!, kept[at + code.length - 1]! + 1)
}

function markClosest(cleaned: string, word: string, mark: (from: number, to: number) => void) {
  const close = [...cleaned.matchAll(/[a-z0-9]+/g)]
    .map(({ 0: found, index }) => ({ from: index, to: index + found.length, wrong: isCloseTo(word, found) }))
    .filter(({ wrong }) => wrong !== null)
  const best = Math.min(...close.map(({ wrong }) => wrong!))
  close.filter(({ wrong }) => wrong === best).forEach(({ from, to }) => mark(from, to))
}
