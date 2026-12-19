import { Inbox } from '../booking/Inbox'
import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/context'
import type { ReactNode } from 'react'

const font = { fontFamily: 'Nunito, ui-sans-serif, system-ui, sans-serif' }

const links = [
  { to: '/client', label: 'Explore', end: true },
  { to: '/client/saved', label: 'Saved', end: false },
  { to: '/client/inspiration', label: 'Inspiration', end: false },
  { to: '/client/appointments', label: 'Appointments', end: false },
  { to: '/client/profile', label: 'Profile', end: false },
]

export function ClientLayout() {
  const { user, logout } = useAuth()
  return (
    <div className="flex min-h-dvh flex-col bg-[#f3ebe4] text-[#2c211c]" style={font}>
      <header className="mx-auto flex w-full max-w-[32rem] md:max-w-[40rem] lg:max-w-[56rem] items-center justify-between px-4 py-4">
        <p className="text-lg font-bold text-[#6e2c3a]">Your studio</p>
        {user && <Inbox key={user.id} user={user.id} tech={false} />}
        <button
          type="button"
          onClick={() => {
            void logout()
          }}
          className="min-h-11 rounded-full px-3 text-sm font-semibold text-[#6e2c3a]"
        >
          Sign out
        </button>
      </header>
      <main className="mx-auto w-full max-w-[32rem] md:max-w-[40rem] lg:max-w-[56rem] px-4 pb-6">
        <Outlet />
      </main>
      <nav className="sticky bottom-0 mt-auto pb-[env(safe-area-inset-bottom)] border-t border-[#e4d3cc] bg-[#fffaf7]">
        <div className="mx-auto grid w-full max-w-[32rem] md:max-w-[40rem] lg:max-w-[56rem] grid-cols-[1fr_0.8fr_1.2fr_1.4fr_0.8fr]">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) =>
                `flex min-h-14 items-center justify-center px-0.5 text-center text-[11px] font-semibold sm:text-sm ${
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

export function Notice({ children, tone = 'rose' }: { children: ReactNode; tone?: 'rose' | 'plain' }) {
  return (
    <p
      role="status"
      className={`rounded-2xl px-4 py-3 text-sm leading-5 ${
        tone === 'rose' ? 'bg-[#f4e4e6] text-[#6e2c3a]' : 'bg-[#fffaf7] text-[#2c211c]'
      }`}
    >
      {children}
    </p>
  )
}

export function Alert({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p role="alert" className="rounded-2xl bg-[#f4e4e6] px-4 py-3 text-sm leading-5 text-[#6e2c3a]">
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
      <div className="h-2 overflow-hidden rounded-full bg-[#f4e4e6]" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full bg-[#6e2c3a]" style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-1 text-sm text-[#6d5b55]">{percent}% uploaded</p>
    </div>
  )
}
