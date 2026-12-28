import { defineVitestConfig } from '@nuxt/test-utils/config'

export default defineVitestConfig({
  test: {
    environment: 'nuxt',
    // Requests a test forgot to mock end here, never at the API that is running on this computer.
    environmentOptions: { nuxt: { overrides: { runtimeConfig: { public: { apiBase: '' } } } } },
    include: ['test/**/*.spec.ts']
  }
})
