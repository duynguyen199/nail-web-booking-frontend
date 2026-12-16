import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

export function AuthenticatorQr({ url }: { url: string }) {
  const [src, setSrc] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    QRCode.toDataURL(url, { margin: 1, width: 220, errorCorrectionLevel: 'M' })
      .then((next) => {
        if (active) setSrc(next)
      })
      .catch(() => {
        if (active) setFailed(true)
      })
    return () => {
      active = false
    }
  }, [url])

  if (failed) return <p className="text-sm text-[#6d5b55]">The code image could not be drawn. Enter the setup key instead.</p>
  if (!src) return <p className="text-sm text-[#6d5b55]">Preparing the code image…</p>
  return <img src={src} alt="Authenticator setup code" className="h-44 w-44 rounded-2xl bg-white p-2" />
}
