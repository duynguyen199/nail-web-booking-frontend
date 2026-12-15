import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { authErrorMessage } from '../api'
import { useAuth } from '../context'
import { homePath, paths } from '../config'
import { hasErrors, validateSignIn, type SignInFields } from '../validation'
import { AuthCard, AuthShell, FormAlert, SubmitButton, TextField, TextLink } from '../ui'

export function SignInPage() {
  const auth = useAuth()
  const navigate = useNavigate()
  const [fields, setFields] = useState<SignInFields>({ username: '', password: '' })
  const [touched, setTouched] = useState<Partial<Record<keyof SignInFields, boolean>>>({})
  const [submitted, setSubmitted] = useState(false)
  const [pending, setPending] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  if (auth.user) return <Navigate to={homePath(auth.user.role)} replace />

  const errors = validateSignIn(fields)
  const visible = (key: keyof SignInFields) => (submitted || touched[key] ? errors[key] : undefined)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitted(true)
    setFormError(null)
    if (hasErrors(errors)) return
    setPending(true)
    try {
      const user = await auth.signIn(fields.username.trim(), fields.password)
      navigate(homePath(user.role), { replace: true })
    } catch (error) {
      setFormError(authErrorMessage(error, 'Sign-in failed. Try again.'))
    } finally {
      setPending(false)
    }
  }

  return (
    <AuthShell>
      <AuthCard title="Sign in" lede="Use the username or email on your account.">
        <form onSubmit={onSubmit} noValidate>
          <FormAlert message={auth.notice} />
          <FormAlert message={formError} />
          <TextField
            id="username"
            label="Username or email"
            value={fields.username}
            autoComplete="username"
            disabled={pending}
            error={visible('username')}
            onBlur={() => setTouched((current) => ({ ...current, username: true }))}
            onChange={(username) => setFields((current) => ({ ...current, username }))}
          />
          <TextField
            id="password"
            label="Password"
            type="password"
            value={fields.password}
            autoComplete="current-password"
            disabled={pending}
            error={visible('password')}
            onBlur={() => setTouched((current) => ({ ...current, password: true }))}
            onChange={(password) => setFields((current) => ({ ...current, password }))}
          />
          <SubmitButton pending={pending} label="Sign in" pendingLabel="Signing in…" />
        </form>
        <p className="mt-4 text-sm leading-6 text-[#6d5b55]">
          <TextLink to={paths.forgotPassword}>Forgot your password?</TextLink>
        </p>
        <p className="mt-2 text-sm leading-6 text-[#6d5b55]">
          Need a new verification email? <TextLink to={paths.verifyEmail}>Verify email</TextLink>
        </p>
        <p className="mt-2 text-sm leading-6 text-[#6d5b55]">
          New here? <TextLink to={paths.register}>Create an account</TextLink>
        </p>
      </AuthCard>
    </AuthShell>
  )
}
