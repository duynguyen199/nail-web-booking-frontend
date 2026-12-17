import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { authErrorMessage } from '../api'
import { useAuth } from '../context'
import { homePath, paths } from '../config'
import { roleLabel, technicianLabel } from '../labels'
import type { UserRole } from '../types'
import { hasErrors, validateProfile } from '../validation'
import { AuthCard, AuthShell, FormAlert, SessionLoading, SubmitButton, SuccessNote, TextField } from '../ui'

export function RequireAuth({ role, children }: { role?: UserRole; children: ReactNode }) {
  const { status, user, notice, retrySession } = useAuth()
  const location = useLocation()
  const [retrying, setRetrying] = useState(false)

  if (status === 'loading' || retrying) return <SessionLoading />
  if (status === 'offline') {
    return (
      <AuthShell>
        <AuthCard title="You're offline" lede={notice ?? "We couldn't reach the server. Try again in a moment."}>
          <button
            type="button"
            onClick={() => {
              setRetrying(true)
              void retrySession().finally(() => setRetrying(false))
            }}
            className="flex min-h-12 w-full items-center justify-center rounded-full bg-[#6e2c3a] px-4 text-base font-semibold text-[#f6f0ea]"
          >
            Try again
          </button>
        </AuthCard>
      </AuthShell>
    )
  }
  if (!user) return <Navigate to={paths.signIn} replace state={{ from: `${location.pathname}${location.search}` }} />
  if (role && user.role !== role) return <Navigate to={homePath(user.role)} replace />
  return children
}

export function AccountPage({ title, lede }: { title: string; lede: string }) {
  const auth = useAuth()
  const user = auth.user
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber ?? '')
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl ?? '')
  const [errors, setErrors] = useState<Partial<Record<'phoneNumber' | 'avatarUrl', string>>>({})
  const [pending, setPending] = useState<'save' | 'everywhere' | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (!user) return
    setPhoneNumber(user.phoneNumber)
    setAvatarUrl(user.avatarUrl ?? '')
  }, [user])

  if (!user) return null

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user) return
    setSaved(false)
    setFormError(null)
    const nextErrors = validateProfile({ phoneNumber, avatarUrl })
    setErrors(nextErrors)
    if (hasErrors(nextErrors)) return
    setPending('save')
    try {
      await auth.updateProfile({
        phoneNumber: phoneNumber.trim(),
        ...(avatarUrl.trim() ? { avatarUrl: avatarUrl.trim() } : {}),
      })
      setSaved(true)
    } catch (error) {
      setFormError(authErrorMessage(error, 'Your profile could not be saved.'))
    } finally {
      setPending(null)
    }
  }

  async function onLogoutAll() {
    setFormError(null)
    setPending('everywhere')
    try {
      await auth.logoutAll()
    } catch (error) {
      setFormError(authErrorMessage(error, 'We could not sign you out everywhere.'))
      setPending(null)
    }
  }

  return (
    <AuthShell>
      <AuthCard title={title} lede={lede}>
        <dl className="grid grid-cols-1 gap-3 text-sm">
          <Detail label="Role" value={roleLabel(user.role)} />
          <Detail label="Username" value={user.username} />
          <Detail label="Email" value={user.emailVerified ? `${user.email} · verified` : user.email} />
          {user.role === 'NAIL_TECH' ? (
            <Detail label="Studio approval" value={technicianLabel(user.technicianStatus)} />
          ) : null}
        </dl>
        {user.role === 'NAIL_TECH' && user.technicianStatus === 'PENDING' ? (
          <p className="mt-4 rounded-2xl bg-[#f4e4e6] px-4 py-3 text-sm leading-5 text-[#6e2c3a]">
            Your studio stays off the public list until an administrator approves it.
          </p>
        ) : null}
        <form onSubmit={onSubmit} noValidate className="mt-4">
          <FormAlert message={formError} />
          {saved ? (
            <div className="mb-2">
              <SuccessNote>Saved.</SuccessNote>
            </div>
          ) : null}
          <TextField
            id="phoneNumber"
            label="Phone"
            type="tel"
            inputMode="tel"
            value={phoneNumber}
            autoComplete="tel"
            disabled={pending !== null}
            error={errors.phoneNumber}
            onChange={(value) => {
              setPhoneNumber(value)
              setErrors((current) => ({ ...current, phoneNumber: undefined }))
            }}
          />
          <TextField
            id="avatarUrl"
            label="Photo URL"
            type="url"
            inputMode="url"
            value={avatarUrl}
            autoComplete="url"
            disabled={pending !== null}
            hint="Optional. Leave blank to keep the current photo. A blank field cannot remove one."
            error={errors.avatarUrl}
            onChange={(value) => {
              setAvatarUrl(value)
              setErrors((current) => ({ ...current, avatarUrl: undefined }))
            }}
          />
          <SubmitButton pending={pending === 'save'} label="Save profile" pendingLabel="Saving…" />
        </form>
        <div className="mt-6 border-t border-[#e4d3cc] pt-5">
          <h2 className="text-lg font-bold text-[#6e2c3a]">Other sessions</h2>
          <p className="mt-1 text-sm leading-5 text-[#6d5b55]">
            Sign out everywhere ends this browser and any other device still using your account.
          </p>
          <button
            type="button"
            disabled={pending !== null}
            onClick={() => {
              void onLogoutAll()
            }}
            className="mt-4 flex min-h-12 w-full items-center justify-center rounded-full border border-[#c48b93] px-4 text-base font-semibold text-[#6e2c3a] disabled:opacity-60"
          >
            {pending === 'everywhere' ? 'Signing out…' : 'Sign out everywhere'}
          </button>
        </div>
      </AuthCard>
    </AuthShell>
  )
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-[#f7efe8] px-4 py-3">
      <dt className="text-[#6d5b55]">{label}</dt>
      <dd className="mt-1 font-semibold text-[#2c211c]">{value}</dd>
    </div>
  )
}
