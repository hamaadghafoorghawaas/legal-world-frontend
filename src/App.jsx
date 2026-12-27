import { useEffect, useState } from 'react'
import { ShieldAlert } from 'lucide-react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import PublicSharedItem from './pages/briefcase/PublicSharedItem'
import MainLayout from './layouts/MainLayout'
import { appRoutes } from './routes/appRoutes'
import { canAccessRoute } from './data/workspaceAccess'
import PublicInvoicePdf from './pages/billing/PublicInvoicePdf'
import PublicWebsite from './pages/PublicWebsite'
import NotFound from './pages/NotFound'
import { initializeAnalytics, subscribeAnalyticsSettings, trackPageView } from './utils/analytics'
import { SESSION_EXPIRED_EVENT } from './utils/authSession'

function App() {
  const location = useLocation()
  const navigate = useNavigate()
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState('')
  const isPublicInvoicePath = location.pathname === '/invoice/view' || location.pathname.startsWith('/invoice/view/')
  const isPublicPath = isPublicInvoicePath
    || location.pathname === '/'
    || location.pathname === '/website'
    || location.pathname === '/home'
    || location.pathname === '/blog'
    || location.pathname.startsWith('/blog/')
    || location.pathname === '/watch-guides'
    || location.pathname.startsWith('/watch-guides/')
    || location.pathname.startsWith('/website/')
    || location.pathname === '/login'
    || location.pathname === '/verify-otp'
    || location.pathname === '/signup/individual'
    || location.pathname === '/signup/law-firm'
    || location.pathname === '/pricing'
    || location.pathname === '/product'
    || location.pathname === '/solutions'
    || location.pathname === '/super-admin/login'
    || location.pathname.startsWith('/s/')
  const hasAccessToken = Boolean(window.localStorage.getItem('access_token'))

  useEffect(() => {
    if (isPublicInvoicePath) return undefined
    initializeAnalytics()
    return subscribeAnalyticsSettings(() => initializeAnalytics())
  }, [isPublicInvoicePath])

  useEffect(() => {
    if (isPublicInvoicePath) return
    trackPageView(`${location.pathname}${location.search}`)
  }, [isPublicInvoicePath, location.pathname, location.search])

  useEffect(() => {
    const resolveSuccessDialogs = () => {
      document.querySelectorAll('.action-modal-backdrop').forEach((backdrop) => {
        const modal = backdrop.querySelector('.action-modal')
        if (!modal || modal.dataset.successResolved === 'true') return

        const modalText = modal.textContent || ''
        const hasSuccessIcon = Boolean(modal.querySelector('.action-modal-icon.is-success'))
        const isSuccessDialog = hasSuccessIcon || /(?:created|saved|updated|completed|recorded|sent) successfully/i.test(modalText)
        if (!isSuccessDialog) return

        modal.dataset.successResolved = 'true'
        backdrop.dataset.successResolved = 'true'

        const destination = modal.querySelector('a.primary-button[href], a.local-action-flow.primary-button[href]')
          || modal.querySelector('a.secondary-button[href]')
        const dismiss = modal.querySelector('button[aria-label="Close"], button.close-button, button.secondary-button, button.primary-button')
        if (destination instanceof HTMLElement) destination.click()
        else if (dismiss instanceof HTMLElement) dismiss.click()
      })
    }

    resolveSuccessDialogs()
    const observer = new MutationObserver(resolveSuccessDialogs)
    observer.observe(document.body, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const handleSessionExpired = (event) => {
      const loginPath = window.location.pathname.startsWith('/super-admin')
        ? '/super-admin/login'
        : '/login'
      setSessionExpiredMessage(event.detail?.message || 'Your session has expired. Please sign in again.')
      navigate(loginPath, { replace: true, state: { from: `${window.location.pathname}${window.location.search}` } })
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired)
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired)
  }, [navigate])

  if (!isPublicPath && !hasAccessToken) {
    return <Navigate replace state={{ from: `${location.pathname}${location.search}` }} to={location.pathname.startsWith('/super-admin') ? '/super-admin/login' : '/login'} />
  }

  return (
    <>
      <Routes>
        <Route path="invoice/view" element={<PublicInvoicePdf />} />
        <Route path="invoice/view/:token" element={<PublicInvoicePdf />} />
        <Route path="s/:token" element={<PublicSharedItem />} />
        <Route path="s/folder/:token" element={<PublicSharedItem folder />} />
        <Route element={<MainLayout />}>
          <Route index element={<PublicWebsite page="home" />} />
          {appRoutes.map(({ path, element }) => (
            <Route
              key={path}
              path={path}
              element={canAccessRoute(path) ? element : <Navigate to="/dashboard" replace />}
            />
          ))}
          <Route path="*" element={hasAccessToken ? <NotFound /> : <PublicWebsite page="notFound" />} />
        </Route>
      </Routes>
      {sessionExpiredMessage && (
        <div className="action-modal-backdrop session-expired-backdrop" role="presentation">
          <section aria-modal="true" className="action-modal session-expired-modal" role="dialog">
            <div className="action-modal-heading">
              <span className="action-modal-icon is-warning"><ShieldAlert size={21} /></span>
              <div><strong>Session Expired</strong><p>{sessionExpiredMessage}</p></div>
            </div>
            <div className="action-modal-actions">
              <button autoFocus className="primary-button" onClick={() => setSessionExpiredMessage('')} type="button">Sign In Again</button>
            </div>
          </section>
        </div>
      )}
    </>
  )
}

export default App
