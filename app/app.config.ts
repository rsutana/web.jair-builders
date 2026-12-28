// Every field and button is as tall as the filter pills (48px) with 16px text, so rows line up and
// are easy to read and tap. `lg` is the default size, `xl` the counter's; `h-14` etc. still wins.
const fieldSizes = {
  lg: { base: 'min-h-12' },
  xl: { base: 'min-h-12' }
}
// Nuxt UI shrinks `lg` text to 14px from md up; compound classes come last, so undo it there.
const fieldText = [{ fixed: false, size: 'lg' as const, class: 'md:text-base' }]
// Options in an open list: finger-sized rows.
const optionSizes = {
  lg: { base: 'min-h-12', item: 'min-h-11 items-center text-base' },
  xl: { base: 'min-h-12', item: 'min-h-11 items-center' }
}

export default defineAppConfig({
  ui: {
    colors: {
      primary: 'hivis',
      secondary: 'steel',
      success: 'go',
      info: 'steel',
      warning: 'caution',
      error: 'stop',
      neutral: 'stone'
    },
    button: {
      slots: {
        base: 'font-semibold justify-center'
      },
      compoundVariants: [{
        color: 'primary',
        variant: 'solid',
        class: 'text-ink font-bold'
      }, {
        // Not `link`: those sit in text and inside fields (clear, + and −).
        variant: ['solid', 'outline', 'soft', 'subtle', 'ghost'],
        size: ['lg', 'xl'],
        class: 'min-h-12'
      }, {
        variant: ['solid', 'outline', 'soft', 'subtle', 'ghost'],
        size: 'lg',
        square: false,
        class: 'px-4 text-[15px]'
      }, {
        // Icon only: a bit smaller, they mostly sit in table rows.
        variant: ['solid', 'outline', 'soft', 'subtle', 'ghost'],
        size: 'lg',
        square: true,
        class: 'min-h-11 min-w-11'
      }]
    },
    input: { variants: { size: fieldSizes }, compoundVariants: fieldText },
    textarea: { compoundVariants: fieldText },
    select: { variants: { size: optionSizes }, compoundVariants: fieldText },
    selectMenu: { variants: { size: optionSizes }, compoundVariants: fieldText },
    inputMenu: { variants: { size: optionSizes }, compoundVariants: fieldText },
    inputNumber: {
      variants: { size: { lg: 'min-h-12', xl: 'min-h-12' } },
      compoundVariants: [
        ...fieldText,
        // Room for the larger − and + below.
        { decrement: true, size: ['lg', 'xl'], class: 'ps-12' },
        { increment: true, size: ['lg', 'xl'], class: 'pe-12' }
      ],
      slots: {
        increment: '[&>button]:size-11 [&>button]:text-ink',
        decrement: '[&>button]:size-11 [&>button]:text-ink'
      }
    },
    // As tall as the fields; narrower on phones when six boxes don't fit.
    pinInput: {
      slots: { root: 'min-w-0 max-w-full', base: 'min-w-0' },
      variants: { size: { lg: { base: 'size-12 text-lg' }, xl: { base: 'size-12 text-lg' } } }
    },
    formField: {
      variants: {
        size: { lg: { root: 'text-base' } },
        orientation: { vertical: { container: 'mt-1.5' } }
      }
    },
    // Rows with `@select` look clickable: pointer, tint on hover, darker on press, clear keyboard focus.
    // The arrow for touch screens, which have no cursor, is `openColumn()` in `utils/table.ts`.
    table: {
      slots: {
        tbody: '[&>tr]:data-[selectable=true]:cursor-pointer [&>tr]:data-[selectable=true]:transition-colors [&>tr]:data-[selectable=true]:hover:bg-secondary-50 [&>tr]:data-[selectable=true]:active:bg-secondary-100 [&>tr]:data-[selectable=true]:outline-secondary-500',
        tr: 'group/row',
        separator: 'bg-line',
        // The row of a table that is still empty: `UiTableSkeleton` stands above it.
        loading: 'hidden'
      }
    },
    // The default grey can hardly be seen on the page ground.
    skeleton: { base: 'bg-line/70 motion-reduce:animate-none' },
    // The close button is 44px: centred in the title bar, with the text kept clear of it.
    slideover: { slots: { close: 'top-2.5 end-3', wrapper: 'pe-10' } },
    // Windows, toasts and empty lists have the corners of cards; full-screen windows stay square.
    modal: {
      slots: { close: 'top-2.5 end-3', wrapper: 'pe-10' },
      variants: { fullscreen: { false: { content: 'rounded-xl' } } }
    },
    toast: { slots: { root: 'rounded-xl' } },
    empty: { slots: { root: 'rounded-xl' } },
    // White box, so an unticked one shows on tinted grounds.
    checkbox: {
      slots: {
        base: 'bg-default'
      },
      variants: {
        // White on amber is hard to see.
        color: { primary: { icon: 'text-ink' } },
        size: {
          lg: { root: 'min-h-11 items-center', base: 'size-6', icon: 'size-5', container: 'h-6', wrapper: 'text-base' }
        }
      }
    },
    // Larger tap area than the switch itself, for fingers.
    switch: {
      slots: {
        base: 'relative before:absolute before:-inset-2.5'
      }
    },
    card: {
      slots: {
        root: 'bg-default ring-line rounded-2xl'
      }
    }
  }
})
