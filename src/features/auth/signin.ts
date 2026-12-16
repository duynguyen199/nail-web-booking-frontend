import type { PublicUser, SessionResponse } from './types'

export type SignInOutcome =
  | { type: 'session'; session: SessionResponse }
  | { type: 'challenge'; mfaToken: string }
  | { type: 'setup'; mfaToken: string; secret: string; otpauthUrl: string }

export function readSignInOutcome(value: unknown): SignInOutcome {
  if (!value || typeof value !== 'object') {
    throw new Error('Sign-in did not return a session.')
  }
  const body = value as Record<string, unknown>
  if (typeof body.accessToken === 'string' && typeof body.refreshToken === 'string') {
    const user = readUser(body.user)
    const expiresIn = typeof body.expiresIn === 'number' && Number.isFinite(body.expiresIn) ? body.expiresIn : 900
    return { type: 'session', session: { accessToken: body.accessToken, refreshToken: body.refreshToken, expiresIn, user } }
  }
  const mfaToken = typeof body.mfaToken === 'string' ? body.mfaToken : ''
  if (body.mfaSetupRequired === true && mfaToken && typeof body.secret === 'string' && typeof body.otpauthUrl === 'string') {
    return { type: 'setup', mfaToken, secret: body.secret, otpauthUrl: body.otpauthUrl }
  }
  if (body.mfaRequired === true && mfaToken) {
    return { type: 'challenge', mfaToken }
  }
  throw new Error('Sign-in did not return a session.')
}

export function readUser(value: unknown): PublicUser {
  if (!value || typeof value !== 'object') throw new Error('Sign-in did not return a session.')
  const user = value as PublicUser
  if (!user.id || !user.role) throw new Error('Sign-in did not return a session.')
  return { ...user, mfaEnabled: user.mfaEnabled === true }
}

export function readMfaSetup(value: unknown): { mfaToken: string; secret: string; otpauthUrl: string } {
  if (!value || typeof value !== 'object') throw new Error('The authenticator setup could not be started.')
  const body = value as Record<string, unknown>
  if (typeof body.mfaToken !== 'string' || typeof body.secret !== 'string' || typeof body.otpauthUrl !== 'string') {
    throw new Error('The authenticator setup could not be started.')
  }
  return { mfaToken: body.mfaToken, secret: body.secret, otpauthUrl: body.otpauthUrl }
}
