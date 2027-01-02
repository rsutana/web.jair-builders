// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: [
    '@nuxt/eslint',
    '@nuxt/ui',
    '@pinia/nuxt',
    '@vueuse/nuxt',
    '@nuxt/test-utils/module'
  ],

  // Internal counter + back-office app behind a login: render on the client only.
  ssr: false,

  // Off by default: its button adds a second scrollbar to every page. `NUXT_DEVTOOLS=1 pnpm dev` turns it on.
  devtools: {
    enabled: process.env.NUXT_DEVTOOLS === '1'
  },

  app: {
    head: {
      title: 'Jair Builders · Inventory and POS',
      htmlAttrs: { lang: 'en' },
      meta: [{ name: 'viewport', content: 'width=device-width, initial-scale=1' }],
      link: [{ rel: 'icon', href: '/favicon.ico' }]
    }
  },

  css: ['~/assets/css/main.css'],

  ui: {
    colorMode: false,
    theme: {
      colors: ['primary', 'secondary', 'success', 'info', 'warning', 'error'],
      defaultVariants: {
        size: 'lg'
      }
    },
    eslint: {
      rules: {
        'no-unknown-classes': 'error',
        'no-conflicting-classes': 'error',
        'no-palette-colors': 'error'
      }
    }
  },

  // Shown until the first screen is ready. Path from `app/`.
  spaLoadingTemplate: 'spa-loading-template.html',

  runtimeConfig: {
    public: {
      apiBase: 'http://localhost:8080'
    }
  },

  devServer: {
    port: 3000
  },

  compatibilityDate: '2026-06-30',

  eslint: {
    config: {
      stylistic: {
        commaDangle: 'never',
        braceStyle: '1tbs'
      }
    }
  },

  fonts: {
    defaults: {
      weights: [400, 500, 600, 700, 800]
    }
  }
})
