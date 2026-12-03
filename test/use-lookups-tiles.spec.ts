import { describe, expect, it } from 'vitest'
import { toTile } from '~/composables/useLookups'

describe('toTile', () => {
  it('maps a lookup row to a choice tile', () => {
    expect(toTile({ code: 'damaged', name: 'Damaged', description: 'Broken or unusable', icon: 'i-lucide-package-x', tone: 'error' }))
      .toEqual({ value: 'damaged', label: 'Damaged', sub: 'Broken or unusable', icon: 'i-lucide-package-x', tone: 'error' })
  })

  it('leaves out missing description, icon and tone', () => {
    expect(toTile({ code: 'gift', name: 'Gift', description: null, icon: null, tone: null }))
      .toEqual({ value: 'gift', label: 'Gift', sub: undefined, icon: undefined, tone: undefined })
  })
})
