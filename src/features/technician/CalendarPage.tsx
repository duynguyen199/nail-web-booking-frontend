import { useEffect, useState } from 'react'
import { authErrorMessage } from '../auth/api'
import { useAuth } from '../auth/context'
import { getMyTechnician } from './api'
import { hourSummary } from './studio'
import { Alert, Panel } from './ui'

export function CalendarPage() {
  const { user } = useAuth()
  const [lines, setLines] = useState<Array<{ day: string; label: string }>>([])
  const [zone, setZone] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    let active = true
    getMyTechnician()
      .then((profile) => {
        if (!active) return
        setLines(hourSummary(profile.workingHours))
        setZone(profile.timeZone)
      })
      .catch((reason: unknown) => {
        if (active) setError(authErrorMessage(reason, 'Your hours could not be loaded.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [user])

  return (
    <Panel title="Calendar" lede="These hours, including holidays and the cleaning buffer, are what clients see when they book.">
      <Alert message={error} />
      {loading ? <div className="h-40 animate-pulse rounded-3xl bg-[#f4e4e6]" /> : null}
      {zone ? <p className="text-sm text-[#6d5b55]">{zone}</p> : null}
      <ul className="mt-3 space-y-2">
        {lines.map((line) => (
          <li key={line.day} className="flex items-center justify-between gap-3 rounded-2xl bg-[#fffaf7] px-4 py-3">
            <span className="font-semibold">{line.day}</span>
            <span className="text-sm text-[#6d5b55]">{line.label}</span>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
