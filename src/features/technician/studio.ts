import type { TechnicianStatus, Weekday } from './types'
import { WEEKDAYS } from './types'

const rangePattern = /^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/
const zonePattern = /^[A-Za-z_+-][A-Za-z0-9_+/-]{0,63}$/
const phonePattern = /^\+?[1-9]\d{1,14}$/

export function approvalCopy(status: TechnicianStatus | null): { title: string; detail: string } {
  if (status === 'APPROVED') {
    return { title: 'Approved', detail: 'Clients can find this studio.' }
  }
  if (status === 'REJECTED') {
    return {
      title: 'Not approved',
      detail: 'An administrator did not approve this studio. You cannot approve it from here.',
    }
  }
  if (status === 'SUSPENDED') {
    return { title: 'Suspended', detail: 'Clients cannot see this studio while it is suspended.' }
  }
  return {
    title: 'Waiting for approval',
    detail: 'Clients cannot see this studio until an administrator approves it. You cannot approve it from here.',
  }
}

export function hourSummary(value: unknown): Array<{ day: string; label: string }> {
  const source = value && typeof value === 'object' && !Array.isArray(value) && 'week' in value ? (value as { week?: unknown }).week : value
  return WEEKDAYS.map((day) => ({
    day: day[0].toUpperCase() + day.slice(1),
    label: hourLabel(source, day),
  }))
}

function hourLabel(source: unknown, day: Weekday): string {
  if (!source || typeof source !== 'object' || Array.isArray(source)) return 'Not set'
  const slots = (source as Record<string, unknown>)[day]
  if (!Array.isArray(slots) || slots.length === 0) return 'Closed'
  const labels = slots
    .map((slot) => {
      if (typeof slot === 'string' && slot.trim()) return slot
      if (slot && typeof slot === 'object' && 'start' in slot && 'end' in slot) {
        const start = (slot as { start?: unknown }).start
        const end = (slot as { end?: unknown }).end
        if (typeof start === 'string' && typeof end === 'string') return `${start}–${end}`
      }
      return ''
    })
    .filter(Boolean)
  return labels.length > 0 ? labels.join(', ') : 'Closed'
}

export function readHours(value: unknown): Record<Weekday, string> {
  const hours = emptyHours()
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return hours
  const record = value as Record<string, unknown>
  for (const day of WEEKDAYS) {
    const slots = record[day]
    if (Array.isArray(slots) && typeof slots[0] === 'string') hours[day] = slots[0]
  }
  return hours
}

export function emptyHours(): Record<Weekday, string> {
  return {
    monday: '09:00-17:00',
    tuesday: '09:00-17:00',
    wednesday: '09:00-17:00',
    thursday: '09:00-17:00',
    friday: '09:00-17:00',
    saturday: '',
    sunday: '',
  }
}

export function hoursPayload(hours: Record<Weekday, string>): { hours: Record<string, string[]>; error: string | null } {
  const workingHours: Record<string, string[]> = {}
  for (const day of WEEKDAYS) {
    const range = hours[day].trim()
    if (!range) continue
    if (!rangePattern.test(range)) {
      return { hours: {}, error: `${dayLabel(day)} needs a range like 09:00-17:00, or leave it blank when you are closed.` }
    }
    workingHours[day] = [range]
  }
  return { hours: workingHours, error: null }
}

export function dayLabel(day: Weekday): string {
  return day.charAt(0).toUpperCase() + day.slice(1)
}

export function validZone(value: string): boolean {
  return zonePattern.test(value.trim())
}

export function validPhone(value: string): boolean {
  return phonePattern.test(value.trim())
}

export function validWebsite(value: string): boolean {
  if (!value.trim()) return true
  try {
    const url = new URL(value.trim())
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

export function photoFileError(file: File): string | null {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    return 'Use a JPEG, PNG, or WebP photo.'
  }
  if (file.size > 5_000_000) return 'That photo is larger than 5 MB.'
  return null
}
