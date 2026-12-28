const LENGTH = 11

/** "09178001122" and the start of it: "0917 800 1122", "0917 8". */
function group(digits: string): string {
  return [digits.slice(0, 4), digits.slice(4, 7), digits.slice(7)].filter(Boolean).join(' ')
}

function toDigits(text: string): string {
  const digits = text.replace(/\D/g, '')

  // "+63 917 …" and "917 …" are the same number without its 0, as the API reads them.
  return /^(63|9)/.test(digits) ? `0${digits.replace(/^63/, '').replace(/^0/, '')}` : digits
}

/** What is typed or pasted, as a Philippine mobile number: "0917 800 1122". Too many digits are cut off. */
export function maskMobile(text: string): string {
  return group(toDigits(text).slice(0, LENGTH))
}

/**
 * The mask while typing: the new text and where the cursor goes, given the raw text of the box and its cursor.
 * One digit too many leaves a complete number (`previous`) as it was.
 */
export function typeMobile(raw: string, cursor: number, previous = '', isDeletingForward = false): { text: string, cursor: number } {
  const isTooLong = toDigits(raw).length > LENGTH
  const text = isTooLong && previous.replace(/\D/g, '').length === LENGTH ? maskMobile(previous) : maskMobile(raw)

  // Keep the same digits after the cursor. It stops before a space, or Backspace would only ever remove
  // that space; Delete needs it the other way around.
  const digitsAfter = raw.slice(cursor).replace(/\D/g, '').length
  const digitsBefore = Math.max(0, text.replace(/\D/g, '').length - digitsAfter)
  let position = 0
  for (let seen = 0; seen < digitsBefore; position++) {
    if (text[position] !== ' ') seen++
  }
  if (isDeletingForward && text[position] === ' ') position++

  return { text, cursor: position }
}
