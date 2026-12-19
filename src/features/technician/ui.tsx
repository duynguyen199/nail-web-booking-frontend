import { NavLink, Outlet } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useAuth } from '../auth/context'
import { NotificationBell } from '../notifications/center'

const font = { fontFamily: 'Nunito, ui-sans-serif, system-ui, sans-serif' }

const links = [
  { to: '/technician', label: 'Overview', end: true },
  { to: '/technician/studio', label: 'Studio', end: false },
  { to: '/technician/portfolio', label: 'Portfolio', end: false },
  { to: '/technician/shared', label: 'Shared', end: false },
  { to: '/technician/services', label: 'Services', end: false },
  { to: '/technician/calendar', label: 'Calendar', end: false },
  { to: '/technician/profile', label: 'Profile', end: false },
]

export function TechnicianLayout() {
  const { logout } = useAuth()
  return (
    <div className="min-h-dvh bg-[#f3ebe4] text-[#2c211c]" style={font}>
      <header className="mx-auto flex w-full max-w-[32rem] md:max-w-[40rem] lg:max-w-[56rem] items-center justify-between px-4 py-4">
        <p className="text-lg font-bold text-[#6e2c3a]">Your studio</p>
        <div className="flex items-center gap-1">
          <NotificationBell />
        <button
          type="button"
          onClick={() => {
            void logout()
          }}
          className="min-h-11 rounded-full px-3 text-sm font-semibold text-[#6e2c3a]"
        >
          Sign out
        </button>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[32rem] md:max-w-[40rem] lg:max-w-[56rem] px-4 pb-[calc(7rem+env(safe-area-inset-bottom))]">
        <Outlet />
      </main>
      <nav className="fixed inset-x-0 bottom-0 border-t border-[#e4d3cc] bg-[#fffaf7] pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex w-full max-w-[32rem] md:max-w-[40rem] lg:max-w-[56rem] overflow-x-auto">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) =>
                `flex min-h-14 shrink-0 items-center justify-center px-4 text-sm font-semibold ${
                  isActive ? 'text-[#6e2c3a]' : 'text-[#6d5b55]'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}

export function Panel({ title, lede, children }: { title: string; lede?: string; children?: ReactNode }) {
  return (
    <section>
      <h1 className="text-2xl font-bold text-[#6e2c3a]">{title}</h1>
      {lede ? <p className="mt-2 text-base leading-6 text-[#6d5b55]">{lede}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  )
}

export function Notice({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="rounded-2xl bg-[#f4e4e6] px-4 py-3 text-sm leading-5 text-[#6e2c3a]">
      {children}
    </p>
  )
}

export function Alert({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p role="alert" className="mb-3 rounded-2xl bg-[#f4e4e6] px-4 py-3 text-sm leading-5 text-[#6e2c3a]">
      {message}
    </p>
  )
}

export function PrimaryButton({
  children,
  pending,
  type = 'button',
  onClick,
}: {
  children: ReactNode
  pending?: boolean
  type?: 'button' | 'submit'
  onClick?: () => void
}) {
  return (
    <button
      type={type}
      disabled={pending}
      onClick={onClick}
      className="flex min-h-12 w-full items-center justify-center rounded-full bg-[#6e2c3a] px-4 text-base font-semibold text-[#f6f0ea] disabled:opacity-60"
    >
      {children}
    </button>
  )
}

export function ProgressBar({ ratio }: { ratio: number | null }) {
  if (ratio === null) return null
  const percent = Math.round(ratio * 100)
  return (
    <div className="mt-3">
      <div
        className="h-2 overflow-hidden rounded-full bg-[#f4e4e6]"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="h-full bg-[#6e2c3a]" style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-1 text-sm text-[#6d5b55]">{percent}% uploaded</p>
    </div>
  )
}

export const fieldClass = 'mt-1 min-h-12 w-full rounded-2xl border border-[#e4d3cc] bg-white px-4'
