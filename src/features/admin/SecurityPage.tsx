import { AuthenticatorPanel } from '../auth/AuthenticatorPanel'
import { Panel } from './ui'

export function SecurityPage() {
  return (
    <Panel title="Security" lede="Administrator accounts use an authenticator code.">
      <AuthenticatorPanel />
    </Panel>
  )
}
