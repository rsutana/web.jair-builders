import type { SaleDisplayStatus } from '~/types/api'

/** Badge of a sale's status, in the sales table and its panel. */
export const SALE_STATUS = {
  paid: { label: 'Paid', color: 'success', icon: 'i-lucide-circle-check' },
  on_account: { label: 'On account', color: 'info', icon: 'i-lucide-notebook-pen' },
  partly_returned: { label: 'Partly returned', color: 'warning', icon: 'i-lucide-undo-2' },
  returned: { label: 'Returned', color: 'warning', icon: 'i-lucide-undo-2' },
  voided: { label: 'Voided', color: 'error', icon: 'i-lucide-ban' }
} as const satisfies Record<SaleDisplayStatus, { label: string, color: 'success' | 'warning' | 'error' | 'info', icon: string }>
