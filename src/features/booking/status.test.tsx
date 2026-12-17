import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { RequestAppointmentButton, StatusBadge } from './status'

describe('booking status', () => {
  it('distinguishes a pending visit from a confirmed one', () => {
    const now = Date.parse('2026-12-16T14:01:00.000Z')
    const { rerender } = render(<StatusBadge status="PENDING" startAt="2026-12-16T14:00:00.000Z" now={now} />)
    expect(screen.getByText('Pending')).toBeTruthy()
    rerender(<StatusBadge status="CONFIRMED" startAt="2026-12-21T15:00:00.000Z" now={now} />)
    expect(screen.getByText('Confirmed')).toBeTruthy()
    rerender(<StatusBadge status="CONFIRMED" startAt="2026-12-16T14:00:00.000Z" now={now} />)
    expect(screen.getByText('Awaiting completion')).toBeTruthy()
    rerender(<StatusBadge status="CHECKED_IN" />)
    expect(screen.getByText('In progress')).toBeTruthy()
  })

  it('blocks a second request while the first one is sending', () => {
    const onClick = vi.fn()
    const { rerender } = render(<RequestAppointmentButton pending={false} ready onClick={onClick} />)
    fireEvent.click(screen.getByRole('button', { name: 'Request appointment' }))
    rerender(<RequestAppointmentButton pending ready onClick={onClick} />)
    const busy = screen.getByRole('button', { name: 'Requesting…' })
    expect(busy.hasAttribute('disabled')).toBe(true)
    fireEvent.click(busy)
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})
