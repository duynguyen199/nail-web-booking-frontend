import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { authErrorMessage } from '../api'
import { useAuth } from '../context'
import { paths } from '../config'
import { hasErrors, validatePasswordReset } from '../validation'
import { AuthCard, AuthShell, FormAlert, SubmitButton, SuccessNote, TextField, TextLink } from '../ui'

export function ResetPasswordPage() {
  const auth = useAuth()
  const [params] = useSearchParams()
  const [token, setToken] = useState(params.get('token') ?? '')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [errors, setErrors] = useState<Partial<Record<'token' | 'password' | 'confirmPassword', string>>>({})
  const [pending, setPending] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    const nextErrors = validatePasswordReset({ token, password, confirmPassword })
    setErrors(nextErrors)
    if (hasErrors(nextErrors)) return
    setPending(true)
    try {
      await auth.resetPassword(token.trim(), password)
      setDone(true)
    } catch (error) {
      setFormError(authErrorMessage(error, 'That reset link could not be used.'))
    } finally {
      setPending(false)
    }
  }

  return (
    <AuthShell>
      <AuthCard
        title="Reset password"
        lede="Choose a new password. This signs you out on every device."
      >
        {done ? (
          <div>
            <SuccessNote>Your password is updated. Sign in with the new one.</SuccessNote>
            <p className="mt-4 text-sm leading-6 text-[#6d5b55]">
              <TextLink to={paths.signIn}>Sign in</TextLink>
            </p>
          </div>
        ) : (
          <form onSubmit={onSubmit} noValidate>
            <FormAlert message={formError} />
            <TextField
              id="token"
              label="Reset token"
              value={token}
              disabled={pending}
              autoComplete="one-time-code"
              error={errors.token}
              onChange={(value) => {
                setToken(value)
                setErrors((current) => ({ ...current, token: undefined }))
              }}
            />
            <TextField
              id="password"
              label="New password"
              type="password"
              value={password}
              autoComplete="new-password"
              disabled={pending}
              hint="8 to 20 characters, with upper and lower case, plus a number or symbol."
              error={errors.password}
              onChange={(value) => {
                setPassword(value)
                setErrors((current) => ({ ...current, password: undefined }))
              }}
            />
            <TextField
              id="confirmPassword"
              label="Confirm password"
              type="password"
              value={confirmPassword}
              autoComplete="new-password"
              disabled={pending}
              error={errors.confirmPassword}
              onChange={(value) => {
                setConfirmPassword(value)
                setErrors((current) => ({ ...current, confirmPassword: undefined }))
              }}
            />
            <SubmitButton pending={pending} label="Update password" pendingLabel="Updating…" />
          </form>
        )}
      </AuthCard>
    </AuthShell>
  )
}
