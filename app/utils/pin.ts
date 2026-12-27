const PIN_LENGTH = 6

/** Same rule as the API's ChangePinRequest: one digit repeated, or counting up or down. */
export function isEasyPin(pin: string): boolean {
  return new Set(pin).size === 1 || '01234567890'.includes(pin) || '09876543210'.includes(pin)
}

/** Temporary 6-digit sign-in PIN, evenly random and never an easy one. */
export function randomPin(): string {
  let pin: string
  do {
    pin = Array.from({ length: PIN_LENGTH }, randomDigit).join('')
  } while (isEasyPin(pin))

  return pin
}

/** Bytes from 250 up are drawn again: `% 10` alone would favor 0 to 5. */
function randomDigit(): number {
  const [byte = 0] = crypto.getRandomValues(new Uint8Array(1))

  return byte < 250 ? byte % 10 : randomDigit()
}

/** "471 555", easier to read out. */
export function spacedPin(pin: string): string {
  return pin.replace(/^(\d{3})(\d{3})$/, '$1 $2')
}
