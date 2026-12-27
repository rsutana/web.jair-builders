import type { TableColumn } from '@nuxt/ui'
import { UButton, UIcon } from '#components'

/**
 * Column `meta` for `UTable`: drops a secondary column on narrow screens, so tables fit without
 * sideways scrolling. Repeat what matters under the main cell (`md:hidden` / `xl:hidden` line).
 */
export const hideBelow = {
  'md': { class: { th: 'max-md:hidden', td: 'max-md:hidden' } },
  'xl': { class: { th: 'max-xl:hidden', td: 'max-xl:hidden' } },
  '2xl': { class: { th: 'max-2xl:hidden', td: 'max-2xl:hidden' } }
}

/** `meta` for the main column: takes the free width on phones, so names wrap less. */
export const mainColumn = { class: { th: 'max-md:w-full', td: '' } }

/**
 * Last column of a table whose rows open something (`@select`): an arrow that says so on touch screens
 * too, where there is no cursor or hover. Leave it out of tables whose rows do nothing.
 */
export function openColumn<T>(): TableColumn<T> {
  return {
    id: 'open',
    header: () => h('span', { class: 'sr-only' }, 'Open'),
    cell: () => h(UIcon, {
      'name': 'i-lucide-chevron-right',
      'class': 'block size-5 text-dimmed transition-[color,translate] group-hover/row:text-secondary-500 motion-safe:group-hover/row:translate-x-0.5',
      'aria-hidden': 'true'
    }),
    meta: { class: { th: 'w-px ps-0!', td: 'w-px ps-0!' } }
  }
}

/**
 * Header that sorts its column when pressed. The column also needs `enableSorting: true`, which makes `UTable`
 * announce the order; set `sortDescFirst` for what the first press shows. `right` puts the arrow before the
 * label, so the label stays above its numbers.
 */
export function sortHeader<T>(label: string, align: 'left' | 'right' = 'left'): Extract<TableColumn<T>['header'], (...args: never[]) => unknown> {
  return ({ column }) => {
    const sorted = column.getIsSorted()

    return h('div', { class: ['flex', align === 'right' && 'justify-end'] }, h(UButton, {
      label,
      icon: sorted === 'asc' ? 'i-lucide-arrow-up' : sorted === 'desc' ? 'i-lucide-arrow-down' : 'i-lucide-arrow-up-down',
      trailing: align === 'left',
      color: 'neutral',
      variant: 'ghost',
      class: '-mx-2 min-h-10 px-2 font-semibold',
      ui: { leadingIcon: ['size-4', !sorted && 'text-dimmed'], trailingIcon: ['size-4', !sorted && 'text-dimmed'] },
      onClick: () => column.toggleSorting()
    }))
  }
}
