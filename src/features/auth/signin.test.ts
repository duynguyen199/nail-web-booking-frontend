import { describe, expect, it } from 'vitest'
import { readMfaSetup, readSignInOutcome } from './signin'

const user = {
  id: 'user-1',
  username: 'mina',
  email: 'mina@example.com',
  phoneNumber: '+12025550123',
  role: 'CLIENT' as const,
  avatarUrl: null,
  accountStatus: 'ACTIVE' as const,
  technicianStatus: null,
  emailVerified: true,
  createdAt: '2026-12-01T15:00:00.000Z',
}

describe('readSignInOutcome', () => {
  it('accepts a normal session', () => {
    const outcome = readSignInOutcome({
      accessToken: 'access',
      refreshToken: 'refresh',
      expiresIn: 900,
      user,
    })
    expect(outcome.type).toBe('session')
  })

  it('keeps an authenticator challenge separate from a session', () => {
    expect(readSignInOutcome({ mfaRequired: true, mfaToken: 'challenge' })).toEqual({
      type: 'challenge',
      mfaToken: 'challenge',
    })
  })

  it('reads the one-time setup secret for an administrator', () => {
    expect(
      readSignInOutcome({
        mfaSetupRequired: true,
        mfaToken: 'setup',
        secret: 'BASE32SECRET',
        otpauthUrl: 'otpauth://totp/NailBooking:ada?secret=BASE32SECRET&issuer=NailBooking',
      }),
    ).toMatchObject({ type: 'setup', secret: 'BASE32SECRET' })
  })

  it('does not treat a setup payload as a signed-in session', () => {
    expect(() => readSignInOutcome({ mfaSetupRequired: true, mfaToken: 'setup' })).toThrow(/session/)
  })
})

describe('readMfaSetup', () => {
  it('requires the token, secret, and address', () => {
    expect(readMfaSetup({ mfaToken: 't', secret: 's', otpauthUrl: 'otpauth://totp/NailBooking:mina' }).secret).toBe('s')
    expect(() => readMfaSetup({ mfaToken: 't' })).toThrow(/setup/)
  })
})
