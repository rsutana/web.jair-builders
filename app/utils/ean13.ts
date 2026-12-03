/** EAN-13 helpers: check digit, validation and the 95-module bar pattern for `<UiBarcode>`. */

const L_CODES = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011']
const R_CODES = L_CODES.map(code => [...code].map(bit => (bit === '1' ? '0' : '1')).join(''))
const G_CODES = R_CODES.map(code => [...code].reverse().join(''))
/** Left-half parity (L or G per digit) chosen by the first digit. */
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL']

export function ean13CheckDigit(twelveDigits: string): string {
  const sum = [...twelveDigits].reduce((total, digit, index) => total + Number(digit) * (index % 2 === 0 ? 1 : 3), 0)

  return String((10 - sum % 10) % 10)
}

export function isEan13(code: string | null | undefined): code is string {
  return !!code && /^\d{13}$/.test(code) && ean13CheckDigit(code.slice(0, 12)) === code[12]
}

/** The code as a printable EAN-13 (a 12-digit UPC-A gets a leading 0), or null when it isn't one. */
export function toEan13(code: string | null | undefined): string | null {
  const trimmed = code?.trim() ?? ''
  const candidate = /^\d{12}$/.test(trimmed) ? `0${trimmed}` : trimmed

  return isEan13(candidate) ? candidate : null
}

/** 95 characters of `1` (bar) / `0` (space): guard, 6 left digits, centre guard, 6 right digits, guard. */
export function ean13Modules(code: string): string {
  if (!isEan13(code)) {
    throw new Error(`${code} is not a valid EAN-13`)
  }
  const digits = [...code].map(Number)
  const parity = PARITY[digits[0]!]!
  const left = digits.slice(1, 7).map((digit, index) => (parity[index] === 'L' ? L_CODES : G_CODES)[digit]).join('')
  const right = digits.slice(7).map(digit => R_CODES[digit]).join('')

  return `101${left}01010${right}101`
}
