import { describe, expect, it } from 'vitest'
import { pressKey } from '~/utils/keypad'

const whole = { maxLength: 4, allowDecimal: false }
const decimal = { maxLength: 7, allowDecimal: true, decimals: 2 }

describe('pressKey', () => {
  it('appends digits up to the max length', () => {
    expect(['1', '2', '3', '4', '5'].reduce((b, k) => pressKey(b, k as never, whole), '')).toBe('1234')
  })

  it('replaces a lone zero instead of leading with it', () => {
    expect(pressKey('0', '5', whole)).toBe('5')
    expect(pressKey('0', '00', whole)).toBe('0')
  })

  it('clears and deletes', () => {
    expect(pressKey('123', '⌫', whole)).toBe('12')
    expect(pressKey('123', 'C', whole)).toBe('')
    expect(pressKey('', '⌫', whole)).toBe('')
  })

  it('accepts one decimal point only when allowed, starting from 0', () => {
    expect(pressKey('', '.', decimal)).toBe('0.')
    expect(pressKey('2.5', '.', decimal)).toBe('2.5')
    expect(pressKey('25', '.', whole)).toBe('25')
  })

  it('limits digits after the decimal point', () => {
    expect(pressKey('1.25', '5', decimal)).toBe('1.25')
  })
})
