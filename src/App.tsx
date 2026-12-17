import { lazy, Suspense, type ComponentType } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './features/auth/context'
import { paths } from './features/auth/config'
import { RequireAuth } from './features/auth/pages/AccountPage'
import { AdminLayout } from './features/admin/ui'
import { ClientLayout } from './features/client/ui'
import { TechnicianLayout } from './features/technician/ui'
import { AuthCard, AuthShell, SessionLoading } from './features/auth/ui'
import { loadPage } from './loadPage'

const HomePage = loadPage(() => import('./features/auth/pages/HomePage'), 'HomePage')
const SignInPage = loadPage(() => import('./features/auth/pages/SignInPage'), 'SignInPage')
const RegisterPage = loadPage(() => import('./features/auth/pages/RegisterPage'), 'RegisterPage')
const VerifyEmailPage = loadPage(() => import('./features/auth/pages/VerifyEmailPage'), 'VerifyEmailPage')
const ForgotPasswordPage = loadPage(() => import('./features/auth/pages/ForgotPasswordPage'), 'ForgotPasswordPage')
const ResetPasswordPage = loadPage(() => import('./features/auth/pages/ResetPasswordPage'), 'ResetPasswordPage')
const ExplorePage = loadPage(() => import('./features/client/ExplorePage'), 'ExplorePage')
const DesignsPage = loadPage(() => import('./features/client/DesignsPage'), 'DesignsPage')
const SavedPage = loadPage(() => import('./features/client/SavedPage'), 'SavedPage')
const InspirationPage = loadPage(() => import('./features/client/InspirationPage'), 'InspirationPage')
const ProfilePage = loadPage(() => import('./features/client/ProfilePage'), 'ProfilePage')
const VisitsPage = loadPage(() => import('./features/client/VisitsPage'), 'VisitsPage')
const CheckInPage = loadPage(() => import('./features/client/CheckInPage'), 'CheckInPage')
const BookPage = loadPage(() => import('./features/booking/BookPage'), 'BookPage')
const OverviewPage = loadPage(() => import('./features/technician/OverviewPage'), 'OverviewPage')
const TechnicianStudioPage = loadPage(() => import('./features/technician/StudioPage'), 'StudioPage')
const LooksPage = loadPage(() => import('./features/technician/LooksPage'), 'LooksPage')
const SharedPage = loadPage(() => import('./features/technician/SharedPage'), 'SharedPage')
const PricesPage = loadPage(() => import('./features/technician/PricesPage'), 'PricesPage')
const CalendarPage = loadPage(() => import('./features/technician/CalendarPage'), 'CalendarPage')
const TechnicianAccountPage = loadPage(() => import('./features/technician/AccountPage'), 'TechnicianAccountPage')
const PeoplePage = loadPage(() => import('./features/admin/PeoplePage'), 'PeoplePage')
const CatalogPage = loadPage(() => import('./features/admin/CatalogPage'), 'CatalogPage')
const ReportsPage = loadPage(() => import('./features/admin/ReportsPage'), 'ReportsPage')
const AuditPage = loadPage(() => import('./features/admin/AuditPage'), 'AuditPage')
const SecurityPage = loadPage(() => import('./features/admin/SecurityPage'), 'SecurityPage')
const BookingReviewPage = lazy(() => import('./features/studio/BookingReviewPage'))
const StudioPage = lazy(() => import('./features/studio/StudioPage'))

function App() {
  const { status } = useAuth()
  if (status === 'loading') return <SessionLoading />

  return (
    <Routes>
      <Route path={paths.home} element={<RoutePage page={HomePage} />} />
      <Route path="/studio/:slug/book/:designId" element={<RoutePage page={BookingReviewPage} />} />
      <Route path="/studio/:slug" element={<RoutePage page={StudioPage} />} />
      <Route
        path="/checkin/:appointmentId"
        element={
          <RequireAuth role="CLIENT">
            <ClientLayout />
          </RequireAuth>
        }
      >
        <Route index element={<RoutePage page={CheckInPage} />} />
      </Route>
      <Route path={paths.signIn} element={<RoutePage page={SignInPage} />} />
      <Route path={paths.register} element={<RoutePage page={RegisterPage} />} />
      <Route path={paths.verifyEmail} element={<RoutePage page={VerifyEmailPage} />} />
      <Route path={paths.forgotPassword} element={<RoutePage page={ForgotPasswordPage} />} />
      <Route path={paths.resetPassword} element={<RoutePage page={ResetPasswordPage} />} />
      <Route
        path={paths.client}
        element={
          <RequireAuth role="CLIENT">
            <ClientLayout />
          </RequireAuth>
        }
      >
        <Route index element={<RoutePage page={ExplorePage} />} />
        <Route path="technicians/:techUserId" element={<RoutePage page={DesignsPage} />} />
        <Route path="saved" element={<RoutePage page={SavedPage} />} />
        <Route path="inspiration" element={<RoutePage page={InspirationPage} />} />
        <Route path="book" element={<RoutePage page={BookPage} />} />
        <Route path="appointments" element={<RoutePage page={VisitsPage} />} />
        <Route path="appointments/:appointmentId" element={<RoutePage page={VisitsPage} />} />
        <Route path="visits" element={<Navigate to="/client/appointments" replace />} />
        <Route path="profile" element={<RoutePage page={ProfilePage} />} />
      </Route>
      <Route
        path={paths.technician}
        element={
          <RequireAuth role="NAIL_TECH">
            <TechnicianLayout />
          </RequireAuth>
        }
      >
        <Route index element={<RoutePage page={OverviewPage} />} />
        <Route path="appointments/:appointmentId" element={<RoutePage page={OverviewPage} />} />
        <Route path="studio" element={<RoutePage page={TechnicianStudioPage} />} />
        <Route path="portfolio" element={<RoutePage page={LooksPage} />} />
        <Route path="shared" element={<RoutePage page={SharedPage} />} />
        <Route path="looks" element={<Navigate to="/technician/portfolio" replace />} />
        <Route path="services" element={<RoutePage page={PricesPage} />} />
        <Route path="prices" element={<Navigate to="/technician/services" replace />} />
        <Route path="calendar" element={<RoutePage page={CalendarPage} />} />
        <Route path="profile" element={<RoutePage page={TechnicianAccountPage} />} />
      </Route>
      <Route
        path={paths.admin}
        element={
          <RequireAuth role="ADMIN">
            <AdminLayout />
          </RequireAuth>
        }
      >
        <Route index element={<RoutePage page={PeoplePage} />} />
        <Route path="catalog" element={<RoutePage page={CatalogPage} />} />
        <Route path="reports" element={<RoutePage page={ReportsPage} />} />
        <Route path="audit" element={<RoutePage page={AuditPage} />} />
        <Route path="security" element={<RoutePage page={SecurityPage} />} />
      </Route>
      <Route path="*" element={<MissingPage />} />
    </Routes>
  )
}

function RoutePage({ page: Page }: { page: ComponentType }) {
  return (
    <Suspense fallback={<div className="h-24 animate-pulse rounded-3xl bg-[#f4e4e6]" aria-busy="true" />}>
      <Page />
    </Suspense>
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
