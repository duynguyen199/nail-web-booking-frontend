import { useState, type FormEvent } from 'react'
import { authErrorMessage } from './api'
import { AuthenticatorQr } from './AuthenticatorQr'
import { RecoveryCodes } from './RecoveryCodes'
import { isAuthenticatorOrRecoveryCode } from './recovery'
import { useAuth } from './context'

export function AuthenticatorPanel() {
  const auth = useAuth()
  const user = auth.user
  const [setup, setSetup] = useState<{ mfaToken: string; secret: string; otpauthUrl: string } | null>(null)
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null)

  if (!user) return null
  const required = user.role === 'ADMIN'
  const enabled = user.mfaEnabled === true

  async function startSetup() {
    setError(null)
    setNotice(null)
    setPending(true)
    try {
      setSetup(await auth.beginMfaSetup())
      setCode('')
      setSubmitted(false)
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'The authenticator setup could not be started.'))
    } finally {
      setPending(false)
    }
  }

  async function onEnable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!setup) return
    setSubmitted(true)
    setError(null)
    if (!/^\d{6}$/.test(code)) return
    setPending(true)
    try {
      const enrolled = await auth.enableMfa(setup.mfaToken, code)
      setSetup(null)
      setCode('')
      setSubmitted(false)
      setRecoveryCodes(enrolled.recoveryCodes)
      setNotice(null)
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'That code did not turn on your authenticator.'))
    } finally {
      setPending(false)
    }
  }

  async function onDisable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitted(true)
    setError(null)
    if (!isAuthenticatorOrRecoveryCode(code) || password.length < 8) return
    setPending(true)
    try {
      await auth.disableMfa(password, code)
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'The authenticator could not be turned off.'))
      setPending(false)
    }
  }

  return (
    <section className="mt-8 rounded-3xl bg-[#fffaf7] px-4 py-4">
      <h2 className="text-lg font-bold text-[#6e2c3a]">Authenticator</h2>
      <p className="mt-1 text-sm leading-5 text-[#6d5b55]">
        {required
          ? 'This account uses a 6-digit authenticator code at sign-in.'
          : 'Add a 6-digit authenticator code if you want one at sign-in. It is optional for this account.'}
      </p>
      {notice ? <p className="mt-3 text-sm text-[#6e2c3a]">{notice}</p> : null}
      {error ? <p className="mt-3 text-sm text-[#6e2c3a]">{error}</p> : null}
      {recoveryCodes ? (
        <div className="mt-4">
          <RecoveryCodes codes={recoveryCodes} onAcknowledge={() => setRecoveryCodes(null)} />
        </div>
      ) : enabled ? (
        <div>
          <p className="mt-3 text-sm leading-5">
            {required
              ? 'Your authenticator stays on. Resetting your password does not turn it off.'
              : 'Your authenticator is on. A recovery code can be used once at sign-in.'}
          </p>
          <RegenerateCodes
            onCodes={(codes) => {
              setRecoveryCodes(codes)
              setError(null)
            }}
            onError={setError}
          />
          {required ? null : (
            <form onSubmit={onDisable} className="mt-4" noValidate>
              <label className="block text-sm font-semibold" htmlFor="mfa-password">
                Password
                <input
                  id="mfa-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="mt-1 min-h-12 w-full rounded-2xl border border-[#e4d3cc] bg-white px-4"
                />
              </label>
              {submitted && password.length < 8 ? <p className="mt-1 text-sm text-[#6e2c3a]">Enter your password.</p> : null}
              <CodeField code={code} setCode={setCode} submitted={submitted} allowRecovery />
              <button
                type="submit"
                disabled={pending}
                className="mt-4 min-h-12 w-full rounded-full border border-[#c48b93] text-base font-semibold text-[#6e2c3a] disabled:opacity-60"
              >
                {pending ? 'Turning off…' : 'Turn off authenticator'}
              </button>
            </form>
          )}
        </div>
      ) : setup ? (
        <form onSubmit={onEnable} className="mt-4" noValidate>
          <AuthenticatorQr url={setup.otpauthUrl} />
          <p className="mt-3 text-sm leading-5 text-[#6d5b55]">If you cannot scan the image, enter this key in your authenticator app.</p>
          <p className="mt-2 break-all rounded-2xl bg-[#f3ebe4] px-3 py-3 font-mono text-sm">{setup.secret}</p>
          <CodeField code={code} setCode={setCode} submitted={submitted} />
          <button
            type="submit"
            disabled={pending}
            className="mt-4 min-h-12 w-full rounded-full bg-[#6e2c3a] text-base font-semibold text-[#f6f0ea] disabled:opacity-60"
          >
            {pending ? 'Checking…' : 'Turn on authenticator'}
          </button>
        </form>
      ) : (
        <button
          type="button"
          disabled={pending}
          onClick={() => void startSetup()}
          className="mt-4 min-h-12 w-full rounded-full bg-[#6e2c3a] text-base font-semibold text-[#f6f0ea] disabled:opacity-60"
        >
          {pending ? 'Starting…' : 'Set up authenticator'}
        </button>
      )}
    </section>
  )
}

function CodeField({
  code,
  setCode,
  submitted,
  allowRecovery = false,
}: {
  code: string
  setCode: (value: string) => void
  submitted: boolean
  allowRecovery?: boolean
}) {
  const valid = allowRecovery ? isAuthenticatorOrRecoveryCode(code) : /^\d{6}$/.test(code)
  return (
    <label className="mt-4 block text-sm font-semibold" htmlFor="mfa-code">
      {allowRecovery ? 'Authenticator or recovery code' : '6-digit code'}
      <input
        id="mfa-code"
        inputMode={allowRecovery ? 'text' : 'numeric'}
        autoComplete="one-time-code"
        value={code}
        onChange={(event) =>
          setCode(allowRecovery ? event.target.value.toUpperCase().slice(0, 11) : event.target.value.replace(/\D/g, '').slice(0, 6))
        }
        className="mt-1 min-h-12 w-full rounded-2xl border border-[#e4d3cc] bg-white px-4 tracking-[0.2em]"
      />
      {submitted && !valid ? (
        <span className="mt-1 block font-normal text-[#6e2c3a]">
          {allowRecovery ? 'Enter the 6-digit code or a recovery code.' : 'Enter the 6-digit code.'}
        </span>
      ) : null}
    </label>
  )
}

function RegenerateCodes({
  onCodes,
  onError,
}: {
  onCodes: (codes: string[]) => void
  onError: (message: string) => void
}) {
  const auth = useAuth()
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [pending, setPending] = useState(false)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitted(true)
    if (password.length < 8 || !isAuthenticatorOrRecoveryCode(code)) return
    setPending(true)
    try {
      onCodes(await auth.regenerateRecoveryCodes(password, code.trim()))
      setPassword('')
      setCode('')
      setSubmitted(false)
    } catch (reason: unknown) {
      onError(authErrorMessage(reason, 'New recovery codes could not be created.'))
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-4" noValidate>
      <p className="text-sm leading-5 text-[#6d5b55]">Create a new set of eight codes. The previous codes stop working.</p>
      <label className="mt-3 block text-sm font-semibold" htmlFor="recovery-password">
        Password
        <input
          id="recovery-password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="mt-1 min-h-12 w-full rounded-2xl border border-[#e4d3cc] bg-white px-4"
        />
      </label>
      <label className="mt-3 block text-sm font-semibold" htmlFor="recovery-code">
        Authenticator or recovery code
        <input
          id="recovery-code"
          value={code}
          onChange={(event) => setCode(event.target.value.toUpperCase().slice(0, 11))}
          className="mt-1 min-h-12 w-full rounded-2xl border border-[#e4d3cc] bg-white px-4"
        />
      </label>
      {submitted && (password.length < 8 || !isAuthenticatorOrRecoveryCode(code)) ? (
        <p className="mt-1 text-sm text-[#6e2c3a]">Enter your password and a current code.</p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="mt-4 min-h-12 w-full rounded-full border border-[#c48b93] text-base font-semibold text-[#6e2c3a] disabled:opacity-60"
      >
        {pending ? 'Creating…' : 'Create new recovery codes'}
      </button>
    </form>
  )
}
