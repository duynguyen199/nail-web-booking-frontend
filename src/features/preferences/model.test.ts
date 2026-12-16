import { describe, expect, it } from 'vitest'
import { persistedNailPreferences } from './model'

describe('persistedNailPreferences', () => {
  it('keeps the fields the profile API stores', () => {
    const saved = persistedNailPreferences({
      shapes: ['almond'],
      lengths: ['short'],
      colors: ['nude'],
      notes: 'Gel only',
      budget: '80',
      occasion: 'wedding',
      style: 'bridal',
      finish: 'gloss',
    })
    expect(saved).toEqual({
      shapes: ['almond'],
      lengths: ['short'],
      colors: ['nude'],
      notes: 'Gel only',
    })
    expect(saved).not.toHaveProperty('budget')
  })
})
