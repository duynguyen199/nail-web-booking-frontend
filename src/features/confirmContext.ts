import { createContext, useContext } from 'react'

export type Confirm = (input: { title: string; body: string; confirmLabel: string }) => Promise<boolean>

export const ConfirmContext = createContext<Confirm | null>(null)

export function useConfirm(): Confirm {
  const confirm = useContext(ConfirmContext)
  if (!confirm) {
    throw new Error('Confirmation is unavailable.')
  }
  return confirm
}
