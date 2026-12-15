import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { authErrorMessage } from '../api'
import { useAuth } from '../context'
import { homePath, paths } from '../config'
import type { PublicRole } from '../types'
import { hasErrors, validateRegister, type RegisterFields } from '../validation'
import { AuthCard, AuthShell, FormAlert, SubmitButton, SuccessNote, TextField, TextLink } from '../ui'

const emptyFields: RegisterFields = {
  username: '',
  email: '',
  phoneNumber: '',
  password: '',
  confirmPassword: '',
  role: '',
}

export function RegisterPage() {
  const auth = useAuth()
  const [fields, setFields] = useState<RegisterFields>(emptyFields)
  const [touched, setTouched] = useState<Partial<Record<keyof RegisterFields, boolean>>>({})
  const [submitted, setSubmitted] = useState(false)
  const [pending, setPending] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [createdEmail, setCreatedEmail] = useState<string | null>(null)

  if (auth.user) return <Navigate to={homePath(auth.user.role)} replace />

  const errors = validateRegister(fields)
  const visible = (key: keyof RegisterFields) => (submitted || touched[key] ? errors[key] : undefined)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitted(true)
    setFormError(null)
    if (hasErrors(errors) || (fields.role !== 'CLIENT' && fields.role !== 'NAIL_TECH')) return
    setPending(true)
    try {
      const user = await auth.register({
        username: fields.username.trim(),
        email: fields.email.trim(),
        phoneNumber: fields.phoneNumber.trim(),
        password: fields.password,
        role: fields.role,
      })
      setCreatedEmail(user.email)
    } catch (error) {
      setFormError(authErrorMessage(error, 'Registration failed. Try again.'))
    } finally {
      setPending(false)
    }
  }

  return (
    <AuthShell>
      <AuthCard
        title="Create an account"
        lede="Clients and nail technicians can register here. Administrator accounts are not created from this form."
      >
        {createdEmail ? (
          <div>
            <SuccessNote>
              Check {createdEmail} for a verification link. Sign-in stays closed until that address is verified.
            </SuccessNote>
            <p className="mt-4 text-sm leading-6 text-[#6d5b55]">
              <TextLink to={paths.verifyEmail}>Enter the verification link</TextLink>
            </p>
            <p className="mt-2 text-sm leading-6 text-[#6d5b55]">
              Already verified? <TextLink to={paths.signIn}>Sign in</TextLink>
            </p>
          </div>
        ) : (
          <form onSubmit={onSubmit} noValidate>
            <FormAlert message={formError} />
            <RoleChoice
              value={fields.role}
              error={visible('role')}
              disabled={pending}
              onChange={(role) => setFields((current) => ({ ...current, role }))}
            />
            <TextField
              id="username"
              label="Username"
              value={fields.username}
              autoComplete="username"
              disabled={pending}
              hint="4 to 20 characters."
              error={visible('username')}
              onBlur={() => setTouched((current) => ({ ...current, username: true }))}
              onChange={(username) => setFields((current) => ({ ...current, username }))}
            />
            <TextField
              id="email"
              label="Email"
              type="email"
              inputMode="email"
              value={fields.email}
              autoComplete="email"
              disabled={pending}
              error={visible('email')}
              onBlur={() => setTouched((current) => ({ ...current, email: true }))}
              onChange={(email) => setFields((current) => ({ ...current, email }))}
            />
            <TextField
              id="phoneNumber"
              label="Phone"
              type="tel"
              inputMode="tel"
              value={fields.phoneNumber}
              autoComplete="tel"
              disabled={pending}
              hint="Include the country code, such as +12025550123."
              error={visible('phoneNumber')}
              onBlur={() => setTouched((current) => ({ ...current, phoneNumber: true }))}
              onChange={(phoneNumber) => setFields((current) => ({ ...current, phoneNumber }))}
            />
            <TextField
              id="password"
              label="Password"
              type="password"
              value={fields.password}
              autoComplete="new-password"
              disabled={pending}
              hint="8 to 20 characters, with upper and lower case, plus a number or symbol."
              error={visible('password')}
              onBlur={() => setTouched((current) => ({ ...current, password: true }))}
              onChange={(password) => setFields((current) => ({ ...current, password }))}
            />
            <TextField
              id="confirmPassword"
              label="Confirm password"
              type="password"
              value={fields.confirmPassword}
              autoComplete="new-password"
              disabled={pending}
              error={visible('confirmPassword')}
              onBlur={() => setTouched((current) => ({ ...current, confirmPassword: true }))}
              onChange={(confirmPassword) => setFields((current) => ({ ...current, confirmPassword }))}
            />
            <SubmitButton pending={pending} label="Create account" pendingLabel="Creating account…" />
          </form>
        )}
      </AuthCard>
    </AuthShell>
  )
}

function RoleChoice({
  value,
  error,
  disabled,
  onChange,
}: {
  value: PublicRole | ''
  error?: string
  disabled?: boolean
  onChange: (role: PublicRole) => void
}) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold text-[#2c211c]">I am a</legend>
      <div className="mt-2 grid grid-cols-1 gap-2">
        <RoleOption
          role="CLIENT"
          title="Client"
          detail="Save your details and come back to book."
          checked={value === 'CLIENT'}
          disabled={disabled}
          onChange={onChange}
        />
        <RoleOption
          role="NAIL_TECH"
          title="Nail technician"
          detail="Your public studio stays hidden until an administrator approves it."
          checked={value === 'NAIL_TECH'}
          disabled={disabled}
          onChange={onChange}
        />
      </div>
      {error ? <p className="mt-1 text-sm text-[#6e2c3a]">{error}</p> : null}
    </fieldset>
  )
}

function RoleOption({
  role,
  title,
  detail,
  checked,
  disabled,
  onChange,
}: {
  role: PublicRole
  title: string
  detail: string
  checked: boolean
  disabled?: boolean
  onChange: (role: PublicRole) => void
}) {
  return (
    <label
      className={`block min-h-12 rounded-2xl border px-4 py-3 ${
        checked ? 'border-[#6e2c3a] bg-[#f4e4e6]' : 'border-[#e4d3cc] bg-white'
      }`}
    >
      <input
        type="radio"
        name="role"
        value={role}
        checked={checked}
        disabled={disabled}
        onChange={() => onChange(role)}
        className="mr-2 accent-[#6e2c3a]"
      />
      <span className="font-semibold">{title}</span>
      <span className="mt-1 block text-sm leading-5 text-[#6d5b55]">{detail}</span>
    </label>
  )
}
