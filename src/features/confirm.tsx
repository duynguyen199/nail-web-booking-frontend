import { useState, type ReactNode } from 'react'
import { ConfirmContext } from './confirmContext'

type Request = {
  title: string
  body: string
  confirmLabel: string
  resolve: (accepted: boolean) => void
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<Request | null>(null)

  function confirm(input: { title: string; body: string; confirmLabel: string }) {
    return new Promise<boolean>((resolve) => {
      setRequest({ ...input, resolve })
    })
  }

  function finish(accepted: boolean) {
    request?.resolve(accepted)
    setRequest(null)
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {request ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#2c211c]/40 p-4 sm:items-center">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            className="w-full max-w-[24rem] rounded-3xl bg-[#fffaf7] p-5 text-[#2c211c]"
            style={{ fontFamily: 'Nunito, ui-sans-serif, system-ui, sans-serif' }}
          >
            <h2 id="confirm-title" className="text-lg font-bold text-[#6e2c3a]">
              {request.title}
            </h2>
            <p className="mt-2 text-sm leading-5">{request.body}</p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => finish(true)}
                className="min-h-12 rounded-full bg-[#6e2c3a] px-4 text-base font-semibold text-[#f6f0ea]"
              >
                {request.confirmLabel}
              </button>
              <button
                type="button"
                onClick={() => finish(false)}
                className="min-h-12 rounded-full border border-[#c48b93] px-4 text-base font-semibold text-[#6e2c3a]"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </ConfirmContext.Provider>
  )
}
