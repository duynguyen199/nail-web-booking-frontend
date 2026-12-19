import { describe, expect, it } from 'vitest'
import { afterSignIn } from './config'

describe('afterSignIn', () => {
  it('returns a client to the booking page they asked for', () => {
    expect(afterSignIn('CLIENT', '/client/book?tech=abc&design=def')).toBe('/client/book?tech=abc&design=def')
  })

  it('returns a client to the reminder check-in link', () => {
    expect(afterSignIn('CLIENT', '/checkin/appt-1')).toBe('/checkin/appt-1')
  })

  it('does not follow a path outside the client area', () => {
    expect(afterSignIn('CLIENT', '/admin')).toBe('/client')
    expect(afterSignIn('NAIL_TECH', '/client/book?tech=abc')).toBe('/technician')
    expect(afterSignIn('NAIL_TECH', '/checkin/appt-1')).toBe('/technician')
    expect(afterSignIn('CLIENT', '//evil.example')).toBe('/client')
  })

  it('returns technicians to their appointment link after login', () => {
    expect(afterSignIn('NAIL_TECH', '/technician/appointments/visit-1')).toBe('/technician/appointments/visit-1')
    expect(afterSignIn('NAIL_TECH', '/technician/appointments/../admin')).toBe('/technician')
  })
})