export type KeypadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '00' | '.' | 'C' | '⌫'

export interface KeypadOptions {
  maxLength: number
  allowDecimal: boolean
  /** Digits allowed after the decimal point. */
  decimals?: number
}

/**
 * Apply one on-screen keypad press to a text buffer. Pure, so the POS, stock adjustment
 * and PIN pad all behave the same way.
 */
export function pressKey(buffer: string, key: KeypadKey, options: KeypadOptions): string {
  if (key === 'C') {
    return ''
  }

  if (key === '⌫') {
    return buffer.slice(0, -1)
  }

  if (key === '.') {
    if (!options.allowDecimal || buffer.includes('.')) {
      return buffer
    }

    return (buffer || '0') + '.'
  }

  const next = buffer === '0' ? key.replace(/^0+/, '') || '0' : buffer + key

  if (next.length > options.maxLength) {
    return buffer
  }

  const dot = next.indexOf('.')

  if (dot >= 0 && next.length - dot - 1 > (options.decimals ?? 3)) {
    return buffer
  }

  return next
}
