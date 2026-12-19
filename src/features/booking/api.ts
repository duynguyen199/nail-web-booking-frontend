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

export function listAppointmentReferences(appointmentId: string): Promise<StoredImage[]> {
  return authorizedJson<StoredImage[]>('GET', `/images/appointments/${encodeURIComponent(appointmentId)}`)
}

export const delayPresets = [10, 15, 30, 45, 60]
export const maxDelayMinutes = 720
export const delayWaiverMinutes = 10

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
  replacementAppointmentId?: string | null
  appointment?: {
    serviceName: string
    price: number
    durationMinutes: number
    currency: string
    status: string
    portfolioImageId: string | null
    bufferMinutes: number
  }
}

export type DelayPreviewRow = {
  appointmentId: string
  clientId: string
  clientUsername: string
  serviceName: string
  price: number
  durationMinutes: number
  currency: string
  originalStartAt: string
  originalEndAt: string
  proposedStartAt: string
  proposedEndAt: string
  delayMinutes: number
  eligible: boolean
  available: boolean
  unavailableReason: string | null
}

export type RescheduleDraft = {
  appointmentIds: string[]
  delayMinutes?: number
  proposedStartAt?: string
  reason: string
  personalizedMessage?: string
}

export function rescheduleRequestBody(input: RescheduleDraft): Record<string, unknown> {
  const note = input.personalizedMessage?.trim()
  if (input.proposedStartAt) {
    return {
      proposals: input.appointmentIds.map((appointmentId) => ({
        appointmentId,
        proposedStartAt: input.proposedStartAt,
        reason: input.reason,
        ...(note ? { personalizedMessage: note } : {}),
      })),
    }
  }
  return {
    appointmentIds: input.appointmentIds,
    delayMinutes: input.delayMinutes,
    reason: input.reason,
    ...(note ? { personalizedMessage: note } : {}),
  }
}

export function previewDelay(input: {
  delayMinutes?: number
  appointmentIds?: string[]
  proposedStartAt?: string
}): Promise<{ appointments: DelayPreviewRow[] }> {
  return authorizedJson('POST', '/appointment-reschedule/preview', input)
}

export function previewProposedTime(appointmentId: string, proposedStartAt: string): Promise<{ appointments: DelayPreviewRow[] }> {
  return previewDelay({ appointmentIds: [appointmentId], proposedStartAt })
}

export function listRescheduleRequests(status?: string): Promise<RescheduleRequest[]> {
  const query = status ? `?status=${encodeURIComponent(status)}` : ''
  return authorizedJson<RescheduleRequest[]>('GET', `/appointment-reschedule${query}`)
}

export function createRescheduleRequests(input: RescheduleDraft): Promise<RescheduleRequest[]> {
  return authorizedJson<RescheduleRequest[]>('POST', '/appointment-reschedule', rescheduleRequestBody(input))
}

export function createProposedTime(input: {
  appointmentId: string
  proposedStartAt: string
  reason: string
}): Promise<RescheduleRequest[]> {
  return createRescheduleRequests({
    appointmentIds: [input.appointmentId],
    proposedStartAt: input.proposedStartAt,
    reason: input.reason,
  })
}

export function acceptRescheduleRequest(id: string): Promise<RescheduleRequest> {
  return authorizedJson<RescheduleRequest>('POST', `/appointment-reschedule/${encodeURIComponent(id)}/accept`)
}

export function declineRescheduleRequest(id: string): Promise<RescheduleRequest> {
  return authorizedJson<RescheduleRequest>('POST', `/appointment-reschedule/${encodeURIComponent(id)}/decline`)
}

export function withdrawRescheduleRequest(id: string): Promise<RescheduleRequest> {
  return authorizedJson<RescheduleRequest>('POST', `/appointment-reschedule/${encodeURIComponent(id)}/withdraw`)
}

export function checkInAppointment(id: string): Promise<{ message: string; status: string }> {
  return authorizedJson('POST', `/appointment/${encodeURIComponent(id)}/checkin`)
}

export function getAppointmentEligibility(id: string): Promise<unknown> {
  return authorizedJson('GET', `/appointment/${encodeURIComponent(id)}/eligibility`)
}

export function laterDelayWaivesNotice(request: Pick<RescheduleRequest, 'status' | 'delayMinutes'>): boolean {
  return request.status === 'PENDING' && request.delayMinutes >= delayWaiverMinutes
}
