import type { SideNavGroup, SideNavItem } from '~/components/ui/SideNav.vue'

export interface TabGroup { label: string, items: Omit<SideNavItem, 'to'>[] }

/**
 * Sections of one page for `<UiSideNav>`, with the open one kept in the URL (`?tab=`) so refresh,
 * back and bookmarks work. A missing or unknown tab opens the first section. Another section starts
 * at the top of the page; the router only does that when the path changes.
 */
export function useTabSections(groups: MaybeRefOrGetter<TabGroup[]>) {
  const route = useRoute()
  const { path } = route

  const sections = computed<SideNavGroup[]>(() => toValue(groups).map(group => ({
    label: group.label,
    items: group.items.map(item => ({ ...item, to: { path, query: { tab: item.value } } }))
  })))
  const tab = computed(() => {
    const items = sections.value.flatMap(group => group.items)

    return (items.find(item => item.value === route.query.tab) ?? items[0])?.value ?? ''
  })

  watch(tab, () => window.scrollTo({ top: 0 }), { flush: 'post' })

  return { sections, tab }
}
