import { describe, expect, it } from 'vitest'
import { actionLabel, auditReason, isDesignMissing, isKnownAction } from './format'

describe('admin labels', () => {
  it('replaces action codes with readable labels', () => {
    expect(actionLabel('TECHNICIAN_APPROVED')).toBe('Technician approved')
    expect(actionLabel('DESIGN_REMOVED')).toBe('Design removed')
    expect(actionLabel('MADE_UP')).toBe('Other action')
    expect(isKnownAction('TECHNICIAN_APPROVED')).toBe(true)
    expect(isKnownAction('MADE_UP')).toBe(false)
  })

  it('reads the reason from the audit note', () => {
    expect(auditReason({ note: 'Portfolio was incomplete.' })).toBe('Portfolio was incomplete.')
    expect(auditReason({ from: 'CLIENT', to: 'NAIL_TECH' })).toBe('From CLIENT to NAIL_TECH')
    expect(auditReason(null)).toBeNull()
  })

  it('treats a missing or deleted design as removed', () => {
    expect(isDesignMissing({ status: 'REMOVED', designUrl: 'https://cdn.example/a.jpg' })).toBe(true)
    expect(isDesignMissing({ status: 'OPEN', designUrl: '' })).toBe(true)
    expect(isDesignMissing({ status: 'OPEN', designUrl: 'https://cdn.example/a.jpg' }, true)).toBe(true)
    expect(isDesignMissing({ status: 'OPEN', designUrl: 'https://cdn.example/a.jpg' })).toBe(false)
    expect(isDesignMissing({ status: 'REMOVED', designUrl: 'https://cdn.example/a.jpg', designAvailable: false })).toBe(true)
  })
})
