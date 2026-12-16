import { useEffect, useState } from 'react'

export function RecoveryCodes({ codes, onAcknowledge }: { codes: string[]; onAcknowledge: () => void }) {
  const [saved, setSaved] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const blockLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault()
    }
    window.addEventListener('beforeunload', blockLeave)
    return () => window.removeEventListener('beforeunload', blockLeave)
  }, [])

  async function copyCodes() {
    setError(null)
    try {
      await navigator.clipboard.writeText(codes.join('\n'))
      setCopied(true)
    } catch {
      setError('Copy was blocked. Download the codes or write them down.')
    }
  }

  function downloadCodes() {
    const blob = new Blob([`${codes.join('\n')}\n`], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'nail-booking-recovery-codes.txt'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div>
      <p className="text-sm leading-5 text-[#6d5b55]">
        These {codes.length} codes are shown once. Each one works a single time if you cannot use your authenticator. They are not saved in this browser.
      </p>
      <ol className="mt-3 space-y-2">
        {codes.map((code) => (
          <li key={code} className="rounded-2xl bg-[#f3ebe4] px-3 py-2 font-mono text-sm tracking-wide">
            {code}
          </li>
        ))}
      </ol>
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button type="button" onClick={() => void copyCodes()} className="min-h-11 rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a]">
          {copied ? 'Copied' : 'Copy codes'}
        </button>
        <button type="button" onClick={downloadCodes} className="min-h-11 rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a]">
          Download codes
        </button>
      </div>
      {error ? <p className="mt-2 text-sm text-[#6e2c3a]">{error}</p> : null}
      <label className="mt-4 flex min-h-11 items-start gap-3 text-sm leading-5">
        <input type="checkbox" className="mt-1 h-5 w-5" checked={saved} onChange={(event) => setSaved(event.target.checked)} />
        I have saved these codes somewhere I can find later.
      </label>
      <button
        type="button"
        disabled={!saved}
        onClick={onAcknowledge}
        className="mt-4 min-h-12 w-full rounded-full bg-[#6e2c3a] text-base font-semibold text-[#f6f0ea] disabled:opacity-60"
      >
        Continue
      </button>
    </div>
  )
}
