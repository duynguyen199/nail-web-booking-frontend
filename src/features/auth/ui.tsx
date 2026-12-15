import { Link } from 'react-router-dom'
import { homePath, paths } from './config'
import { useAuth } from './context'
import type { ReactNode } from 'react'
const shellFont = { fontFamily: 'Nunito, ui-sans-serif, system-ui, sans-serif' }

export function AuthShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth()

  return (
    <div className="min-h-dvh bg-[#f3ebe4] text-[#2c211c]" style={shellFont}>
      <header className="mx-auto flex w-full max-w-[32rem] items-center justify-between gap-3 px-4 py-4">
        <Link to={user ? homePath(user.role) : paths.home} className="text-lg font-bold text-[#6e2c3a]">
          Nail booking
        </Link>
        {user ? (
          <button
            type="button"
            onClick={() => {
              void logout()
            }}
            className="min-h-11 rounded-full px-3 text-sm font-semibold text-[#6e2c3a]"
          >
            Sign out
          </button>
        ) : (
          <nav className="flex items-center gap-1 text-sm font-semibold">
            <Link to={paths.signIn} className="min-h-11 rounded-full px-3 py-3 text-[#6e2c3a]">
              Sign in
            </Link>
            <Link to={paths.register} className="min-h-11 rounded-full bg-[#6e2c3a] px-3 py-3 text-[#f6f0ea]">
              Register
            </Link>
          </nav>
        )}
      </header>
      <main className="mx-auto w-full max-w-[32rem] px-4 pb-10">{children}</main>
    </div>
  )
}

export function AuthCard({ title, lede, children }: { title: string; lede?: string; children?: ReactNode }) {
  return (
    <section className="rounded-3xl bg-[#fffaf7] px-5 py-6 shadow-[0_12px_32px_rgba(110,44,58,0.06)]">
      <h1 className="text-2xl font-bold text-[#6e2c3a]">{title}</h1>
      {lede ? <p className="mt-2 text-base leading-6 text-[#6d5b55]">{lede}</p> : null}
      {children ? <div className="mt-5">{children}</div> : null}
    </section>
  )
}

export function TextField({
  id,
  label,
  type = 'text',
  value,
  onChange,
  onBlur,
  error,
  hint,
  autoComplete,
  inputMode,
  disabled,
}: {
  id: string
  label: string
  type?: 'text' | 'email' | 'password' | 'tel' | 'url'
  value: string
  onChange: (value: string) => void
  onBlur?: () => void
  error?: string
  hint?: string
  autoComplete?: string
  inputMode?: 'text' | 'email' | 'tel' | 'url'
  disabled?: boolean
}) {
  const errorId = `${id}-error`
  const hintId = `${id}-hint`
  return (
    <div className="mt-4">
      <label htmlFor={id} className="block text-sm font-semibold text-[#2c211c]">
        {label}
      </label>
      <input
        id={id}
        name={id}
        type={type}
        value={value}
        disabled={disabled}
        autoComplete={autoComplete}
        inputMode={inputMode}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : hint ? hintId : undefined}
        onBlur={onBlur}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 min-h-12 w-full rounded-2xl border border-[#e4d3cc] bg-white px-4 text-base text-[#2c211c] outline-none focus:border-[#6e2c3a] disabled:opacity-60"
      />
      {hint && !error ? (
        <p id={hintId} className="mt-1 text-sm leading-5 text-[#6d5b55]">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="mt-1 text-sm leading-5 text-[#6e2c3a]">
          {error}
        </p>
      ) : null}
    </div>
  )
}

export function SubmitButton({ pending, label, pendingLabel }: { pending: boolean; label: string; pendingLabel: string }) {
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className="mt-6 flex min-h-12 w-full items-center justify-center rounded-full bg-[#6e2c3a] px-4 text-base font-semibold text-[#f6f0ea] disabled:opacity-60"
    >
      {pending ? pendingLabel : label}
    </button>
  )
}

export function FormAlert({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p role="alert" className="rounded-2xl bg-[#f4e4e6] px-4 py-3 text-sm leading-5 text-[#6e2c3a]">
      {message}
    </p>
  )
}

export function SuccessNote({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl bg-[#f7efe8] px-4 py-3 text-sm leading-5 text-[#2c211c]">{children}</p>
}

export function TextLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="font-semibold text-[#6e2c3a] underline decoration-[#c48b93] underline-offset-4">
      {children}
    </Link>
  )
}

export function SessionLoading({ message = 'Checking your session…' }: { message?: string }) {
  return (
    <div className="min-h-dvh bg-[#f3ebe4] text-[#2c211c]" style={shellFont}>
      <main className="mx-auto flex min-h-dvh w-full max-w-[32rem] items-center px-4">
        <p className="text-base text-[#6d5b55]" role="status">
          {message}
        </p>
      </main>
    </div>
  )
}
