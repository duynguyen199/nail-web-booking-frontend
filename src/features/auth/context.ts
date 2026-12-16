import { createContext, useContext } from 'react'
import type { SignInOutcome } from './signin'
import type { PublicRole, PublicUser, UpdateMeRequest } from './types'

export type AuthStatus = 'loading' | 'anonymous' | 'authenticated' | 'offline'

export type AuthContextValue = {
  status: AuthStatus
  user: PublicUser | null
  notice: string | null
  clearNotice: () => void
  retrySession: () => Promise<void>
  register: (input: {
    username: string
    password: string
    email: string
    phoneNumber: string
    role: PublicRole
  }) => Promise<PublicUser>
  signIn: (username: string, password: string) => Promise<SignInOutcome>
  verifyMfa: (mfaToken: string, code: string) => Promise<PublicUser>
  enableMfa: (mfaToken: string, code: string) => Promise<{ user: PublicUser; recoveryCodes: string[] }>
  beginMfaSetup: () => Promise<{ mfaToken: string; secret: string; otpauthUrl: string }>
  regenerateRecoveryCodes: (password: string, code: string) => Promise<string[]>
  disableMfa: (password: string, code: string) => Promise<void>
  verifyEmail: (token: string) => Promise<PublicUser>
  resendVerification: (email: string) => Promise<void>
  forgotPassword: (email: string) => Promise<void>
  resetPassword: (token: string, password: string) => Promise<void>
  updateProfile: (patch: UpdateMeRequest) => Promise<PublicUser>
  logout: () => Promise<void>
  logoutAll: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used within AuthProvider')
  return value
}
