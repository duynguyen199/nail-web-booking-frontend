import { Link } from 'react-router-dom'
import { Navigate } from 'react-router-dom'
import { homePath, paths } from '../config'
import { useAuth } from '../context'
import { AuthCard, AuthShell } from '../ui'

export function HomePage() {
  const { user } = useAuth()
  if (user) return <Navigate to={homePath(user.role)} replace />

  return (
    <AuthShell>
      <AuthCard
        title="Welcome"
        lede="Sign in, or create a client or nail technician account. A studio link still opens without an account."
      >
        <div className="flex flex-col gap-3">
          <Link
            to={paths.signIn}
            className="flex min-h-12 items-center justify-center rounded-full bg-[#6e2c3a] px-4 text-base font-semibold text-[#f6f0ea]"
          >
            Sign in
          </Link>
          <Link
            to={paths.register}
            className="flex min-h-12 items-center justify-center rounded-full border border-[#c48b93] bg-[#fffaf7] px-4 text-base font-semibold text-[#6e2c3a]"
          >
            Create an account
          </Link>
        </div>
      </AuthCard>
    </AuthShell>
  )
}
