import { describe, expect, it } from 'vitest'
import { safeRedirect } from '~/utils/safe-redirect'

describe('safeRedirect', () => {
  it.each(['/', '/sales?status=void', '/admin/users#top'])('opens our page %s', (page) => {
    expect(safeRedirect(page)).toBe(page)
  })

  it.each(['//evil.test', '/\\evil.test', '/\t/evil.test', 'https://evil.test', 'javascript:alert(1)', '', undefined, ['/sales', '//evil.test']])('refuses %s', (page) => {
    expect(safeRedirect(page)).toBeNull()
  })
})
