import { authorizedJson, uploadWithProgress } from '../auth/api'
import type { StoredImage } from '../client/types'

export type SlotWindow = {
  startAt: string
  endAt: string
}

export type SlotDay = {
  techId: string
  date: string
  timeZone: string
  price: number
  durationMinutes: number
  currency: string
  bufferMinutes: number
  closed: 'holiday' | 'vacation' | null
  availableSlots: SlotWindow[]
}

export type BookedAppointment = {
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
}

export function getSlots(query: {
  techId: string
  serviceId: string
  date: string
  portfolioImageId?: string
}): Promise<SlotDay> {
  const params = new URLSearchParams({
    techId: query.techId,
    serviceId: query.serviceId,
    date: query.date,
  })
  if (query.portfolioImageId) params.set('portfolioImageId', query.portfolioImageId)
  return authorizedJson<SlotDay>('GET', `/slots?${params.toString()}`)
}

export function createAppointment(input: {
  clientId: string
  techId: string
  serviceId: string
  startAt: string
  reason?: string
  portfolioImageId?: string
}): Promise<BookedAppointment> {
  return authorizedJson<BookedAppointment>('POST', '/appointment', input)
}

export function cancelAppointment(id: string, reason?: string): Promise<BookedAppointment> {
  return authorizedJson<BookedAppointment>('POST', `/appointment/${encodeURIComponent(id)}/cancel`, reason ? { reason } : {})
}

export function rescheduleAppointment(id: string, startAt: string): Promise<BookedAppointment> {
  return authorizedJson<BookedAppointment>('POST', `/appointment/${encodeURIComponent(id)}/reschedule`, { startAt })
}

export function uploadAppointmentReference(appointmentId: string, file: File, onProgress: (ratio: number) => void): Promise<StoredImage> {
  return uploadWithProgress(`/images/appointments/${encodeURIComponent(appointmentId)}`, file, onProgress) as Promise<StoredImage>
}

export const delayPresets = [10, 15, 30, 45, 60]

export type RescheduleRequest = {
  id: string
  appointmentId: string
  technicianId: string
  clientId: string
  originalStartAt: string
  originalEndAt: string
  proposedStartAt: string
  proposedEndAt: string
  delayMinutes: number
  reason: string
  personalizedMessage: string | null
  status: string
  createdAt: string
  respondedAt: string | null
  expiresAt: string
  client?: { username?: string }
  technician?: { username?: string }
}

export type DelayPreviewRow = {
  appointmentId: string
  proposedStartAt: string | null
  proposedEndAt: string | null
  available: boolean
  unavailableReason: string | null
}

export function previewDelay(delayMinutes: number): Promise<{ delayMinutes: number; appointments: DelayPreviewRow[] }> {
  return authorizedJson('GET', `/appointment/reschedule-requests/preview?delayMinutes=${encodeURIComponent(String(delayMinutes))}`)
}

export function listRescheduleRequests(): Promise<RescheduleRequest[]> {
  return authorizedJson<RescheduleRequest[]>('GET', '/appointment/reschedule-requests')
}

export function createRescheduleRequests(input: {
  appointmentIds: string[]
  delayMinutes?: number
  proposedStartAt?: string
  reason: string
  personalizedMessage?: string
}): Promise<RescheduleRequest[]> {
  return authorizedJson<RescheduleRequest[]>('POST', '/appointment/reschedule-requests', input)
}

export function acceptRescheduleRequest(id: string): Promise<RescheduleRequest> {
  return authorizedJson<RescheduleRequest>('POST', `/appointment/reschedule-requests/${encodeURIComponent(id)}/accept`)
}

export function declineRescheduleRequest(id: string): Promise<RescheduleRequest> {
  return authorizedJson<RescheduleRequest>('POST', `/appointment/reschedule-requests/${encodeURIComponent(id)}/decline`)
}

export function withdrawRescheduleRequest(id: string): Promise<RescheduleRequest> {
  return authorizedJson<RescheduleRequest>('POST', `/appointment/reschedule-requests/${encodeURIComponent(id)}/withdraw`)
}
