import { shiftDate } from '../booking/time'
import { WEEKDAYS, type Weekday } from './types'

export type HolidayClosure = { date: string; name: string }
export type VacationClosure = { startDate: string; endDate: string; name: string }

const rangePattern = /^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/
const datePattern = /^\d{4}-\d{2}-\d{2}$/

export function readSchedule(value: unknown): {
  hours: Record<Weekday, string>
  holidays: HolidayClosure[]
  vacations: VacationClosure[]
} {
  const hours = blankHours()
  const record = objectRecord(value)
  const week = objectRecord(record?.week) ?? record
  for (const day of WEEKDAYS) {
    hours[day] = firstRange(week?.[day])
  }
  return {
    hours,
    holidays: readHolidays(record?.holidays),
    vacations: readVacations(record?.vacations),
  }
}

export function buildSchedule(input: {
  hours: Record<Weekday, string>
  timeZone: string
  holidays: HolidayClosure[]
  vacations: VacationClosure[]
}): { document: Record<string, unknown>; error: string | null } {
  const week: Record<string, Array<{ start: string; end: string }>> = {}
  for (const day of WEEKDAYS) {
    const range = input.hours[day].trim()
    if (!range) {
      week[day] = []
      continue
    }
    if (!rangePattern.test(range)) {
      return { document: {}, error: `${dayLabel(day)} needs a range like 09:00-17:00, or leave it blank for a day off.` }
    }
    const [start, end] = range.split('-')
    week[day] = [{ start, end }]
  }
  for (const holiday of input.holidays) {
    if (!datePattern.test(holiday.date)) return { document: {}, error: 'Each holiday needs a YYYY-MM-DD date.' }
  }
  for (const vacation of input.vacations) {
    if (!datePattern.test(vacation.startDate) || !datePattern.test(vacation.endDate) || vacation.startDate > vacation.endDate) {
      return { document: {}, error: 'Each time away needs a start date on or before the end date.' }
    }
  }
  return {
    document: {
      timeZone: input.timeZone,
      week,
      holidays: input.holidays.map((item) => ({ date: item.date, name: item.name.trim() || null })),
      vacations: input.vacations.map((item) => ({
        startDate: item.startDate,
        endDate: item.endDate,
        name: item.name.trim() || null,
      })),
    },
    error: null,
  }
}

export function closureFor(schedule: { holidays: HolidayClosure[]; vacations: VacationClosure[] }, date: string): { kind: 'holiday' | 'vacation'; name: string } | null {
  const holiday = schedule.holidays.find((item) => item.date === date)
  if (holiday) return { kind: 'holiday', name: holiday.name }
  const vacation = schedule.vacations.find((item) => item.startDate <= date && date <= item.endDate)
  if (vacation) return { kind: 'vacation', name: vacation.name }
  return null
}

export function startOfWeek(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  if (!year || !month || !day) return date
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay()
  return shiftDate(date, -weekday)
}

export function weekDates(anchor: string): string[] {
  const start = startOfWeek(anchor)
  return Array.from({ length: 7 }, (_, index) => shiftDate(start, index))
}

export function monthCells(anchor: string): string[] {
  const [year, month] = anchor.split('-').map(Number)
  if (!year || !month) return []
  const first = `${year}-${String(month).padStart(2, '0')}-01`
  const start = startOfWeek(first)
  return Array.from({ length: 42 }, (_, index) => shiftDate(start, index))
}

export function shiftMonth(anchor: string, amount: number): string {
  const [year, month] = anchor.split('-').map(Number)
  const next = new Date(Date.UTC(year, month - 1 + amount, 1))
  return next.toISOString().slice(0, 10)
}

export function zonedLocalToUtc(date: string, time: string, timeZone: string): string {
  const [year, month, day] = date.split('-').map(Number)
  const [hour, minute] = time.split(':').map(Number)
  let utc = Date.UTC(year, month - 1, day, hour, minute)
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date(utc))
    const read = (type: string) => Number(parts.find((part) => part.type === type)?.value)
    const shown = Date.UTC(read('year'), read('month') - 1, read('day'), read('hour'), read('minute'))
    const wanted = Date.UTC(year, month - 1, day, hour, minute)
    if (shown === wanted) break
    utc += wanted - shown
  }
  return new Date(utc).toISOString()
}

function blankHours(): Record<Weekday, string> {
  return {
    monday: '',
    tuesday: '',
    wednesday: '',
    thursday: '',
    friday: '',
    saturday: '',
    sunday: '',
  }
}

function dayLabel(day: Weekday): string {
  return day.charAt(0).toUpperCase() + day.slice(1)
}

function objectRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

function firstRange(value: unknown): string {
  if (!Array.isArray(value) || value.length === 0) return ''
  const slot = value[0]
  if (typeof slot === 'string') return slot
  if (slot && typeof slot === 'object' && 'start' in slot && 'end' in slot) {
    const start = (slot as { start?: unknown }).start
    const end = (slot as { end?: unknown }).end
    if (typeof start === 'string' && typeof end === 'string') return `${start}-${end}`
  }
  return ''
}

function readHolidays(value: unknown): HolidayClosure[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (typeof item === 'string' && datePattern.test(item)) return [{ date: item, name: '' }]
    if (item && typeof item === 'object' && 'date' in item && typeof (item as { date?: unknown }).date === 'string') {
      const date = (item as { date: string }).date
      const name = (item as { name?: unknown }).name
      if (!datePattern.test(date)) return []
      return [{ date, name: typeof name === 'string' ? name : '' }]
    }
    return []
  })
}

function readVacations(value: unknown): VacationClosure[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const startDate = (item as { startDate?: unknown }).startDate
    const endDate = (item as { endDate?: unknown }).endDate
    const name = (item as { name?: unknown }).name
    if (typeof startDate !== 'string' || typeof endDate !== 'string') return []
    return [{ startDate, endDate, name: typeof name === 'string' ? name : '' }]
  })
}
