import { mountSuspended } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it } from 'vitest'
import { TimeClockScene } from '#components'

const scene = async (state: 'out' | 'working' | 'on_break') => mountSuspended(TimeClockScene, { props: { state } })

describe('TimeClockScene', () => {
  beforeEach(() => localStorage.clear())

  it.each(['out', 'working', 'on_break'] as const)('shows the picture of "%s"', async (state) => {
    const box = await scene(state)

    expect(box.findAll('[data-scene]').map(picture => picture.attributes('data-scene'))).toEqual([state])
  })

  it('can be paused and played again', async () => {
    const box = await scene('on_break')
    const button = () => box.get('button')

    expect(button().attributes('aria-label')).toBe('Pause animation')
    await button().trigger('click')
    expect(button().attributes('aria-label')).toBe('Play animation')
    expect(box.attributes('data-paused')).toBe('true')
    await button().trigger('click')
    expect(box.attributes('data-paused')).toBeUndefined()
  })

  it('has nothing to pause when not timed in', async () => {
    expect((await scene('out')).find('button').exists()).toBe(false)
  })
})
