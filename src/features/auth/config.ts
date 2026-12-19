import type { UserRole } from './types'

const configured = import.meta.env.VITE_API_BASE_URL?.trim()

export const apiBaseUrl = (configured ? configured : 'http://localhost:3001').replace(/\/$/, '')

export const paths = {
  home: '/',
  signIn: '/login',
  register: '/register',
  verifyEmail: '/verify-email',
  forgotPassword: '/forgot-password',
  resetPassword: '/reset-password',
  client: '/client',
  technician: '/technician',
  admin: '/admin',
} as const

export function homePath(role: UserRole): string {
  if (role === 'NAIL_TECH') return paths.technician
  if (role === 'ADMIN') return paths.admin
  return paths.client
}

export function afterSignIn(role: UserRole, from: unknown): string {
  if (role === 'NAIL_TECH' && typeof from === 'string' && /^\/technician\/appointments\/[\w-]+$/.test(from)) return from
  if (role === 'CLIENT' && typeof from === 'string' && !from.startsWith('//') && (from.startsWith('/client/') || from.startsWith('/checkin/'))) {
    return from
  }
  return homePath(role)
}
