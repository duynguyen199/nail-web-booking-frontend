import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { authErrorMessage } from '../api'
import { useAuth } from '../context'
import { afterSignIn, paths } from '../config'
import { hasErrors, validateSignIn, type SignInFields } from '../validation'
import { AuthenticatorQr } from '../AuthenticatorQr'
import { RecoveryCodes } from '../RecoveryCodes'
import { isAuthenticatorOrRecoveryCode } from '../recovery'
import { AuthCard, AuthShell, FormAlert, SubmitButton, TextField, TextLink } from '../ui'

export function SignInPage() {
  const auth = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: unknown } | null)?.from
  const [fields, setFields] = useState<SignInFields>({ username: '', password: '' })
  const [touched, setTouched] = useState<Partial<Record<keyof SignInFields, boolean>>>({})
  const [submitted, setSubmitted] = useState(false)
  const [pending, setPending] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [challenge, setChallenge] = useState<
    | { purpose: 'verify'; mfaToken: string }
    | { purpose: 'enable'; mfaToken: string; secret: string; otpauthUrl: string }
    | null
  >(null)
  const [code, setCode] = useState('')
  const [codeSubmitted, setCodeSubmitted] = useState(false)
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null)

  if (recoveryCodes) {
    return (
      <AuthShell>
        <AuthCard title="Save your recovery codes" lede="Write these down or download them before you leave this page.">
          <RecoveryCodes
            codes={recoveryCodes}
            onAcknowledge={() => {
              setRecoveryCodes(null)
              if (auth.user) navigate(afterSignIn(auth.user.role, from), { replace: true })
            }}
          />
        </AuthCard>
      </AuthShell>
    )
  }

  if (auth.user) return <Navigate to={afterSignIn(auth.user.role, from)} replace />

  const errors = validateSignIn(fields)
  const visible = (key: keyof SignInFields) => (submitted || touched[key] ? errors[key] : undefined)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitted(true)
    setFormError(null)
    if (hasErrors(errors)) return
    setPending(true)
    try {
      const outcome = await auth.signIn(fields.username.trim(), fields.password)
      if (outcome.type === 'challenge') {
        setChallenge({ purpose: 'verify', mfaToken: outcome.mfaToken })
        setCode('')
        setCodeSubmitted(false)
        return
      }
      if (outcome.type === 'setup') {
        setChallenge({
          purpose: 'enable',
          mfaToken: outcome.mfaToken,
          secret: outcome.secret,
          otpauthUrl: outcome.otpauthUrl,
        })
        setCode('')
        setCodeSubmitted(false)
        return
      }
      navigate(afterSignIn(outcome.session.user.role, from), { replace: true })
    } catch (error) {
      setFormError(authErrorMessage(error, 'Sign-in failed. Try again.'))
    } finally {
      setPending(false)
    }
  }

  async function onCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!challenge) return
    setCodeSubmitted(true)
    setFormError(null)
    if (!isAuthenticatorOrRecoveryCode(code)) return
    setPending(true)
    try {
      if (challenge.purpose === 'verify') {
        const user = await auth.verifyMfa(challenge.mfaToken, code.trim())
        navigate(afterSignIn(user.role, from), { replace: true })
        return
      }
      const enrolled = await auth.enableMfa(challenge.mfaToken, code.trim())
      setRecoveryCodes(enrolled.recoveryCodes)
    } catch (error) {
      setFormError(authErrorMessage(error, 'That code did not sign you in.'))
    } finally {
      setPending(false)
    }
  }

  if (challenge) {
    return (
      <AuthShell>
        <AuthCard
          title={challenge.purpose === 'enable' ? 'Set up your authenticator' : 'Enter your authenticator code'}
          lede={
            challenge.purpose === 'enable'
              ? 'Add this account to your authenticator app, then enter the 6-digit code.'
              : 'Enter the 6-digit authenticator code, or one unused recovery code.'
          }
        >
          <form onSubmit={onCode} noValidate>
            <FormAlert message={formError} />
            {challenge.purpose === 'enable' ? (
              <div className="mb-4">
                <AuthenticatorQr url={challenge.otpauthUrl} />
                <p className="mt-3 text-sm leading-5 text-[#6d5b55]">If you cannot scan the image, enter this key instead.</p>
                <p className="mt-2 break-all rounded-2xl bg-[#f3ebe4] px-3 py-3 font-mono text-sm">{challenge.secret}</p>
              </div>
            ) : null}
            <label className="block text-sm font-semibold" htmlFor="mfa-signin-code">
              {challenge.purpose === 'enable' ? '6-digit code' : 'Authenticator or recovery code'}
              <input
                id="mfa-signin-code"
                inputMode={challenge.purpose === 'enable' ? 'numeric' : 'text'}
                autoComplete="one-time-code"
                value={code}
                onChange={(event) =>
                  setCode(
                    challenge.purpose === 'enable'
                      ? event.target.value.replace(/\D/g, '').slice(0, 6)
                      : event.target.value.toUpperCase().slice(0, 11),
                  )
                }
                className="mt-1 min-h-12 w-full rounded-2xl border border-[#e4d3cc] bg-white px-4 tracking-[0.2em]"
              />
            </label>
            {codeSubmitted && !isAuthenticatorOrRecoveryCode(code) ? (
              <p className="mt-1 text-sm text-[#6e2c3a]">Enter the 6-digit code or a recovery code.</p>
            ) : null}
            <SubmitButton pending={pending} label="Continue" pendingLabel="Checking…" />
          </form>
          <p className="mt-4 text-sm leading-6 text-[#6d5b55]">
            <button
              type="button"
              className="font-semibold text-[#6e2c3a] underline"
              onClick={() => {
                setChallenge(null)
                setCode('')
                setCodeSubmitted(false)
                setFormError(null)
              }}
            >
              Start over
            </button>
          </p>
        </AuthCard>
      </AuthShell>
    )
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
