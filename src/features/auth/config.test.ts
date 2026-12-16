import { describe, expect, it } from 'vitest'
import { afterSignIn } from './config'

describe('afterSignIn', () => {
  it('returns a client to the booking page they asked for', () => {
    expect(afterSignIn('CLIENT', '/client/book?tech=abc&design=def')).toBe('/client/book?tech=abc&design=def')
  })

  it('does not follow a path outside the client area', () => {
    expect(afterSignIn('CLIENT', '/admin')).toBe('/client')
    expect(afterSignIn('NAIL_TECH', '/client/book?tech=abc')).toBe('/technician')
    expect(afterSignIn('CLIENT', '//evil.example')).toBe('/client')
  })
})