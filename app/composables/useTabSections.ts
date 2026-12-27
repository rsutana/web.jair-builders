import type { SideNavGroup, SideNavItem } from '~/components/ui/SideNav.vue'

export interface TabGroup { label: string, items: Omit<SideNavItem, 'to'>[] }

/**
 * Sections of one page for `<UiSideNav>`, with the open one kept in the path (`/stock/ledger`) so refresh,
 * back and bookmarks work. The page file is `[[section]].vue` under `path`; a missing or unknown section
 * opens the first. Give the page a fixed `key` in `definePageMeta`: without it every section is a new page
 * that loses what was typed.
 */
export function useTabSections(path: string, groups: MaybeRefOrGetter<TabGroup[]>) {
  const route = useRoute()

  const sections = computed<SideNavGroup[]>(() => toValue(groups).map(group => ({
    label: group.label,
    items: group.items.map(item => ({ ...item, to: `${path}/${item.value}` }))
  })))
  const tab = computed(() => {
    const items = sections.value.flatMap(group => group.items)
    const { section } = route.params as { section?: string }

    return (items.find(item => item.value === section) ?? items[0])?.value ?? ''
  })

  return { sections, tab }
}
