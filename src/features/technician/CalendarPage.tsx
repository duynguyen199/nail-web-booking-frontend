import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { authErrorMessage } from '../auth/api'
import { useAuth } from '../auth/context'
import { StatusBadge } from '../booking/status'
import { formatTime, formatWhen, shiftDate, todayInZone, zoneCaption } from '../booking/time'
import { createAvailability, listAvailability, listTechAppointments, setAvailabilityStatus, type AvailabilityBlock, type TechVisit } from './appointments'
import { getMyTechnician, saveTechnician } from './api'
import { closureFor, monthCells, readSchedule, shiftMonth, weekDates, zonedLocalToUtc, buildSchedule, type HolidayClosure, type VacationClosure } from './schedule'
import { connectNotifications } from '../reschedule/live'
import { hourSummary } from './studio'
import { Alert, Notice, Panel, PrimaryButton, fieldClass } from './ui'
import { WEEKDAYS, type TechnicianProfile, type Weekday } from './types'

type View = 'day' | 'week' | 'month'

export function CalendarPage() {
  const { user } = useAuth()
  const [profile, setProfile] = useState<TechnicianProfile | null>(null)
  const [visits, setVisits] = useState<TechVisit[]>([])
  const [blocks, setBlocks] = useState<AvailabilityBlock[]>([])
  const [cursor, setCursor] = useState('')
  const [view, setView] = useState<View>('week')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [now, setNow] = useState(() => new Date())

  async function reload() {
    const [studio, rows, availability] = await Promise.all([
      getMyTechnician(),
      listTechAppointments(),
      listAvailability().catch(() => [] as AvailabilityBlock[]),
    ])
    setProfile(studio)
    setVisits(rows)
    setBlocks(availability.filter((item) => item.techId === studio.userId || item.techId === user?.id))
    setCursor((current) => current || todayInZone(studio.timeZone || 'UTC'))
  }

  const reloadRef = useRef(reload)
  reloadRef.current = reload

  useEffect(() => {
    if (!user?.id) return
    return connectNotifications(user.id, () => {
      void reloadRef.current()
    })
  }, [user?.id])

  useEffect(() => {
    let active = true
    const techId = user?.id
    Promise.all([getMyTechnician(), listTechAppointments(), listAvailability().catch(() => [] as AvailabilityBlock[])])
      .then(([studio, rows, availability]) => {
        if (!active) return
        setProfile(studio)
        setVisits(rows)
        setBlocks(availability.filter((item) => item.techId === studio.userId || item.techId === techId))
        setCursor((current) => current || todayInZone(studio.timeZone || 'UTC'))
      })
      .catch((reason: unknown) => {
        if (active) setError(authErrorMessage(reason, 'The calendar could not be loaded.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [user?.id])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  const zone = profile?.timeZone || 'UTC'
  const today = todayInZone(zone, now)
  const schedule = readSchedule(profile?.workingHours)
  const dates = view === 'day' ? [cursor] : view === 'week' ? weekDates(cursor || today) : monthCells(cursor || today)

  function move(direction: -1 | 1) {
    if (view === 'month') setCursor((current) => shiftMonth(current || today, direction))
    else setCursor((current) => shiftDate(current || today, direction * (view === 'week' ? 7 : 1)))
  }

  return (
    <Panel title="Calendar" lede={`${profile?.businessName || profile?.username || 'Your studio'} · ${zoneCaption(zone, now)}`}>
      <Alert message={error} />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Calendar view">
        {(['day', 'week', 'month'] as View[]).map((item) => (
          <button key={item} type="button" aria-pressed={view === item} onClick={() => setView(item)} className={`min-h-11 rounded-full px-4 text-sm font-semibold capitalize ${view === item ? 'bg-[#6e2c3a] text-[#f6f0ea]' : 'bg-[#fffaf7] text-[#6e2c3a]'}`}>
            {item}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => move(-1)} className="min-h-11 rounded-full border border-[#c48b93] px-4 text-sm font-semibold text-[#6e2c3a]">Previous</button>
        <button type="button" onClick={() => setCursor(today)} className="min-h-11 rounded-full border border-[#c48b93] px-4 text-sm font-semibold text-[#6e2c3a]">Today</button>
        <button type="button" onClick={() => move(1)} className="min-h-11 rounded-full border border-[#c48b93] px-4 text-sm font-semibold text-[#6e2c3a]">Next</button>
      </div>
      {cursor === today ? <p className="mt-3 text-sm font-semibold">Now {formatTime(now.toISOString(), zone)}</p> : null}
      {loading ? <div className="mt-4 h-40 animate-pulse rounded-3xl bg-[#f4e4e6]" /> : null}
      {!loading && view === 'month' ? (
        <MonthGrid dates={dates} cursor={cursor || today} today={today} zone={zone} visits={visits} onPick={(date) => { setCursor(date); setView('day') }} />
      ) : null}
      {!loading && view !== 'month' ? (
        <div className={view === 'week' ? 'mt-4 flex gap-2 overflow-x-auto pb-2 md:grid md:grid-cols-7 md:overflow-visible' : 'mt-4 grid gap-3'}>
          {dates.map((date) => (
            <DayColumn key={date} date={date} today={today} zone={zone} schedule={schedule} visits={visits} blocks={blocks} buffer={profile?.bufferMinutes ?? 0} wide={view === 'week'} />
          ))}
        </div>
      ) : null}
      {profile ? (
        <ScheduleEditor
          profile={profile}
          onSaved={async () => {
            await reload()
          }}
        />
      ) : null}
    </Panel>
  )
}

function DayColumn({
  date,
  today,
  zone,
  schedule,
  visits,
  blocks,
  buffer,
  wide,
}: {
  date: string
  today: string
  zone: string
  schedule: ReturnType<typeof readSchedule>
  visits: TechVisit[]
  blocks: AvailabilityBlock[]
  buffer: number
  wide: boolean
}) {
  const closure = closureFor(schedule, date)
  const mine = visits.filter((visit) => todayInZone(zone, new Date(visit.startAt)) === date)
  const unavailable = blocks.filter((block) => block.status !== 'AVAILABLE' && todayInZone(zone, new Date(block.startAt)) === date)
  return (
    <section className={`rounded-3xl bg-[#fffaf7] px-3 py-3 ${wide ? 'min-w-36 flex-1 md:min-w-0' : ''} ${date === today ? 'ring-2 ring-[#6e2c3a]' : ''}`}>
      <h2 className="text-sm font-bold">{date === today ? `Today, ${date}` : date}</h2>
      {closure ? <p className="mt-2 text-sm">{closure.kind === 'holiday' ? 'Closed for a holiday' : 'Away'}{closure.name ? `: ${closure.name}` : ''}.</p> : null}
      {!closure ? <p className="mt-1 text-xs text-[#6d5b55]">{hourSummary({ week: hoursToWeek(schedule.hours) }).find((line) => line.day.toLowerCase() === weekdayName(date).toLowerCase())?.label}</p> : null}
      {buffer > 0 ? <p className="mt-1 text-xs text-[#6d5b55]">{buffer} min cleaning buffer</p> : null}
      {mine.length === 0 ? <p className="mt-2 text-sm text-[#6d5b55]">No visits.</p> : null}
      <ul className="mt-2 space-y-2">
        {mine.map((visit) => (
          <li key={visit.id}>
            <Link to={`/technician/appointments/${visit.id}`} className="block rounded-2xl bg-[#f3ebe4] px-2 py-2">
              <StatusBadge status={visit.status} startAt={visit.startAt} />
              <p className="mt-1 text-sm font-semibold">{formatTime(visit.startAt, zone)}</p>
              <p className="text-xs">{visit.serviceName}</p>
            </Link>
          </li>
        ))}
      </ul>
      {unavailable.length > 0 ? (
        <ul className="mt-2 space-y-1">
          {unavailable.map((block) => (
            <li key={block.id} className="rounded-2xl bg-[#f4e4e6] px-2 py-2 text-xs">
              Unavailable {formatTime(block.startAt, zone)}–{formatTime(block.endAt, zone)} · {availabilityLabel(block.status)}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}

function MonthGrid({
  dates,
  cursor,
  today,
  zone,
  visits,
  onPick,
}: {
  dates: string[]
  cursor: string
  today: string
  zone: string
  visits: TechVisit[]
  onPick: (date: string) => void
}) {
  const month = cursor.slice(0, 7)
  return (
    <div className="mt-4 grid grid-cols-7 gap-1">
      {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((label) => (
        <p key={label} className="text-center text-xs font-semibold text-[#6d5b55]">{label}</p>
      ))}
      {dates.map((date) => {
        const count = visits.filter((visit) => todayInZone(zone, new Date(visit.startAt)) === date).length
        const inMonth = date.startsWith(month)
        return (
          <button key={date} type="button" onClick={() => onPick(date)} aria-current={date === today ? 'date' : undefined} className={`min-h-12 rounded-2xl text-sm ${date === today ? 'bg-[#6e2c3a] text-[#f6f0ea]' : 'bg-[#fffaf7]'} ${inMonth ? '' : 'opacity-50'}`}>
            <span className="block">{Number(date.slice(-2))}</span>
            {count > 0 ? <span className="block text-[10px]">{count}</span> : null}
          </button>
        )
      })}
    </div>
  )
}

function ScheduleEditor({ profile, onSaved }: { profile: TechnicianProfile; onSaved: () => Promise<void> }) {
  const stored = readSchedule(profile.workingHours)
  const [hours, setHours] = useState(stored.hours)
  const [holidays, setHolidays] = useState<HolidayClosure[]>(stored.holidays)
  const [vacations, setVacations] = useState<VacationClosure[]>(stored.vacations)
  const [holidayDate, setHolidayDate] = useState('')
  const [holidayName, setHolidayName] = useState('')
  const [awayStart, setAwayStart] = useState('')
  const [awayEnd, setAwayEnd] = useState('')
  const [awayName, setAwayName] = useState('')
  const [buffer, setBuffer] = useState(String(profile.bufferMinutes))
  const [timeZone, setTimeZone] = useState(profile.timeZone || 'UTC')
  const [blockDate, setBlockDate] = useState('')
  const [blockStart, setBlockStart] = useState('12:00')
  const [blockEnd, setBlockEnd] = useState('13:00')
  const [blockStatus, setBlockStatus] = useState<'BUSY' | 'LUNCH' | 'ON_HOLD'>('BUSY')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  async function saveSchedule() {
    const minutesValue = Number(buffer)
    if (!Number.isInteger(minutesValue) || minutesValue < 0 || minutesValue > 180) {
      setError('The cleaning buffer must be a whole number from 0 to 180.')
      return
    }
    const built = buildSchedule({ hours, timeZone: timeZone.trim(), holidays, vacations })
    if (built.error) {
      setError(built.error)
      return
    }
    setPending(true)
    setError(null)
    try {
      await saveTechnician({
        businessName: profile.businessName,
        description: profile.description,
        bio: profile.bio,
        yearOfExp: profile.yearOfExp,
        specialties: profile.specialties,
        location: profile.location,
        timeZone: timeZone.trim(),
        socialLinks: profile.socialLinks,
        bufferMinutes: minutesValue,
        workingHours: built.document,
      })
      setSaved(true)
      await onSaved()
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'The schedule could not be saved.'))
    } finally {
      setPending(false)
    }
  }

  async function addBlock() {
    if (!blockDate) return
    setPending(true)
    setError(null)
    try {
      await createAvailability({
        techId: profile.userId,
        startAt: zonedLocalToUtc(blockDate, blockStart, timeZone.trim() || 'UTC'),
        endAt: zonedLocalToUtc(blockDate, blockEnd, timeZone.trim() || 'UTC'),
        status: blockStatus,
      })
      setSaved(true)
      await onSaved()
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'That time could not be saved.'))
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="mt-6">
      <h2 className="text-lg font-bold text-[#6e2c3a]">Schedule</h2>
      <p className="mt-1 text-sm text-[#6d5b55]">Weekly hours, days off, holidays, and the cleaning buffer are what clients see when they book.</p>
      <div className="mt-3"><Alert message={error} /></div>
      {saved ? <div className="mt-3"><Notice>Saved.</Notice></div> : null}
      <label className="mt-3 block text-sm font-semibold" htmlFor="calendar-zone">
        Time zone
        <input id="calendar-zone" value={timeZone} onChange={(event) => setTimeZone(event.target.value)} className={fieldClass} />
      </label>
      <label className="mt-3 block text-sm font-semibold" htmlFor="calendar-buffer">
        Cleaning buffer in minutes
        <input id="calendar-buffer" inputMode="numeric" value={buffer} onChange={(event) => setBuffer(event.target.value)} className={fieldClass} />
      </label>
      <fieldset className="mt-4">
        <legend className="text-sm font-semibold">Weekly hours</legend>
        <p className="mt-1 text-sm text-[#6d5b55]">Leave a day blank for a day off. Use 09:00-17:00.</p>
        {WEEKDAYS.map((day) => (
          <label key={day} className="mt-2 block text-sm font-semibold" htmlFor={`cal-${day}`}>
            {day.charAt(0).toUpperCase() + day.slice(1)}
            <input id={`cal-${day}`} value={hours[day]} onChange={(event) => setHours((current) => ({ ...current, [day]: event.target.value }))} className={fieldClass} />
          </label>
        ))}
      </fieldset>
      <fieldset className="mt-4">
        <legend className="text-sm font-semibold">Holidays</legend>
        <ul className="mt-2 space-y-2">
          {holidays.map((item) => (
            <li key={item.date} className="flex items-center justify-between gap-2 text-sm">
              <span>{item.date}{item.name ? ` · ${item.name}` : ''}</span>
              <button type="button" className="min-h-11 font-semibold text-[#6e2c3a]" onClick={() => setHolidays((current) => current.filter((holiday) => holiday.date !== item.date))}>Remove</button>
            </li>
          ))}
        </ul>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <input aria-label="Holiday date" type="date" value={holidayDate} onChange={(event) => setHolidayDate(event.target.value)} className={fieldClass} />
          <input aria-label="Holiday name" value={holidayName} onChange={(event) => setHolidayName(event.target.value)} className={fieldClass} placeholder="Name" />
          <button type="button" className="min-h-12 rounded-full border border-[#c48b93] px-4 text-sm font-semibold text-[#6e2c3a]" onClick={() => {
            if (!holidayDate) return
            setHolidays((current) => [...current.filter((item) => item.date !== holidayDate), { date: holidayDate, name: holidayName }])
            setHolidayDate('')
            setHolidayName('')
          }}>Add holiday</button>
        </div>
      </fieldset>
      <fieldset className="mt-4">
        <legend className="text-sm font-semibold">Time away</legend>
        <ul className="mt-2 space-y-2">
          {vacations.map((item) => (
            <li key={`${item.startDate}-${item.endDate}`} className="flex items-center justify-between gap-2 text-sm">
              <span>{item.startDate} – {item.endDate}{item.name ? ` · ${item.name}` : ''}</span>
              <button type="button" className="min-h-11 font-semibold text-[#6e2c3a]" onClick={() => setVacations((current) => current.filter((away) => away.startDate !== item.startDate || away.endDate !== item.endDate))}>Remove</button>
            </li>
          ))}
        </ul>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <input aria-label="Away start" type="date" value={awayStart} onChange={(event) => setAwayStart(event.target.value)} className={fieldClass} />
          <input aria-label="Away end" type="date" value={awayEnd} onChange={(event) => setAwayEnd(event.target.value)} className={fieldClass} />
          <input aria-label="Away name" value={awayName} onChange={(event) => setAwayName(event.target.value)} className={fieldClass} placeholder="Name" />
        </div>
        <button type="button" className="mt-2 min-h-11 rounded-full border border-[#c48b93] px-4 text-sm font-semibold text-[#6e2c3a]" onClick={() => {
          if (!awayStart || !awayEnd) return
          setVacations((current) => [...current, { startDate: awayStart, endDate: awayEnd, name: awayName }])
          setAwayStart('')
          setAwayEnd('')
          setAwayName('')
        }}>Add time away</button>
      </fieldset>
      <div className="mt-4">
        <PrimaryButton pending={pending} onClick={() => void saveSchedule()}>{pending ? 'Saving…' : 'Save schedule'}</PrimaryButton>
      </div>
      <fieldset className="mt-6">
        <legend className="text-sm font-semibold">Unavailable time</legend>
        <p className="mt-1 text-sm text-[#6d5b55]">Busy, lunch, and on-hold periods are closed for booking. Extra open hours use the available status from the calendar list.</p>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <input aria-label="Unavailable date" type="date" value={blockDate} onChange={(event) => setBlockDate(event.target.value)} className={fieldClass} />
          <select aria-label="Unavailable kind" value={blockStatus} onChange={(event) => setBlockStatus(event.target.value as 'BUSY' | 'LUNCH' | 'ON_HOLD')} className={fieldClass}>
            <option value="BUSY">Busy</option>
            <option value="LUNCH">Lunch</option>
            <option value="ON_HOLD">On hold</option>
          </select>
          <input aria-label="Unavailable start" type="time" value={blockStart} onChange={(event) => setBlockStart(event.target.value)} className={fieldClass} />
          <input aria-label="Unavailable end" type="time" value={blockEnd} onChange={(event) => setBlockEnd(event.target.value)} className={fieldClass} />
        </div>
        <button type="button" disabled={pending} onClick={() => void addBlock()} className="mt-2 min-h-12 w-full rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a] disabled:opacity-60">
          Mark unavailable
        </button>
        <OpenBlocks profile={profile} onSaved={onSaved} />
      </fieldset>
    </div>
  )
}

function OpenBlocks({ profile, onSaved }: { profile: TechnicianProfile; onSaved: () => Promise<void> }) {
  const [rows, setRows] = useState<AvailabilityBlock[]>([])
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let active = true
    listAvailability()
      .then((items) => {
        if (active) setRows(items.filter((item) => item.techId === profile.userId && item.status !== 'AVAILABLE'))
      })
      .catch(() => {
        if (active) setRows([])
      })
    return () => {
      active = false
    }
  }, [profile.userId, profile.workingHours, profile.bufferMinutes])
  return (
    <div className="mt-3">
      <Alert message={error} />
      <ul className="space-y-2">
        {rows.map((row) => (
          <li key={row.id} className="flex items-center justify-between gap-2 rounded-2xl bg-[#fffaf7] px-3 py-2 text-sm">
            <span>{formatWhen(row.startAt, profile.timeZone || 'UTC')} · {availabilityLabel(row.status)}</span>
            <button type="button" className="min-h-11 font-semibold text-[#6e2c3a]" onClick={() => {
              void setAvailabilityStatus(row.id, 'AVAILABLE')
                .then(() => onSaved())
                .catch((reason: unknown) => setError(authErrorMessage(reason, 'That time could not be opened.')))
            }}>
              Open
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function availabilityLabel(status: string): string {
  const labels: Record<string, string> = {
    AVAILABLE: 'Open',
    BUSY: 'Busy',
    LUNCH: 'Lunch',
    ON_HOLD: 'On hold',
  }
  return labels[status] ?? status
}

function hoursToWeek(hours: Record<Weekday, string>): Record<string, string[]> {
  return Object.fromEntries(WEEKDAYS.map((day) => [day, hours[day] ? [hours[day]] : []]))
}

function weekdayName(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(Date.UTC(year, month - 1, day)).getUTCDay()]
}
