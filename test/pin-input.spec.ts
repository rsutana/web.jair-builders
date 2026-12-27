import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it } from 'vitest'
import { UiPinInput } from '#components'

describe('UiPinInput', () => {
  let field: Awaited<ReturnType<typeof mountSuspended>>
  afterEach(() => field.unmount())

  async function mountPin(modelValue = '') {
    field = await mountSuspended(UiPinInput, {
      props: { modelValue, 'length': 4, 'onUpdate:modelValue': (value: string) => field.setProps({ modelValue: value }) },
      attachTo: document.body
    })
  }

  const boxes = () => field.findAll<HTMLInputElement>('input[data-slot="base"]')
  const shown = () => boxes().map(({ element }) => element.value)

  it('gives the digits as text, leading zeros included', async () => {
    await mountPin()
    for (const [index, digit] of ['0', '0', '4', '1'].entries()) await boxes()[index]!.setValue(digit)

    expect(field.emitted('update:modelValue')).toEqual([['0'], ['00'], ['004'], ['0041']])
    expect(boxes().every(({ element }) => element.type === 'password')).toBe(true)
  })

  it('shows the digits only where asked to', async () => {
    await mountPin('1234')
    expect(field.find('button').exists()).toBe(false)

    await field.setProps({ canShow: true, label: 'New PIN' })
    await field.get('button[aria-label="Show New PIN"]').trigger('click')
    expect(boxes().every(({ element }) => element.type === 'text')).toBe(true)

    await field.get('button[aria-label="Hide New PIN"]').trigger('click')
    expect(boxes().every(({ element }) => element.type === 'password')).toBe(true)
  })

  it('refuses letters', async () => {
    await mountPin()
    await boxes()[0]!.setValue('a')

    expect(field.emitted('update:modelValue')).toBeUndefined()
  })

  it('keeps the other digits in place when one in the middle is deleted', async () => {
    await mountPin('1234')
    await boxes()[1]!.trigger('keydown', { key: 'Backspace' })

    expect(field.emitted('update:modelValue')).toEqual([['134']])
    expect(shown()).toEqual(['1', '', '3', '4'])
  })

  it('starts again in the first box when emptied from outside', async () => {
    await mountPin('1234')
    boxes()[3]!.element.focus()
    await field.setProps({ modelValue: '' })
    await nextTick()

    expect(shown()).toEqual(['', '', '', ''])
    expect(document.activeElement).toBe(boxes()[0]!.element)
  })

  it('leaves the cursor alone when it is elsewhere, as with the keypad', async () => {
    await mountPin('1234')
    await field.setProps({ modelValue: '' })
    await nextTick()

    expect(field.element.contains(document.activeElement)).toBe(false)
  })
})
