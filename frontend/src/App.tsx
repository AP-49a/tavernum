import { useEffect } from 'react'
import { MotionConfig } from 'framer-motion'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Cta, Eyebrow } from '@tavernum/ui/components'
import Auth from './features/auth/Auth'

const accountPages = [
  { path: '/login', mode: 'login', title: 'Log in' },
  { path: '/register', mode: 'register', title: 'Register' },
  { path: '/forgot-password', mode: 'forgot', title: 'Reset password' },
  { path: '/onboarding', mode: 'onboarding', title: 'Workspace setup' },
] as const

function AccountRoutes() {
  const { pathname } = useLocation()
  useEffect(() => {
    const page = accountPages.find(({ path }) => path === pathname.toLowerCase().replace(/\/+$/, ''))
    document.title = (page?.title ?? 'Page not found') + ' | Tavernum'
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])

  return <>
    <a className="skip-link" href="#main-content">Skip to content</a>
    <main id="main-content" tabIndex={-1}>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        {accountPages.map(({ path, mode }) => <Route key={path} path={path} element={<Auth key={mode} mode={mode} />} />)}
        <Route path="*" element={<section className="auth-main"><div className="auth-content"><Eyebrow>404</Eyebrow><h1>This page couldn’t be found.</h1><p>Return to the sign-in page to continue.</p><Cta to="/login">Back to log in</Cta></div></section>} />
      </Routes>
    </main>
  </>
}

export default function App() {
  return <BrowserRouter><MotionConfig reducedMotion="user"><AccountRoutes /></MotionConfig></BrowserRouter>
}
