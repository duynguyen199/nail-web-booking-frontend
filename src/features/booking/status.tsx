import { statusBadgeLabel, statusLabel } from '../client/format'
import { requestButtonLabel } from './submit'

const tones: Record<string, string> = {
  PENDING: 'bg-[#f4e4e6] text-[#6e2c3a]',
  CONFIRMED: 'bg-[#6e2c3a] text-[#f6f0ea]',
  CHECKED_IN: 'bg-[#c48b93] text-[#2c211c]',
  COMPLETED: 'bg-[#fffaf7] text-[#2c211c] ring-1 ring-[#e4d3cc]',
  CANCELLED: 'bg-[#fffaf7] text-[#6d5b55] ring-1 ring-[#e4d3cc]',
  DENIED: 'bg-[#fffaf7] text-[#6e2c3a] ring-1 ring-[#c48b93]',
  NO_SHOW: 'bg-[#fffaf7] text-[#6d5b55] ring-1 ring-[#c48b93]',
  RESCHEDULED: 'bg-[#f4e4e6] text-[#6d5b55]',
}

export function StatusBadge({ status, startAt, now }: { status: string; startAt?: string; now?: number }) {
  const label = startAt ? statusBadgeLabel(status, startAt, now) : statusLabel(status)
  const awaiting = label === 'Awaiting completion'
  const tone = awaiting ? 'bg-[#fffaf7] text-[#6e2c3a] ring-1 ring-[#6e2c3a]' : tones[status] ?? 'bg-[#fffaf7] text-[#2c211c] ring-1 ring-[#e4d3cc]'
  return <span className={`inline-flex min-h-7 items-center rounded-full px-3 text-xs font-semibold ${tone}`}>{label}</span>
}

export function RequestAppointmentButton({
  pending,
  ready,
  onClick,
}: {
  pending: boolean
  ready: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      disabled={!ready || pending}
      aria-busy={pending}
      onClick={onClick}
      className="min-h-12 w-full rounded-full bg-[#6e2c3a] text-sm font-semibold text-[#f6f0ea] disabled:opacity-60"
    >
      {requestButtonLabel(pending)}
    </button>
  )
}
