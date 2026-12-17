import { authorizedJson } from '../auth/api'

export type TechVisit = {
  id: string
  clientId: string
  techId: string
  serviceId: string
  portfolioImageId: string | null
  serviceName: string
  price: number
  durationMinutes: number
  currency: string
  bufferMinutes: number
  startAt: string
  endAt: string
  status: string
  reason: string | null
  client?: { username?: string; email?: string }
  service?: { name?: string; price?: number; durationMinutes?: number }
}

export type AvailabilityBlock = {
  id: string
  techId: string
  startAt: string
  endAt: string
  status: 'AVAILABLE' | 'BUSY' | 'LUNCH' | 'ON_HOLD' | string
}

export function listTechAppointments(): Promise<TechVisit[]> {
  return authorizedJson<TechVisit[]>('GET', '/appointment')
}

export function acceptAppointment(id: string): Promise<TechVisit> {
  return authorizedJson<TechVisit>('PATCH', `/appointment/${encodeURIComponent(id)}/confirm`)
}

export function declineAppointment(id: string, reason: string): Promise<TechVisit> {
  return authorizedJson<TechVisit>('PATCH', `/appointment/${encodeURIComponent(id)}/deny`, { reason })
}

export function cancelTechAppointment(id: string, reason?: string): Promise<TechVisit> {
  return authorizedJson<TechVisit>('POST', `/appointment/${encodeURIComponent(id)}/cancel`, reason ? { reason } : {})
}

export function rescheduleTechAppointment(id: string, startAt: string): Promise<TechVisit> {
  return authorizedJson<TechVisit>('POST', `/appointment/${encodeURIComponent(id)}/reschedule`, { startAt })
}

export function completeAppointment(id: string): Promise<TechVisit> {
  return authorizedJson<TechVisit>('PATCH', `/appointment/${encodeURIComponent(id)}/complete`)
}

export function listAvailability(): Promise<AvailabilityBlock[]> {
  return authorizedJson<AvailabilityBlock[]>('GET', '/availability')
}

export function createAvailability(input: {
  techId: string
  startAt: string
  endAt: string
  status: 'AVAILABLE' | 'BUSY' | 'LUNCH' | 'ON_HOLD'
}): Promise<AvailabilityBlock> {
  return authorizedJson<AvailabilityBlock>('POST', '/availability', input)
}

export function setAvailabilityStatus(id: string, status: 'AVAILABLE' | 'BUSY' | 'LUNCH' | 'ON_HOLD'): Promise<AvailabilityBlock> {
  return authorizedJson<AvailabilityBlock>('PATCH', `/availability/${encodeURIComponent(id)}/status`, { status })
}
