import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  beginMfaSetup,
  disableMfa,
  enableMfa,
  forgotPassword,
  logout,
  logoutAll,
  regenerateRecoveryCodes,
  registerAccount,
  resendVerification,
  resetPassword,
  restoreSession,
  signIn,
  updateProfile,
  verifyEmail,
  verifyMfa,
} from './api'
import { AuthContext, type AuthContextValue, type AuthStatus } from './context'
import type { PublicUser } from './types'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [user, setUser] = useState<PublicUser | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const applyRestore = useCallback(async () => {
    const result = await restoreSession()
    if (result.ok) {
      setUser(result.user)
      setStatus('authenticated')
      return
    }
    setUser(null)
    if (result.reason === 'offline') {
      setStatus('offline')
      setNotice(result.message ?? "We couldn't reach the server. Try again in a moment.")
      return
    }
    setStatus('anonymous')
    if (result.reason === 'rejected' && result.message) setNotice(result.message)
  }, [])

  useEffect(() => {
    let active = true
    restoreSession().then((result) => {
      if (!active) return
      if (result.ok) {
        setUser(result.user)
        setStatus('authenticated')
        return
      }
      setUser(null)
      if (result.reason === 'offline') {
        setStatus('offline')
        setNotice(result.message ?? "We couldn't reach the server. Try again in a moment.")
        return
      }
      setStatus('anonymous')
      if (result.reason === 'rejected' && result.message) setNotice(result.message)
    })
    return () => {
      active = false
    }
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      notice,
      clearNotice: () => setNotice(null),
      retrySession: applyRestore,
      register: (input) => registerAccount(input),
      signIn: async (username, password) => {
        const outcome = await signIn(username, password)
        setNotice(null)
        if (outcome.type === 'session') {
          setUser(outcome.session.user)
          setStatus('authenticated')
        }
        return outcome
      },
      verifyMfa: async (mfaToken, code) => {
        const next = await verifyMfa(mfaToken, code)
        setNotice(null)
        setUser(next)
        setStatus('authenticated')
        return next
      },
      enableMfa: async (mfaToken, code) => {
        const next = await enableMfa(mfaToken, code)
        setNotice(null)
        setUser(next.user)
        setStatus('authenticated')
        return next
      },
      beginMfaSetup,
      regenerateRecoveryCodes,
      disableMfa: async (password, code) => {
        await disableMfa(password, code)
        setUser(null)
        setStatus('anonymous')
        setNotice('Your authenticator is off. Sign in again.')
      },
      verifyEmail,
      resendVerification,
      forgotPassword,
      resetPassword: async (token, password) => {
        await resetPassword(token, password)
        setUser(null)
        setStatus('anonymous')
      },
      updateProfile: async (patch) => {
        const next = await updateProfile(patch)
        setUser(next)
        return next
      },
      logout: async () => {
        await logout()
        setUser(null)
        setStatus('anonymous')
      },
      logoutAll: async () => {
        await logoutAll()
        setUser(null)
        setStatus('anonymous')
      },
    }),
    [applyRestore, notice, status, user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
