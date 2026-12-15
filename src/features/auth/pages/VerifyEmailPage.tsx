import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { authErrorMessage } from '../api'
import { useAuth } from '../context'
import { paths } from '../config'
import { hasErrors, validateEmail, validateToken } from '../validation'
import { AuthCard, AuthShell, FormAlert, SubmitButton, SuccessNote, TextField, TextLink } from '../ui'

export function VerifyEmailPage() {
  const auth = useAuth()
  const [params] = useSearchParams()
  const [token, setToken] = useState(params.get('token') ?? '')
  const [email, setEmail] = useState('')
  const [pending, setPending] = useState<'verify' | 'resend' | null>(null)
  const [tokenError, setTokenError] = useState<string | undefined>(undefined)
  const [emailError, setEmailError] = useState<string | undefined>(undefined)
  const [formError, setFormError] = useState<string | null>(null)
  const [verified, setVerified] = useState(false)
  const [resent, setResent] = useState(false)

  async function onVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    setResent(false)
    const errors = validateToken({ token })
    setTokenError(errors.token)
    if (hasErrors(errors)) return
    setPending('verify')
    try {
      await auth.verifyEmail(token.trim())
      setVerified(true)
    } catch (error) {
      setFormError(authErrorMessage(error, 'That verification link could not be used.'))
    } finally {
      setPending(null)
    }
  }

  async function onResend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    setResent(false)
    const errors = validateEmail({ email })
    setEmailError(errors.email)
    if (hasErrors(errors)) return
    setPending('resend')
    try {
      await auth.resendVerification(email.trim())
      setResent(true)
    } catch (error) {
      setFormError(authErrorMessage(error, 'The verification email could not be sent.'))
    } finally {
      setPending(null)
    }
  }

  return (
    <AuthShell>
      <AuthCard title="Verify email" lede="Open the link from your email, then confirm it here. The link works once.">
        {verified ? (
          <div>
            <SuccessNote>Your email is verified. You can sign in now.</SuccessNote>
            <p className="mt-4 text-sm leading-6 text-[#6d5b55]">
              <TextLink to={paths.signIn}>Sign in</TextLink>
            </p>
          </div>
        ) : (
          <form onSubmit={onVerify} noValidate>
            <FormAlert message={formError} />
            <TextField
              id="token"
              label="Verification token"
              value={token}
              disabled={pending !== null}
              autoComplete="one-time-code"
              error={tokenError}
              onChange={(value) => {
                setToken(value)
                setTokenError(undefined)
              }}
            />
            <SubmitButton
              pending={pending === 'verify'}
              label="Verify email"
              pendingLabel="Verifying…"
            />
          </form>
        )}
        <form onSubmit={onResend} noValidate className="mt-8 border-t border-[#e4d3cc] pt-6">
          <h2 className="text-lg font-bold text-[#6e2c3a]">Resend the email</h2>
          <p className="mt-1 text-sm leading-5 text-[#6d5b55]">
            If the account exists and is still unverified, we send another link. We do not say whether the address is registered.
          </p>
          {resent ? <div className="mt-4"><SuccessNote>If that address still needs verification, a new link is on its way.</SuccessNote></div> : null}
          <TextField
            id="resend-email"
            label="Email"
            type="email"
            inputMode="email"
            value={email}
            autoComplete="email"
            disabled={pending !== null}
            error={emailError}
            onChange={(value) => {
              setEmail(value)
              setEmailError(undefined)
            }}
          />
          <SubmitButton pending={pending === 'resend'} label="Resend verification" pendingLabel="Sending…" />
        </form>
      </AuthCard>
    </AuthShell>
  )
}
