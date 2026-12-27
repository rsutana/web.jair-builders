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
      }]
    },
    // Rows with `@select` look clickable: pointer, tint on hover, darker on press, clear keyboard focus.
    // The arrow for touch screens, which have no cursor, is `openColumn()` in `utils/table.ts`.
    table: {
      slots: {
        tbody: '[&>tr]:data-[selectable=true]:cursor-pointer [&>tr]:data-[selectable=true]:transition-colors [&>tr]:data-[selectable=true]:hover:bg-secondary-50 [&>tr]:data-[selectable=true]:active:bg-secondary-100 [&>tr]:data-[selectable=true]:outline-secondary-500',
        tr: 'group/row'
      }
    },
    // White box, so an unticked one shows on tinted grounds.
    checkbox: {
      slots: {
        base: 'bg-default'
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
