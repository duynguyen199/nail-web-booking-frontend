import { describe, expect, it } from 'vitest'
import { emailChangeNeedsVerification, isEmailAddress } from './email'

describe('client email updates', () => {
  it('accepts a normal address', () => {
    expect(isEmailAddress('mina@example.com')).toBe(true)
    expect(isEmailAddress('not an email')).toBe(false)
  })

  it('asks for verification only after the saved address changes', () => {
    expect(emailChangeNeedsVerification('mina@example.com', 'Mina@Example.com', true)).toBe(false)
    expect(emailChangeNeedsVerification('mina@example.com', 'new@example.com', false)).toBe(true)
    expect(emailChangeNeedsVerification('mina@example.com', 'mina@example.com', false)).toBe(false)
  })
})
