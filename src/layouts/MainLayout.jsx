import { useEffect, useState } from 'react'
import { AlertTriangle, CircleHelp, CreditCard, Loader2, Lock, ShieldCheck } from 'lucide-react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import BottomNav from '../components/BottomNav'
import Sidebar from '../components/Sidebar'
import TopBar from '../components/TopBar'
import { getLimitReachedMessage, isUsageLimitReached } from '../data/workspaceAccess'
import ReportProblem from '../pages/feedback/ReportProblem'
import { appRoutes } from '../routes/appRoutes'
import { completeUserPayment } from '../services/paymentService'
import { getDatePreferences, loadDatePreferences } from '../utils/datePreferences'

const actionWords = [
  'create',
  'update',
  'delete',
  'upload',
  'generate',
  'submit',
  'send',
  'approve',
  'assign',
  'archive',
  'permission',
  'save',
  'open case',
  'mark ready',
  'record',
  'continue',
  'export',
  'download',
  'invite',
]

function getActionTarget(element) {
  if (element.tagName !== 'A') return null

  const href = element.getAttribute('href')

  if (!href || href.startsWith('#') || href.startsWith('http') || href.startsWith('mailto:') || href.startsWith('tel:')) {
    return null
  }

  return href
}

function getActionIntent(element) {
  if (
    element.closest('.tabs') ||
    element.closest('.settings-tabs') ||
    element.closest('.segmented-control') ||
    element.closest('.client-pipeline') ||
    element.closest('.nav-list') ||
    element.closest('.case-step-list') ||
    element.closest('.client-accordion-head') ||
    element.closest('.action-menu') ||
    element.closest('.action-popover') ||
    element.closest('.topbar') ||
    // Case details provides purpose-built dialogs for destructive actions.
    element.closest('.case-details-page') ||
    element.classList.contains('add-case-back') ||
    element.closest('.local-action-flow') ||
    element.classList.contains('mobile-close') ||
    element.classList.contains('sidebar-backdrop') ||
    element.classList.contains('action-trigger')
  ) {
    return null
  }

  const label = element.textContent.trim().replace(/\s+/g, ' ')
  const normalized = label.toLowerCase()

  if (!label || normalized === 'cancel' || normalized.startsWith('back')) {
    return null
  }

  if (!actionWords.some((word) => normalized.includes(word))) {
    return null
  }

  return {
    label,
    target: getActionTarget(element),
  }
}

function getUsageLimitKeyForPath(path = '') {
  if (!path) return null

  const normalizedPath = path.replace(/^\//, '')

  if (normalizedPath.startsWith('documents/upload')) return 'storage'
  if (normalizedPath.startsWith('team/new')) return 'users'
  if (normalizedPath.startsWith('cases/new')) return 'cases'
  if (normalizedPath.startsWith('ask-lex-ai')) return 'aiTokens'

  return null
}

function MainLayout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [pendingAction, setPendingAction] = useState(null)
  const [isActionLoading, setIsActionLoading] = useState(false)
  const [actionToast, setActionToast] = useState(null)
  const [limitWarning, setLimitWarning] = useState(null)
  const [isPaymentSaving, setIsPaymentSaving] = useState(false)
  const [paymentError, setPaymentError] = useState('')
  const [isPaymentCompleted, setIsPaymentCompleted] = useState(() => window.localStorage.getItem('is_payment_completed') === 'true' || window.localStorage.getItem('payment_made') === 'true')
  const location = useLocation()
  const navigate = useNavigate()
  const isPublicEntryPage =
    location.pathname === '/' ||
    location.pathname === '/website' ||
    location.pathname === '/home' ||
    location.pathname === '/blog' ||
    location.pathname.startsWith('/blog/') ||
    location.pathname === '/watch-guides' ||
    location.pathname.startsWith('/watch-guides/') ||
    location.pathname.startsWith('/website/') ||
    location.pathname === '/login' ||
    location.pathname === '/verify-otp' ||
    location.pathname === '/signup/individual' ||
    location.pathname === '/signup/law-firm' ||
    location.pathname === '/pricing' ||
    location.pathname === '/product' ||
    location.pathname === '/solutions' ||
    location.pathname === '/super-admin/login'
  const activeRoute =
    [...appRoutes]
      .sort((first, second) => second.path.length - first.path.length)
      .find((route) => location.pathname === `/${route.path}` || location.pathname.startsWith(`/${route.path}/`)) ??
    appRoutes[0]
  const isFocusForm =
    location.pathname === '/cases/new' ||
    location.pathname === '/conflict-check/run' ||
    /^\/conflict-check\/[^/]+\/edit$/.test(location.pathname) ||
    location.pathname === '/court-deadlines/deadline' ||
    location.pathname === '/court-deadlines/checklist' ||
    location.pathname === '/calendar/new' ||
    location.pathname === '/billing/new' ||
    location.pathname === '/accounting/expense' ||
    location.pathname === '/team/new' ||
    location.pathname === '/team/permissions' ||
    location.pathname === '/team/assign-work' ||
    location.pathname === '/settings/upgrade' ||
    location.pathname === '/documents/create-folder' ||
    location.pathname === '/documents/upload' ||
    location.pathname === '/client-portal/invite' ||
    location.pathname === '/client-portal/view' ||
    location.pathname === '/client-portal/access' ||
    location.pathname === '/client-portal/reset-2fa' ||
    location.pathname === '/client-portal/suspend' ||
    location.pathname === '/communications/new'
  // Forms and the Lex AI chat keep their own controls at the bottom of the screen.
  const showBottomNav = !isFocusForm
    && !/^\/(super-admin|ask-lex-ai)(\/|$)/.test(location.pathname)
    && !/\/(new|edit|upload)(\/|$)/.test(location.pathname)
  const hasAuthSession = Boolean(window.localStorage.getItem('access_token') || window.localStorage.getItem('legal-world-auth-session'))
  const paymentRequired = !isPublicEntryPage && hasAuthSession && !isPaymentCompleted

  useEffect(() => {
    const scrollKey = `legal-world-scroll:${location.pathname}`
    const savedScroll = Number(window.sessionStorage.getItem(scrollKey) ?? 0)

    window.requestAnimationFrame(() => window.scrollTo(0, savedScroll))

    return () => {
      window.sessionStorage.setItem(scrollKey, String(window.scrollY))
    }
  }, [location.pathname])

  // Load the saved date format once; if it differs from the cached one, redraw
  // the page so its dates use it. Later changes are saved from Settings and
  // apply as each page renders.
  const [datePreferenceVersion, setDatePreferenceVersion] = useState(0)
  useEffect(() => {
    const before = getDatePreferences()
    loadDatePreferences().then((after) => {
      if (after.date_format !== before.date_format || after.timezone !== before.timezone) setDatePreferenceVersion((version) => version + 1)
    })
  }, [])

  useEffect(() => {
    setIsPaymentCompleted(window.localStorage.getItem('is_payment_completed') === 'true' || window.localStorage.getItem('payment_made') === 'true')
  }, [location.pathname])

  useEffect(() => {
    let dismissTimer
    const showToast = (event) => {
      const message = event.detail?.message
      if (!message) return
      window.clearTimeout(dismissTimer)
      const isError = event.detail?.tone === 'error'
      const action = event.detail?.action
      setActionToast({ message, isError, action })
      // Problems stay up longer so there is time to read them.
      dismissTimer = window.setTimeout(() => setActionToast(null), isError || action ? 6000 : 3200)
    }

    window.addEventListener('legal-world:toast', showToast)
    return () => {
      window.removeEventListener('legal-world:toast', showToast)
      window.clearTimeout(dismissTimer)
    }
  }, [])

  useEffect(() => {
    if (!isSidebarOpen) return undefined

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [isSidebarOpen])

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === 'Escape' && !isActionLoading) {
        setPendingAction(null)
      }
    }

    if (!pendingAction) return undefined

    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [pendingAction, isActionLoading])

  const handleMainClick = (event) => {
    if (paymentRequired) {
      event.preventDefault()
      event.stopPropagation()
      return
    }

    const actionElement = event.target.closest?.('a, button')
    const actionTarget = actionElement ? getActionTarget(actionElement) : null
    const limitKey = getUsageLimitKeyForPath(actionTarget)

    if (limitKey && isUsageLimitReached(limitKey)) {
      event.preventDefault()
      setLimitWarning(getLimitReachedMessage())
      return
    }

    // Billing actions already use their own purpose-built confirmation dialogs.
    // Do not stack the app-wide generic confirmation on top of those flows.
    if (location.pathname.startsWith('/billing') || location.pathname.startsWith('/accounting')) {
      return
    }

    // Navigation and non-destructive form actions proceed immediately. Each
    // module owns any validation it needs, while destructive actions retain
    // their purpose-built confirmations.
  }

  const closeActionModal = () => {
    if (isActionLoading) return
    setPendingAction(null)
  }

  const confirmAction = () => {
    if (!pendingAction) return

    setIsActionLoading(true)

    window.setTimeout(() => {
      const completedAction = pendingAction
      setIsActionLoading(false)
      setPendingAction(null)
      setActionToast(`${completedAction.label} completed successfully.`)

      if (completedAction.target) {
        navigate(completedAction.target)
      }

      window.setTimeout(() => setActionToast(null), 3200)
    }, 700)
  }

  const completePayment = async (event) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setIsPaymentSaving(true)
    setPaymentError('')

    try {
      const response = await completeUserPayment({
        card_number: formData.get('card_number'),
        expiry: formData.get('expiry'),
        cvv: formData.get('cvv'),
        billing_email: formData.get('billing_email'),
      })
      const completed = response.is_payment_completed === true || response.payment_made === true
      window.localStorage.setItem('is_payment_completed', completed ? 'true' : 'false')
      window.localStorage.setItem('payment_made', completed ? 'true' : 'false')
      const storedSubscription = window.localStorage.getItem('legal-world-subscription')

      if (storedSubscription) {
        try {
          const subscription = JSON.parse(storedSubscription)
          window.localStorage.setItem('legal-world-subscription', JSON.stringify({
            ...subscription,
            payment_status: 'paid',
            subscription_status: 'Active',
          }))
        } catch {
          // Keep payment unlock independent from subscription metadata.
        }
      }

      setIsPaymentCompleted(completed)
      setActionToast('Payment completed successfully.')
      window.setTimeout(() => setActionToast(null), 2800)
    } catch (error) {
      setPaymentError(error.message || 'Unable to complete payment.')
    } finally {
      setIsPaymentSaving(false)
    }
  }

  if (isPublicEntryPage) {
    return (
      <div className="public-entry-shell">
        <main className="public-entry-content">
          <Outlet />
        </main>
      </div>
    )
  }

  return (
    <div className={`app-shell ${isFocusForm ? 'add-case-shell' : ''} ${showBottomNav ? 'has-bottom-nav' : ''}`}>
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        onOpen={() => setIsSidebarOpen(true)}
      />
      <div className="app-panel">
        {!isFocusForm && (
          <TopBar
            activeLabel={activeRoute.label}
            onMenuClick={() => setIsSidebarOpen(true)}
            showMenuButton={!showBottomNav}
          />
        )}
        <main className="main-content" key={datePreferenceVersion} onClickCapture={handleMainClick}>
          <Outlet />
        </main>
      </div>
      {!paymentRequired && !location.pathname.startsWith('/super-admin') && <ReportProblem key={location.pathname} label={activeRoute.label} />}
      {showBottomNav && <BottomNav onMore={() => setIsSidebarOpen(true)} />}
      {pendingAction && (
        <div className="action-modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeActionModal()
        }} role="presentation">
          <section className="action-modal" aria-label="Confirm action" aria-modal="true" onKeyDown={(event) => {
            if (event.key === 'Enter' && !isActionLoading) confirmAction()
          }} role="dialog" tabIndex="-1">
            <div className="action-modal-heading">
              <span className={`action-modal-icon ${isActionLoading ? 'is-loading' : ''}`}>
                {isActionLoading ? <Loader2 size={21} /> : <CircleHelp size={21} />}
              </span>
              <div>
                <strong>{isActionLoading ? 'Processing Action' : 'Confirm Action'}</strong>
                <p>{isActionLoading ? 'Legal World is processing your request.' : `Do you want to continue with "${pendingAction.label}"?`}</p>
              </div>
            </div>
            {isActionLoading && <div className="action-loading-bar"><span /></div>}
            {!isActionLoading && (
              <div className="action-modal-actions">
                <button className="secondary-button" onClick={closeActionModal} type="button">Cancel</button>
                <button className="primary-button" disabled={isActionLoading} onClick={confirmAction} type="button">Confirm</button>
              </div>
            )}
          </section>
        </div>
      )}
      {actionToast && (actionToast.isError
        ? <div className="action-toast action-toast-error" role="alert"><AlertTriangle aria-hidden="true" size={16} /><span>{actionToast.message}</span></div>
        : <div className="action-toast" role="status">{actionToast.message}{actionToast.action && <Link onClick={() => setActionToast(null)} to={actionToast.action.to}>{actionToast.action.label}</Link>}</div>)}
      {limitWarning && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Package limit reached" aria-modal="true" role="dialog">
            <div className="action-modal-heading">
              <span className="action-modal-icon"><CircleHelp size={21} /></span>
              <div>
                <strong>Package Limit Reached</strong>
                <p>{limitWarning}</p>
              </div>
            </div>
            <div className="action-modal-actions">
              <button className="secondary-button" onClick={() => setLimitWarning(null)} type="button">Cancel</button>
              <button className="primary-button" onClick={() => {
                setLimitWarning(null)
                navigate('/settings/upgrade')
              }} type="button">Upgrade Plan</button>
            </div>
          </section>
        </div>
      )}
      {paymentRequired && (
        <div className="payment-lock-backdrop" role="presentation">
          <section className="payment-lock-modal" aria-label="Payment required" aria-modal="true" role="dialog">
            <div className="payment-lock-head">
              <span><Lock size={24} /></span>
              <div>
                <strong>Complete Payment to Continue</strong>
                <p>Your account is created. Please complete payment before using Legal World.</p>
              </div>
            </div>
            <form className="payment-lock-form" onSubmit={completePayment}>
              <label className="payment-lock-wide">
                <span>Card Number</span>
                <div><CreditCard size={18} /><input inputMode="numeric" name="card_number" placeholder="1234 1234 1234 1234" required /></div>
              </label>
              <label>
                <span>Expiry</span>
                <div><CreditCard size={18} /><input name="expiry" placeholder="MM / YY" required /></div>
              </label>
              <label>
                <span>CVV</span>
                <div><Lock size={18} /><input inputMode="numeric" name="cvv" placeholder="123" required /></div>
              </label>
              <label className="payment-lock-wide">
                <span>Billing Email</span>
                <div><ShieldCheck size={18} /><input name="billing_email" placeholder="billing@example.com" required type="email" /></div>
              </label>
              {paymentError && <p className="payment-lock-error" role="alert">{paymentError}</p>}
              <button className="primary-button payment-lock-submit" disabled={isPaymentSaving} type="submit">
                {isPaymentSaving ? 'Processing Payment...' : 'Pay & Unlock Account'}
              </button>
            </form>
            <div className="payment-lock-note">
              <ShieldCheck size={18} />
              <span>Payment is required before accessing dashboard, cases, Ask Lex AI, billing, documents, and all private routes.</span>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

export default MainLayout
