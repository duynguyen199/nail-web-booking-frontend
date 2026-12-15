import type { TechnicianStatus, UserRole } from './types'

export function roleLabel(role: UserRole): string {
  if (role === 'NAIL_TECH') return 'Nail technician'
  if (role === 'ADMIN') return 'Administrator'
  return 'Client'
}

export function technicianLabel(status: TechnicianStatus | null): string {
  if (status === 'APPROVED') return 'Approved'
  if (status === 'REJECTED') return 'Not approved'
  if (status === 'SUSPENDED') return 'Suspended'
  if (status === 'PENDING') return 'Waiting for approval'
  return 'Not set'
}
