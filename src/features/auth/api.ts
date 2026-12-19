import { apiBaseUrl } from './config'
import { readRefreshToken, writeRefreshToken } from './storage'
import { readRecoveryCodes } from './recovery'
import { readMfaSetup, readSignInOutcome, type SignInOutcome } from './signin'
import type { PublicUser, RegisterRequest, SessionResponse, UpdateMeRequest } from './types'

export class AuthApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'AuthApiError'
    this.status = status
  }
}

export function authErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof AuthApiError) return error.message
  return fallback
}

export type RestoreResult =
  | { ok: true; user: PublicUser }
  | { ok: false; reason: 'anonymous' | 'rejected' | 'offline'; message?: string }

type RequestOptions = {
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  json?: unknown
  token?: string | null
}

let accessToken: string | null = null
let accessExpiresAt = 0
let refreshToken = readRefreshToken()
let refreshInFlight: Promise<PublicUser> | null = null
let restoreInFlight: Promise<RestoreResult> | null = null
let epoch = 0

export function restoreSession(): Promise<RestoreResult> {
  if (!restoreInFlight) {
    restoreInFlight = runRestore().finally(() => {
      restoreInFlight = null
    })
  }
  return restoreInFlight
}

export function registerAccount(input: RegisterRequest): Promise<PublicUser> {
  return request<PublicUser>('/auth/register', { method: 'POST', json: input })
}

export async function signIn(username: string, password: string): Promise<SignInOutcome> {
  const body = await request<unknown>('/auth/signin', {
    method: 'POST',
    json: { username, password },
  })
  const outcome = asOutcome(body)
  if (outcome.type === 'session') applySession(outcome.session)
  return outcome
}

export async function verifyMfa(mfaToken: string, code: string): Promise<PublicUser> {
  const body = await request<unknown>('/auth/mfa/verify', {
    method: 'POST',
    json: { mfaToken, code },
  })
  const outcome = asOutcome(body)
  if (outcome.type !== 'session') throw new AuthApiError(401, 'That code did not sign you in.')
  return applySession(outcome.session)
}

export async function enableMfa(mfaToken: string, code: string): Promise<{ user: PublicUser; recoveryCodes: string[] }> {
  const body = await request<unknown>('/auth/mfa/enable', {
    method: 'POST',
    json: { mfaToken, code },
  })
  const outcome = asOutcome(body)
  if (outcome.type !== 'session') throw new AuthApiError(401, 'That code did not turn on your authenticator.')
  let recoveryCodes: string[]
  try {
    recoveryCodes = readRecoveryCodes(body)
  } catch (error) {
    throw new AuthApiError(502, error instanceof Error ? error.message : 'Recovery codes were not returned.')
  }
  return { user: applySession(outcome.session), recoveryCodes }
}

export async function regenerateRecoveryCodes(password: string, code: string): Promise<string[]> {
  const body = await authorized<unknown>('/auth/mfa/recovery-codes', {
    method: 'POST',
    json: { password, code },
  })
  try {
    return readRecoveryCodes(body)
  } catch (error) {
    throw new AuthApiError(502, error instanceof Error ? error.message : 'Recovery codes were not returned.')
  }
}

export async function beginMfaSetup(): Promise<{ mfaToken: string; secret: string; otpauthUrl: string }> {
  const body = await authorized<unknown>('/auth/mfa/setup', { method: 'POST' })
  try {
    return readMfaSetup(body)
  } catch (error) {
    throw new AuthApiError(502, error instanceof Error ? error.message : 'The authenticator setup could not be started.')
  }
}

export async function disableMfa(password: string, code: string): Promise<void> {
  await authorized<unknown>('/auth/mfa/disable', { method: 'POST', json: { password, code } })
  clearSession()
}

export function verifyEmail(token: string): Promise<PublicUser> {
  return request<PublicUser>('/auth/verify-email', { method: 'POST', json: { token } })
}

export function resendVerification(email: string): Promise<void> {
  return request<void>('/auth/resend-verification', { method: 'POST', json: { email } })
}

export function forgotPassword(email: string): Promise<void> {
  return request<void>('/auth/forgot-password', { method: 'POST', json: { email } })
}

export function resetPassword(token: string, password: string): Promise<void> {
  return request<void>('/auth/reset-password', {
    method: 'POST',
    json: { token, password },
  }).then(() => {
    clearSession()
  })
}

export function updateProfile(patch: UpdateMeRequest): Promise<PublicUser> {
  return authorized<PublicUser>('/auth/me', { method: 'PATCH', json: patch })
}

export function authorizedJson<T>(
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  json?: unknown,
): Promise<T> {
  return authorized<T>(path, { method, ...(json !== undefined ? { json } : {}) })
}

export async function authorizedBlob(path: string): Promise<Blob> {
  await ensureAccess()
  const load = async () => {
    let response: Response
    try {
      response = await fetch(`${apiBaseUrl}${path}`, {
        cache: 'no-store',
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
        signal: AbortSignal.timeout(15000),
      })
    } catch {
      throw new AuthApiError(0, "We couldn't reach the server. Try again in a moment.")
    }
    if (!response.ok) {
      const text = await response.text()
      throw new AuthApiError(response.status, messageFrom(text ? parseJson(text) : null, response.status))
    }
    return response.blob()
  }
  try {
    return await load()
  } catch (error) {
    if (!(error instanceof AuthApiError) || error.status !== 401) throw error
    await refreshSession()
    return load()
  }
}

export function uploadWithProgress(
  path: string,
  file: File,
  onProgress: (ratio: number) => void,
): Promise<unknown> {
  return ensureAccess().then(
    () =>
      new Promise((resolve, reject) => {
        const send = (allowRetry: boolean) => {
          const body = new FormData()
          body.append('file', file)
          const xhr = new XMLHttpRequest()
          xhr.open('POST', `${apiBaseUrl}${path}`)
          if (accessToken) xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`)
          xhr.upload.onprogress = (event) => {
            if (event.lengthComputable) onProgress(event.loaded / event.total)
          }
          xhr.onload = () => {
            const data = xhr.responseText ? parseJson(xhr.responseText) : null
            if (xhr.status === 401 && allowRetry) {
              refreshSession().then(() => send(false)).catch(reject)
              return
            }
            if (xhr.status < 200 || xhr.status >= 300) {
              reject(new AuthApiError(xhr.status, messageFrom(data, xhr.status)))
              return
            }
            onProgress(1)
            resolve(data)
          }
          xhr.onerror = () => reject(new AuthApiError(0, "We couldn't reach the server. Try again in a moment."))
          xhr.send(body)
        }
        send(true)
      }),
  )
}

export async function currentAccessToken(): Promise<string | null> {
  try {
    await ensureAccess()
    return accessToken
  } catch {
    return null
  }
}

export async function logout(): Promise<void> {
  const token = refreshToken
  clearSession()
  if (!token) return
  try {
    await request<void>('/auth/logout', { method: 'POST', json: { refreshToken: token } })
  } catch {
    // The browser session is already gone. A network failure can leave the server token until it expires.
  }
}

export async function logoutAll(): Promise<void> {
  await authorized<void>('/auth/logout-all', { method: 'POST' })
  clearSession()
}

async function runRestore(): Promise<RestoreResult> {
  if (!refreshToken) return { ok: false, reason: 'anonymous' }
  try {
    await refreshSession()
    const user = await authorized<PublicUser>('/auth/me', { method: 'GET' })
    return { ok: true, user }
  } catch (error) {
    if (error instanceof AuthApiError && (error.status === 401 || error.status === 403)) {
      clearSession()
      return { ok: false, reason: 'rejected', message: error.message }
    }
    const message =
      error instanceof AuthApiError
        ? error.message
        : "We couldn't reach the server. Try again in a moment."
    return { ok: false, reason: 'offline', message }
  }
}

async function authorized<T>(path: string, options: RequestOptions): Promise<T> {
  await ensureAccess()
  try {
    return await request<T>(path, { ...options, token: accessToken })
  } catch (error) {
    if (!(error instanceof AuthApiError) || error.status !== 401) throw error
    await refreshSession()
    return request<T>(path, { ...options, token: accessToken })
  }
}

async function ensureAccess(): Promise<void> {
  if (accessToken && accessExpiresAt - Date.now() > 60_000) return
  await refreshSession()
}

function refreshSession(): Promise<PublicUser> {
  if (!refreshInFlight) {
    const started = epoch
    refreshInFlight = performRefresh(started).finally(() => {
      refreshInFlight = null
    })
  }
  return refreshInFlight
}

async function performRefresh(started: number): Promise<PublicUser> {
  const token = refreshToken
  if (!token) throw new AuthApiError(401, 'Sign in again.')
  const session = await request<SessionResponse>('/auth/refresh', {
    method: 'POST',
    json: { refreshToken: token },
  })
  if (started !== epoch) {
    applySession(session)
    const replacement = refreshToken
    clearSession()
    if (replacement) {
      await request<void>('/auth/logout', {
        method: 'POST',
        json: { refreshToken: replacement },
      }).catch(() => undefined)
    }
    throw new AuthApiError(401, 'Sign in again.')
  }
  return applySession(session)
}

function applySession(session: SessionResponse): PublicUser {
  accessToken = session.accessToken
  const expiresIn = Number.isFinite(session.expiresIn) ? session.expiresIn : 900
  accessExpiresAt = Date.now() + expiresIn * 1000
  refreshToken = session.refreshToken
  writeRefreshToken(session.refreshToken)
  return session.user
}

function clearSession(): void {
  epoch += 1
  accessToken = null
  accessExpiresAt = 0
  refreshToken = null
  writeRefreshToken(null)
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('nail-booking-session-ended'))
}

async function request<T>(path: string, options: RequestOptions): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      cache: 'no-store',
      method: options.method,
      headers: {
        Accept: 'application/json',
        ...(options.json !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      body: options.json !== undefined ? JSON.stringify(options.json) : undefined,
      signal: AbortSignal.timeout(15000),
    })
  } catch {
    throw new AuthApiError(0, "We couldn't reach the server. Try again in a moment.")
  }

  if (response.status === 204) return undefined as T

  const text = await response.text()
  const data = text ? parseJson(text) : null
  if (!response.ok) {
    throw new AuthApiError(response.status, messageFrom(data, response.status))
  }
  return data as T
}

function asOutcome(body: unknown): SignInOutcome {
  try {
    return readSignInOutcome(body)
  } catch (error) {
    throw new AuthApiError(502, error instanceof Error ? error.message : 'Sign-in failed. Try again.')
  }
}

function friendlyMessage(message: string): string {
  if (message === 'Account is not active') return 'This account is paused. Contact the studio if you need it reopened.'
  if (message === 'Email is not verified') return 'Verify your email before signing in.'
  if (message === 'Invalid authenticator code') return 'That code was not accepted. Check the 6 digits and try again.'
  if (message === 'Invalid authenticator token' || message === 'Invalid authenticator setup') {
    return 'That sign-in step expired. Start again.'
  }
  if (message === 'Administrators must keep MFA enabled') return 'An administrator authenticator stays on.'
  return message
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown
  } catch {
    return null
  }
}

function messageFrom(data: unknown, status: number): string {
  if (data && typeof data === 'object' && 'message' in data) {
    const message = (data as { message: unknown }).message
    if (Array.isArray(message)) {
      const text = message.filter((item) => typeof item === 'string' && item.trim()).join(' ')
      if (text) return text
    }
    if (typeof message === 'string' && message.trim()) return friendlyMessage(message.trim())
  }
  if (status === 401) return 'Check username or password'
  if (status === 403) return 'You do not have access to do that.'
  return 'Something went wrong. Try again.'
}
