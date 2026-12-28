import type { NavigationMenuItem } from '@nuxt/ui'
import type { Permission } from '~/types/api'

interface NavEntry {
  label: string
  icon: string
  to: string
  permission: Permission
  badgeKey?: 'stock' | 'purchasing' | 'transfers'
  /** Not highlighted on the pages below it, which have their own entry. */
  isExact?: boolean
  /** Only in a company with several stores. */
  needsBranches?: boolean
}

const entries: NavEntry[] = [
  { label: 'Dashboard', icon: 'i-lucide-layout-dashboard', to: '/dashboard', permission: 'view-reports' },
  { label: 'Sales & returns', icon: 'i-lucide-shopping-cart', to: '/sales', permission: 'view-own-sales' },
  { label: 'Products', icon: 'i-lucide-package', to: '/products', permission: 'manage-products' },
  { label: 'Stock', icon: 'i-lucide-chart-column', to: '/stock', permission: 'manage-stock', badgeKey: 'stock' },
  { label: 'Transfers', icon: 'i-lucide-arrow-left-right', to: '/transfers', permission: 'transfer-stock', badgeKey: 'transfers', needsBranches: true },
  { label: 'Purchasing', icon: 'i-lucide-truck', to: '/purchasing', permission: 'manage-purchasing', badgeKey: 'purchasing' },
  { label: 'Customers', icon: 'i-lucide-users', to: '/customers', permission: 'manage-customers' },
  { label: 'Time records', icon: 'i-lucide-clock', to: '/time-records', permission: 'manage-time-records' },
  { label: 'Reports', icon: 'i-lucide-chart-no-axes-column', to: '/reports', permission: 'view-reports' },
  { label: 'Users & settings', icon: 'i-lucide-shield', to: '/admin', permission: 'manage-settings' }
]

/** The whole menu of people who sign in with a PIN. Not told by permission: the Owner has that one too. */
const employeeEntries: NavEntry[] = [
  { label: 'Dashboard', icon: 'i-lucide-layout-dashboard', to: '/my', permission: 'use-time-clock', isExact: true },
  { label: 'Time Clock', icon: 'i-lucide-clock', to: '/my/time-clock', permission: 'use-time-clock' }
]

/** Pages clerks open from the counter as well: having only these is no back office. */
const COUNTER_PAGES = ['/sales', '/transfers']

/** Badge counts shown beside Stock, Transfers and Purchasing; filled by the dashboard summary. */
export const useNavBadges = () => useState<{ stock: number, purchasing: number, transfers: number }>('nav-badges', () => ({ stock: 0, purchasing: 0, transfers: 0 }))

/** Asks the counts again: on every page change, and after something settled one of them. */
export async function loadNavBadges(): Promise<void> {
  const badges = useNavBadges()
  if (useAuthStore().can('view-reports')) {
    badges.value = await useApi().get<typeof badges.value>('/nav-counts').catch(() => badges.value)
  }
}

/** Can open a sidebar page besides Sales & returns and Transfers. Without one (clerks) there is no sidebar. Safe in middleware. */
export function useHasBackOffice(): boolean {
  const auth = useAuthStore()

  return entries.some(({ to, permission }) => !COUNTER_PAGES.includes(to) && auth.can(permission))
}

export function useNavigation() {
  const auth = useAuthStore()
  const badges = useNavBadges()
  const route = useRoute()
  const { hasBranches } = useStores()

  /** Also on the pages below it (`/admin/roles`); the router's own check misses those. */
  const isOpen = ({ to, isExact }: NavEntry) => route.path === to || (!isExact && route.path.startsWith(`${to}/`))
  const menu = computed(() => auth.user?.signs_in_with_pin ? employeeEntries : entries)

  const items = computed<NavigationMenuItem[]>(() => menu.value
    .filter(entry => auth.can(entry.permission) && (hasBranches.value || !entry.needsBranches))
    .map(entry => ({
      label: entry.label,
      icon: entry.icon,
      to: entry.to,
      active: isOpen(entry),
      badge: entry.badgeKey && badges.value[entry.badgeKey] ? String(badges.value[entry.badgeKey]) : undefined
    })))

  const current = computed(() => menu.value.find(isOpen)?.label ?? '')

  return { items, current }
}
