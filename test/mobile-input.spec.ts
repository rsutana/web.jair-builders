import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { UiMobileInput } from '#components'
import { maskMobile, typeMobile } from '~/utils/mobile'

describe('maskMobile', () => {
  it('spaces the number as it grows', () => {
    expect(['', '0', '0917', '09178', '0917800', '09178001', '09178001122'].map(maskMobile))
      .toEqual(['', '0', '0917', '0917 8', '0917 800', '0917 800 1', '0917 800 1122'])
  })

  it('reads other ways to write the same number', () => {
    for (const text of ['+63 917 800 1122', '639178001122', '9178001122', '0917-800-1122', '+63 0917 800 1122']) {
      expect(maskMobile(text)).toBe('0917 800 1122')
    }
  })

  it('drops letters and extra digits', () => {
    expect(maskMobile('09a17b')).toBe('0917')
    expect(maskMobile('0917800112299')).toBe('0917 800 1122')
  })
})

describe('typeMobile', () => {
  it('keeps the cursor behind the digit just typed', () => {
    expect(typeMobile('09178', 5)).toEqual({ text: '0917 8', cursor: 6 })
    expect(typeMobile('0951 780 0', 3)).toEqual({ text: '0951 780 0', cursor: 3 })
    expect(typeMobile('9', 1)).toEqual({ text: '09', cursor: 2 })
  })

  it('deletes past a space in both directions', () => {
    expect(typeMobile('0917800 1122', 4, '0917 800 1122')).toEqual({ text: '0917 800 1122', cursor: 4 })
    expect(typeMobile('0917800 1122', 4, '0917 800 1122', true)).toEqual({ text: '0917 800 1122', cursor: 5 })
  })

  it('refuses a digit in the middle of a complete number', () => {
    expect(typeMobile('09157 800 1122', 4, '0917 800 1122')).toEqual({ text: '0917 800 1122', cursor: 3 })
  })
})

describe('UiMobileInput', () => {
  it('shows and emits the spaced number', async () => {
    const field = await mountSuspended(UiMobileInput, { props: { modelValue: '' } })
    const input = field.get<HTMLInputElement>('input')
    expect(input.attributes()).toMatchObject({ type: 'tel', placeholder: '0917 800 1122' })

    await input.setValue('+639178001122')
    expect(input.element.value).toBe('0917 800 1122')
    expect(field.emitted('update:modelValue')).toEqual([['0917 800 1122']])
  })

  it('leaves a saved number of another kind alone until it is edited', async () => {
    const field = await mountSuspended(UiMobileInput, { props: { modelValue: '(02) 8123 4567' } })
    expect(field.get<HTMLInputElement>('input').element.value).toBe('(02) 8123 4567')
    expect(field.emitted('update:modelValue')).toBeUndefined()
  })
})
