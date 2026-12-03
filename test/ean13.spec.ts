import { describe, expect, it } from 'vitest'
import { ean13CheckDigit, ean13Modules, isEan13, toEan13 } from '~/utils/ean13'

describe('ean13CheckDigit', () => {
  it('matches known codes', () => {
    expect(ean13CheckDigit('400638133393')).toBe('1')
    expect(ean13CheckDigit('590123412345')).toBe('7')
    expect(ean13CheckDigit('200000000012')).toBe('1')
  })
})

describe('isEan13 / toEan13', () => {
  it('accepts only 13 digits with the right check digit', () => {
    expect(isEan13('4006381333931')).toBe(true)
    expect(isEan13('4006381333932')).toBe(false)
    expect(isEan13('CEM-001')).toBe(false)
    expect(isEan13(null)).toBe(false)
  })

  it('turns a UPC-A into EAN-13 and rejects other codes', () => {
    expect(toEan13('036000291452')).toBe('0036000291452')
    expect(toEan13(' 4006381333931 ')).toBe('4006381333931')
    expect(toEan13('4800000001')).toBeNull()
    expect(toEan13(null)).toBeNull()
  })
})

describe('ean13Modules', () => {
  it('encodes all-L left halves for a leading 0', () => {
    expect(ean13Modules('0000000000000')).toBe(`101${'0001101'.repeat(6)}01010${'1110010'.repeat(6)}101`)
  })

  it('uses the parity pattern set by the first digit', () => {
    const modules = ean13Modules('4006381333931')
    expect(modules).toHaveLength(95)
    // first digit 4 → LGLLGG over 0 0 6 3 8 1
    expect(modules.slice(3, 45)).toBe('0001101' + '0100111' + '0101111' + '0111101' + '0001001' + '0110011')
    expect(modules.slice(45, 50)).toBe('01010')
  })

  it('refuses invalid codes', () => {
    expect(() => ean13Modules('4006381333932')).toThrow()
  })
})
