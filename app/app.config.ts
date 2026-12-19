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
