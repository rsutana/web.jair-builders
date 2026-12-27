import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it } from 'vitest'
import { UiDateRange } from '#components'

describe('UiDateRange', () => {
  let picker: Awaited<ReturnType<typeof mountSuspended>>
  afterEach(() => picker.unmount())

  async function openPicker(modelValue?: { from: string, to: string }) {
    picker = await mountSuspended(UiDateRange, { props: { modelValue }, attachTo: document.body })
    await picker.find('button').trigger('click')
    await nextTick()
  }

  const day = (iso: string) => document.querySelector<HTMLElement>(`[data-value="${iso}"]:not([data-outside-view])`)!
  const button = (label: string) => [...document.querySelectorAll('button')].find(({ textContent }) => textContent?.trim() === label)!

  /** The calendar takes the last day from the focused cell, as a real click or tap leaves it. */
  async function click(element: HTMLElement) {
    element.focus()
    await nextTick()
    element.click()
    await nextTick()
    await nextTick()
  }

  it('changes nothing before Done', async () => {
    await openPicker({ from: '2026-12-21', to: '2026-12-27' })
    expect(picker.find('button').text()).toContain('Dec 21')

    await click(day('2026-12-03'))
    expect(document.body.textContent).toContain('Now pick the last day')
    expect(button('Done').disabled).toBe(true)

    await click(day('2026-12-09'))
    expect(picker.emitted('update:modelValue')).toBeUndefined()

    await click(button('Done'))
    expect(picker.emitted('update:modelValue')).toEqual([[{ from: '2026-12-03', to: '2026-12-09' }]])
  })

  it('takes the days in any order', async () => {
    await openPicker({ from: '2026-12-21', to: '2026-12-27' })
    await click(day('2026-12-09'))
    await click(day('2026-12-03'))
    await click(button('Done'))

    expect(picker.emitted('update:modelValue')).toEqual([[{ from: '2026-12-03', to: '2026-12-09' }]])
  })

  it('gives nothing after Clear and Done', async () => {
    await openPicker({ from: '2026-12-21', to: '2026-12-27' })
    await click(button('Clear'))
    await click(button('Done'))

    expect(picker.emitted('update:modelValue')).toEqual([[undefined]])
  })

  it('says Custom range until days are picked, and has nothing to finish before that', async () => {
    await openPicker()

    expect(picker.find('button').text()).toBe('Custom range')
    expect(picker.find('button').attributes('aria-pressed')).toBe('false')
    expect(button('Done').disabled).toBe(true)
  })
})
