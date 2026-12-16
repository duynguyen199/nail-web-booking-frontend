import { useState, type FormEvent } from 'react'
import { authErrorMessage } from './api'
import { AuthenticatorQr } from './AuthenticatorQr'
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
      await auth.enableMfa(setup.mfaToken, code)
      setSetup(null)
      setCode('')
      setSubmitted(false)
      setNotice('Your authenticator is on.')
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
    if (!/^\d{6}$/.test(code) || password.length < 8) return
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
      {enabled ? (
        required ? (
          <p className="mt-3 text-sm leading-5">Your authenticator stays on. Resetting your password does not turn it off.</p>
        ) : (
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
            <CodeField code={code} setCode={setCode} submitted={submitted} />
            <button
              type="submit"
              disabled={pending}
              className="mt-4 min-h-12 w-full rounded-full border border-[#c48b93] text-base font-semibold text-[#6e2c3a] disabled:opacity-60"
            >
              {pending ? 'Turning off…' : 'Turn off authenticator'}
            </button>
          </form>
        )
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
}: {
  code: string
  setCode: (value: string) => void
  submitted: boolean
}) {
  return (
    <label className="mt-4 block text-sm font-semibold" htmlFor="mfa-code">
      6-digit code
      <input
        id="mfa-code"
        inputMode="numeric"
        autoComplete="one-time-code"
        value={code}
        onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
        className="mt-1 min-h-12 w-full rounded-2xl border border-[#e4d3cc] bg-white px-4 tracking-[0.3em]"
      />
      {submitted && !/^\d{6}$/.test(code) ? <span className="mt-1 block font-normal text-[#6e2c3a]">Enter the 6-digit code.</span> : null}
    </label>
  )
}
