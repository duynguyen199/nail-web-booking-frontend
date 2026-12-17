import { todayInZone } from '../booking/time'
import { visitBucket } from '../booking/groups'
import { weekDates } from './schedule'

export type DeskVisit = {
  id: string
  status: string
  startAt: string
  price: number
  durationMinutes: number
}

export const revenueNote = 'Estimated from completed visits. This is not a recorded payment.'

export function visitsOnDate<T extends { startAt: string }>(visits: T[], date: string, timeZone: string): T[] {
  return visits.filter((visit) => todayInZone(timeZone, new Date(visit.startAt)) === date)
}

export function bookingSummary(visits: DeskVisit[], dates: string[], timeZone: string) {
  const rows = visits.filter((visit) => dates.includes(todayInZone(timeZone, new Date(visit.startAt))))
  const completed = rows.filter((visit) => visit.status === 'COMPLETED')
  return {
    total: rows.length,
    pending: rows.filter((visit) => visit.status === 'PENDING').length,
    confirmed: rows.filter((visit) => visit.status === 'CONFIRMED').length,
    completed: completed.length,
    cancelled: rows.filter((visit) => visit.status === 'CANCELLED').length,
    estimated: completed.reduce((sum, visit) => sum + visit.price, 0),
  }
}

export function weeklySummary(visits: DeskVisit[], anchor: string, timeZone: string) {
  return bookingSummary(visits, weekDates(anchor), timeZone)
}

export function techActions(status: string) {
  return {
    accept: status === 'PENDING',
    decline: status === 'PENDING',
    complete: status === 'CONFIRMED' || status === 'CHECKED_IN',
    cancel: status === 'PENDING' || status === 'CONFIRMED',
    reschedule: status === 'PENDING',
    propose: status === 'CONFIRMED',
    checkIn: false,
  }
}

export function bookedPrice(visit: { price: number; service?: { price?: number } }): number {
  return visit.price
}

export function staleUpdate(status: number | null, message: string): boolean {
  return status === 409 || message === 'This appointment was already updated' || message === 'This time is already booked'
}

export function createActionGate() {
  let sending = false
  return {
    start() {
      if (sending) return false
      sending = true
      return true
    },
    finish() {
      sending = false
    },
  }
}

export function stillOpen(status: string): boolean {
  return visitBucket(status) !== 'completed'
}
