import { mountSuspended } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it } from 'vitest'
import LoginPage from '~/pages/login.vue'

const KEEP = 'Keep me signed in'

describe('sign-in page', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('offers to stay signed in on phones only', async () => {
    const page = await mountSuspended(LoginPage)
    expect(page.text()).not.toContain(KEEP)

    await page.findAll('button').find(button => button.text().includes('Mobile no. and PIN'))!.trigger('click')
    expect(page.text()).toContain(KEEP)
    page.unmount()
  })
})
