import { useState, type FormEvent } from 'react'
import { authErrorMessage } from '../api'
import { useAuth } from '../context'
import { paths } from '../config'
import { hasErrors, validateEmail } from '../validation'
import { AuthCard, AuthShell, FormAlert, SubmitButton, SuccessNote, TextField, TextLink } from '../ui'

export function ForgotPasswordPage() {
  const auth = useAuth()
  const [email, setEmail] = useState('')
  const [emailError, setEmailError] = useState<string | undefined>(undefined)
  const [pending, setPending] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    const errors = validateEmail({ email })
    setEmailError(errors.email)
    if (hasErrors(errors)) return
    setPending(true)
    try {
      await auth.forgotPassword(email.trim())
      setSent(true)
    } catch (error) {
      setFormError(authErrorMessage(error, 'The reset email could not be sent.'))
    } finally {
      setPending(false)
    }
  }

  return (
    <AuthShell>
      <AuthCard title="Forgot password" lede="We will email a reset link if an account uses this address.">
        {sent ? (
          <SuccessNote>If an account uses that email, a reset link is on its way. The link expires after one hour.</SuccessNote>
        ) : (
          <form onSubmit={onSubmit} noValidate>
            <FormAlert message={formError} />
            <TextField
              id="email"
              label="Email"
              type="email"
              inputMode="email"
              value={email}
              autoComplete="email"
              disabled={pending}
              error={emailError}
              onChange={(value) => {
                setEmail(value)
                setEmailError(undefined)
              }}
            />
            <SubmitButton pending={pending} label="Send reset link" pendingLabel="Sending…" />
          </form>
        )}
        <p className="mt-4 text-sm leading-6 text-[#6d5b55]">
          <TextLink to={paths.signIn}>Back to sign in</TextLink>
        </p>
      </AuthCard>
    </AuthShell>
  )
}
