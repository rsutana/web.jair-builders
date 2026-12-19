import type { Ref } from 'vue'

/**
 * Sections of one long back-office page, each reachable by a query value (`?list=units`). Only the
 * panel body is scrolled: `scrollIntoView` and `#hash` links also shift the fixed app shell.
 *
 * `current` is the section to highlight in a sub-menu: the one jumped to, then whichever the user
 * scrolls to. `jump(id)` scrolls to a section; an empty id goes back to the top. Give sections a
 * `scroll-mt-*` where something is stuck to the top of the panel.
 */
export function useSectionScroll(root: Ref<HTMLElement | null>, ids: () => string[], target: () => string) {
  const current = ref('')
  const panel = computed(() => root.value?.closest<HTMLElement>('[data-slot="body"]') ?? null)
  /** A jump scrolls too, and the last sections can't reach the top: only the user's own scrolling moves the highlight. */
  let isUserScroll = false

  function jump(id: string, behavior: ScrollBehavior = 'smooth') {
    isUserScroll = false
    const section = ids().includes(id) ? document.getElementById(id) : null
    current.value = section ? id : (ids()[0] ?? '')

    const body = panel.value
    if (!body) return

    if (section) {
      const gap = (parseFloat(getComputedStyle(body).paddingTop) || 0) + (parseFloat(getComputedStyle(section).scrollMarginTop) || 0)
      const top = body.scrollTop + section.getBoundingClientRect().top - body.getBoundingClientRect().top - gap
      body.scrollTo({ top, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : behavior })
    } else {
      body.scrollTo({ top: 0 })
    }
  }

  function follow() {
    const body = panel.value
    if (!isUserScroll || !body || !ids().length) return

    const line = body.getBoundingClientRect().top + body.clientHeight / 4
    const isAtEnd = body.scrollTop + body.clientHeight >= body.scrollHeight - 2
    const passed = ids().filter(id => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= line)
    current.value = (isAtEnd ? ids().at(-1) : passed.at(-1) ?? ids()[0]) ?? ''
  }

  useEventListener(panel, 'scroll', follow, { passive: true })
  useEventListener(panel, ['wheel', 'touchmove', 'pointerdown'], () => {
    isUserScroll = true
  }, { passive: true })
  useEventListener('keydown', () => {
    isUserScroll = true
  })

  onMounted(() => nextTick(() => jump(target(), 'auto')))
  // Sections that were just rendered (the page's tab changed) are jumped to at once, not scrolled through.
  watch([target, () => ids().length], ([id, count], [, previousCount]) => jump(id, count === previousCount ? 'smooth' : 'auto'), { flush: 'post' })

  return { current, jump }
}
