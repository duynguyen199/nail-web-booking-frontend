export type BookingDraft = {
  startAt: string
  confirmed: boolean
  step: 'service' | 'date' | 'time' | 'review'
}

export type BookingDraftAfterError = BookingDraft & { error: string }

const slotConflicts = new Set([
  'This time is already booked',
  'The technician is not available on this date',
  'Appointment times outside working hours',
])

export function createSubmitGate() {
  let phase: 'idle' | 'sending' | 'saved' = 'idle'
  return {
    start() {
      if (phase !== 'idle') return false
      phase = 'sending'
      return true
    },
    succeed() {
      phase = 'saved'
    },
    fail() {
      if (phase === 'sending') phase = 'idle'
    },
  }
}

export function requestButtonLabel(pending: boolean): string {
  return pending ? 'Requesting…' : 'Request appointment'
}

export function chosenSlot(startAt: string, slots: Array<{ startAt: string }>): string {
  return slots.some((slot) => slot.startAt === startAt) ? startAt : ''
}

export function slotConflict(status: number | null, message: string): boolean {
  return status === 409 || slotConflicts.has(message)
}

export function applyBookingError(draft: BookingDraft, status: number | null, message: string): BookingDraftAfterError {
  if (slotConflict(status, message)) {
    return { startAt: '', confirmed: false, step: 'time', error: message }
  }
  return { ...draft, error: message }
}
