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
