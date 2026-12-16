import { AuthenticatorPanel } from '../auth/AuthenticatorPanel'
import { useAuth } from '../auth/context'
import { Panel } from './ui'

export function TechnicianAccountPage() {
  const { user } = useAuth()
  return (
    <Panel title="Profile" lede="Your sign-in details. Business photos and hours stay on Studio.">
      <p className="text-sm text-[#6d5b55]">{user?.email}</p>
      <p className="mt-1 text-sm">{user?.phoneNumber}</p>
      <AuthenticatorPanel />
    </Panel>
  )
}
