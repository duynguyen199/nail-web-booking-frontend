import { Route, Routes } from 'react-router-dom'
import { useAuth } from './features/auth/context'
import { paths } from './features/auth/config'
import { AccountPage, RequireAuth } from './features/auth/pages/AccountPage'
import { ForgotPasswordPage } from './features/auth/pages/ForgotPasswordPage'
import { HomePage } from './features/auth/pages/HomePage'
import { RegisterPage } from './features/auth/pages/RegisterPage'
import { ResetPasswordPage } from './features/auth/pages/ResetPasswordPage'
import { SignInPage } from './features/auth/pages/SignInPage'
import { VerifyEmailPage } from './features/auth/pages/VerifyEmailPage'
import { AuthCard, AuthShell, SessionLoading } from './features/auth/ui'
import BookingReviewPage from './features/studio/BookingReviewPage'
import StudioPage from './features/studio/StudioPage'

function App() {
  const { status } = useAuth()
  if (status === 'loading') return <SessionLoading />

  return (
    <Routes>
      <Route path={paths.home} element={<HomePage />} />
      <Route path="/studio/:slug/book/:designId" element={<BookingReviewPage />} />
      <Route path="/studio/:slug" element={<StudioPage />} />
      <Route path={paths.signIn} element={<SignInPage />} />
      <Route path={paths.register} element={<RegisterPage />} />
      <Route path={paths.verifyEmail} element={<VerifyEmailPage />} />
      <Route path={paths.forgotPassword} element={<ForgotPasswordPage />} />
      <Route path={paths.resetPassword} element={<ResetPasswordPage />} />
      <Route
        path={paths.client}
        element={
          <RequireAuth role="CLIENT">
            <AccountPage
              title="Client account"
              lede="You are signed in as a client. Booking tools come after this step. You can review your account here."
            />
          </RequireAuth>
        }
      />
      <Route
        path={paths.technician}
        element={
          <RequireAuth role="NAIL_TECH">
            <AccountPage
              title="Technician account"
              lede="You are signed in as a nail technician. Studio tools come after this step. You can review your account here."
            />
          </RequireAuth>
        }
      />
      <Route
        path={paths.admin}
        element={
          <RequireAuth role="ADMIN">
            <AccountPage
              title="Administrator account"
              lede="You are signed in as an administrator. Admin tools come after this step. You can review your account here."
            />
          </RequireAuth>
        }
      />
      <Route path="*" element={<MissingPage />} />
    </Routes>
  )
}

function MissingPage() {
  return (
    <AuthShell>
      <AuthCard title="Page not found" lede="That link does not match a page in this app." />
    </AuthShell>
  )
}

export default App
