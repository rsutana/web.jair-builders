import { mountSuspended } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const scrolled: (number | undefined)[] = []

async function setup(target: string) {
  let api!: ReturnType<typeof useSectionScroll>
  await mountSuspended(defineComponent({
    setup() {
      const root = ref<HTMLElement | null>(null)
      api = useSectionScroll(root, () => ['units', 'reasons'], () => target)

      return () => h('div', { 'data-slot': 'body' }, [h('div', { ref: root }, [h('section', { id: 'units' }), h('section', { id: 'reasons' })])])
    }
  }), { attachTo: document.body })
  await nextTick()

  return api
}

describe('useSectionScroll', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
    scrolled.length = 0
    // Layout is not computed here: the body starts at 64 and each section at its own offset.
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return { top: { units: 164, reasons: 564 }[this.id] ?? 64 } as DOMRect
    })
    Element.prototype.scrollTo = vi.fn((options?: ScrollToOptions | number) => {
      scrolled.push((options as ScrollToOptions).top)
    }) as typeof Element.prototype.scrollTo
  })

  it('opens the section named in the URL', async () => {
    const { current } = await setup('reasons')

    expect(current.value).toBe('reasons')
    expect(scrolled).toEqual([500])
  })

  it('starts at the top, on the first section, when the target is unknown', async () => {
    const { current } = await setup('nope')

    expect(current.value).toBe('units')
    expect(scrolled).toEqual([0])
  })

  it('jumps again to a section that is already open', async () => {
    const { current, jump } = await setup('units')

    jump('units')
    expect(current.value).toBe('units')
    expect(scrolled).toEqual([100, 100])
  })
})
