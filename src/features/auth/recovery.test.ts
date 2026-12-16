import { describe, expect, it } from 'vitest'
import { isAuthenticatorOrRecoveryCode, readRecoveryCodes } from './recovery'

const codes = ['AB2CD-EF3GH', 'JK4LM-NP5QR', 'ST6UV-WX7YZ', 'AB8CD-EF9GH', 'JK1LM-NP2QR', 'ST3UV-WX4YZ', 'AB5CD-EF6GH', 'JK7LM-NP8QR']

describe('recovery codes', () => {
  it('accepts a 6-digit code or one unused recovery code', () => {
    expect(isAuthenticatorOrRecoveryCode('123456')).toBe(true)
    expect(isAuthenticatorOrRecoveryCode('ab2cd-ef3gh')).toBe(true)
    expect(isAuthenticatorOrRecoveryCode('12345')).toBe(false)
  })

  it('reads every code the server returned and keeps them out of a stored shape', () => {
    const read = readRecoveryCodes({ recoveryCodes: codes })
    expect(read).toHaveLength(8)
    expect(read).toEqual(codes)
    expect(() => readRecoveryCodes({ recoveryCodes: ['short'] })).toThrow(/Recovery codes/)
  })

  it('rejects a response that omits the codes', () => {
    expect(() => readRecoveryCodes({ accessToken: 'access' })).toThrow(/Recovery codes/)
  })
})
