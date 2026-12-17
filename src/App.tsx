import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './features/auth/context'
import { paths } from './features/auth/config'
import { RequireAuth } from './features/auth/pages/AccountPage'
import { AuditPage } from './features/admin/AuditPage'
import { CatalogPage } from './features/admin/CatalogPage'
import { PeoplePage } from './features/admin/PeoplePage'
import { ReportsPage } from './features/admin/ReportsPage'
import { SecurityPage } from './features/admin/SecurityPage'
import { AdminLayout } from './features/admin/ui'
import { ClientLayout } from './features/client/ui'
import { DesignsPage } from './features/client/DesignsPage'
import { ExplorePage } from './features/client/ExplorePage'
import { InspirationPage } from './features/client/InspirationPage'
import { ProfilePage } from './features/client/ProfilePage'
import { SavedPage } from './features/client/SavedPage'
import { VisitsPage } from './features/client/VisitsPage'
import { TechnicianAccountPage } from './features/technician/AccountPage'
import { CalendarPage } from './features/technician/CalendarPage'
import { LooksPage } from './features/technician/LooksPage'
import { OverviewPage } from './features/technician/OverviewPage'
import { PricesPage } from './features/technician/PricesPage'
import { SharedPage } from './features/technician/SharedPage'
import { StudioPage as TechnicianStudioPage } from './features/technician/StudioPage'
import { TechnicianLayout } from './features/technician/ui'
import { ForgotPasswordPage } from './features/auth/pages/ForgotPasswordPage'
import { HomePage } from './features/auth/pages/HomePage'
import { RegisterPage } from './features/auth/pages/RegisterPage'
import { ResetPasswordPage } from './features/auth/pages/ResetPasswordPage'
import { SignInPage } from './features/auth/pages/SignInPage'
import { VerifyEmailPage } from './features/auth/pages/VerifyEmailPage'
import { AuthCard, AuthShell, SessionLoading } from './features/auth/ui'
import { BookPage } from './features/booking/BookPage'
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
            <ClientLayout />
          </RequireAuth>
        }
      >
        <Route index element={<ExplorePage />} />
        <Route path="technicians/:techUserId" element={<DesignsPage />} />
        <Route path="saved" element={<SavedPage />} />
        <Route path="inspiration" element={<InspirationPage />} />
        <Route path="book" element={<BookPage />} />
        <Route path="appointments" element={<VisitsPage />} />
        <Route path="appointments/:appointmentId" element={<VisitsPage />} />
        <Route path="visits" element={<Navigate to="/client/appointments" replace />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>
      <Route
        path={paths.technician}
        element={
          <RequireAuth role="NAIL_TECH">
            <TechnicianLayout />
          </RequireAuth>
        }
      >
        <Route index element={<OverviewPage />} />
        <Route path="studio" element={<TechnicianStudioPage />} />
        <Route path="portfolio" element={<LooksPage />} />
        <Route path="shared" element={<SharedPage />} />
        <Route path="looks" element={<Navigate to="/technician/portfolio" replace />} />
        <Route path="services" element={<PricesPage />} />
        <Route path="prices" element={<Navigate to="/technician/services" replace />} />
        <Route path="calendar" element={<CalendarPage />} />
        <Route path="profile" element={<TechnicianAccountPage />} />
      </Route>
      <Route
        path={paths.admin}
        element={
          <RequireAuth role="ADMIN">
            <AdminLayout />
          </RequireAuth>
        }
      >
        <Route index element={<PeoplePage />} />
        <Route path="catalog" element={<CatalogPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="audit" element={<AuditPage />} />
        <Route path="security" element={<SecurityPage />} />
      </Route>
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
