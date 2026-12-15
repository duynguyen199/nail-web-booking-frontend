import { useEffect, type ReactNode } from 'react'

export function StudioShell({ children }: { children: ReactNode }) {
  useEffect(() => {
    const previousBackground = document.body.style.backgroundColor
    const previousMargin = document.body.style.margin
    document.body.style.backgroundColor = '#f3ebe4'
    document.body.style.margin = '0'
    return () => {
      document.body.style.backgroundColor = previousBackground
      document.body.style.margin = previousMargin
    }
  }, [])

  return (
    <div
      className="min-h-dvh bg-[#f3ebe4] text-[#2c211c]"
      style={{ fontFamily: 'Nunito, ui-sans-serif, system-ui, sans-serif' }}
    >
      <main className="mx-auto w-full max-w-[32rem] px-4 py-6">{children}</main>
    </div>
  )
}
