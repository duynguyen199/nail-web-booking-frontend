import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import BookingReviewPage from './features/studio/BookingReviewPage'
import StudioPage from './features/studio/StudioPage'

const LoginForm = lazy(() => import('./features/auth/page/LoginPage/LoginForm'))
const RegisterForm = lazy(() => import('./features/auth/page/RegisterPage/RegisterForm'))

function App() {
  return (
    <Suspense fallback={null}>
      <Routes>
        <Route path="/" element={<RegisterForm />} />
        <Route path="/studio/:slug/book/:designId" element={<BookingReviewPage />} />
        <Route path="/studio/:slug" element={<StudioPage />} />
        <Route path="/login" element={<LoginForm />} />
        <Route path="/register" element={<RegisterForm />} />
        <Route path="*" element={<MissingPage />} />
      </Routes>
    </Suspense>
  )
}

function MissingPage() {
  return (
    <main className="mx-auto max-w-[32rem] px-4 py-10 font-sans">
      <h1 className="text-2xl font-bold">Page not found</h1>
    </main>
  )
}

export default App
