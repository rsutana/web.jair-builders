import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppSignOutModal } from '#components'
import type { Product, User } from '~/types/api'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
const navigate = vi.hoisted(() => vi.fn())
mockNuxtImport('useApi', () => () => api)
mockNuxtImport('navigateTo', () => navigate)

/** The dialog is teleported to the body. */
const button = (label: string) => [...document.querySelectorAll('button')].find(el => el.textContent?.trim() === label)!
const mountOpen = () => mountSuspended(AppSignOutModal, { props: { open: true } })

describe('AppSignOutModal', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    document.body.innerHTML = ''
    useAuthStore().setUser({ id: 2, name: 'Liza Santos', permissions: [] } as unknown as User)
    usePosStore().clear()
  })

  const fillCart = () => usePosStore().lines.push({ product: { id: 1 } as Product, qty: 2, discount_pct: 0 })

  it('names who is signing out and warns only about an unfinished sale', async () => {
    const empty = await mountOpen()
    expect(document.body.textContent).toContain('Sign out Liza Santos?')
    expect(document.body.textContent).not.toContain('will be cleared')
    empty.unmount()

    fillCart()
    const filled = await mountOpen()
    expect(document.body.textContent).toContain('1 item(s) and will be cleared')
    filled.unmount()
  })

  it('signs out, empties the cart and its approvals, and goes to sign-in', async () => {
    fillCart()
    usePosStore().authorizations.push({ id: 9 } as never)
    const modal = await mountOpen()

    button('Sign out').click()

    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('/login'))
    expect(api.post).toHaveBeenCalledWith('/logout')
    expect(useAuthStore().user).toBeNull()
    expect(usePosStore().isEmpty).toBe(true)
    expect(usePosStore().authorizations).toEqual([])
    modal.unmount()
  })

  it('keeps the person and the sale when staying', async () => {
    fillCart()
    const modal = await mountOpen()

    button('Stay signed in').click()
    await nextTick()

    expect(modal.emitted('update:open')).toEqual([[false]])
    expect(api.post).not.toHaveBeenCalled()
    expect(useAuthStore().user?.name).toBe('Liza Santos')
    expect(usePosStore().lines).toHaveLength(1)
    modal.unmount()
  })
})
