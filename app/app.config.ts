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
    card: {
      slots: {
        root: 'bg-default ring-line rounded-2xl'
      }
    }
  }
})
