import { describe, expect, it, vi } from 'vitest'

describe('randomPin', () => {
  it('has six digits and is never easy to guess', () => {
    for (let i = 0; i < 200; i++) {
      const pin = randomPin()

      expect(pin).toMatch(/^\d{6}$/)
      expect(isEasyPin(pin)).toBe(false)
    }
  })

  it('draws again after an easy PIN and after bytes that would favor low digits', () => {
    const bytes = [1, 1, 1, 1, 1, 1, 255, 4, 7, 1, 5, 5, 6]
    const random = vi.spyOn(crypto, 'getRandomValues').mockImplementation((array) => {
      (array as unknown as Uint8Array)[0] = bytes.shift()!

      return array
    })

    expect(randomPin()).toBe('471556')
    random.mockRestore()
  })
})

describe('isEasyPin', () => {
  it.each([['444444', true], ['123456', true], ['987654', true], ['567890', true], ['471555', false], ['246813', false]])('%s: %s', (pin, expected) => {
    expect(isEasyPin(pin)).toBe(expected)
  })
})

it('spaces a PIN so it can be read out', () => {
  expect(spacedPin('471555')).toBe('471 555')
})
