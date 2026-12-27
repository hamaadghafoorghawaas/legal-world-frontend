import { AlertTriangle, CheckCircle2, Clock3, Headphones, Loader2, RotateCcw, XCircle } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { fetchCurrentAccount, fetchSafepayPaymentStatus, retrySafepayCheckout } from '../services/paymentService'
import { syncAccountPayload } from '../data/workspaceAccess'

const MAX_POLLS = 15

function SubscriptionPaymentResult({ cancelled = false }) {
  const location = useLocation()
  const { paymentId: paymentIdFromPath } = useParams()
  const paymentId = useMemo(() => {
    if (paymentIdFromPath) return paymentIdFromPath
    // Back-compat for in-flight checkouts built before payment_id moved into the path.
    // Safepay appends its own callback query string with a bare "?", so if payment_id
    // was itself a query param this collides into "payment_id=<id>?tracker=...".
    const fromQuery = new URLSearchParams(location.search).get('payment_id') || ''
    return fromQuery.split('?')[0]
  }, [paymentIdFromPath, location.search])
  const [payment, setPayment] = useState(null)
  const [state, setState] = useState(paymentId ? 'checking' : 'invalid')
  const [message, setMessage] = useState(paymentId ? '' : 'The payment reference is missing from this return link.')

  useEffect(() => {
    if (!paymentId) return undefined
    let active = true
    let timer
    let polls = 0

    const check = async () => {
      try {
        const result = await fetchSafepayPaymentStatus(paymentId)
        if (!active) return
        setPayment(result)
        if (result.status === 'succeeded') {
          const account = await fetchCurrentAccount()
          if (!active) return
          syncAccountPayload(account)
          window.sessionStorage.removeItem('legal-world-pending-payment')
          setState('succeeded')
          return
        }
        if (result.status === 'review') {
          setState('review')
          setMessage(result.provider_error_message || 'This payment needs manual verification.')
          return
        }
        if (result.status === 'failed' || result.status === 'expired') {
          setState('failed')
          setMessage(result.provider_error_message || (result.status === 'expired' ? 'This checkout has expired.' : 'Safepay did not complete the payment.'))
          return
        }
        if (cancelled) {
          setState('cancelled')
          return
        }
        polls += 1
        if (polls >= MAX_POLLS) {
          setState('pending')
          setMessage('Confirmation is taking longer than expected. You can safely check again.')
          return
        }
        timer = window.setTimeout(check, 2000)
      } catch (error) {
        if (!active) return
        setState('error')
        setMessage(error.message || 'Unable to verify this payment.')
      }
    }

    check()
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [cancelled, paymentId])

  const checkAgain = () => window.location.reload()
  const retry = () => retrySafepayCheckout(payment).catch((error) => {
    setState('error')
    setMessage(error.message)
  })

  const content = {
    checking: [Loader2, 'Verifying your payment', 'Please wait while Legal World confirms the payment with Safepay.'],
    succeeded: [CheckCircle2, payment?.purpose === 'renewal' ? 'Subscription renewed' : payment?.purpose === 'plan_change' ? 'Plan updated' : 'Payment successful', 'Your subscription is active and your workspace has been updated.'],
    cancelled: [XCircle, 'Checkout cancelled', 'No payment was applied. Your existing paid access, if any, remains unchanged.'],
    failed: [XCircle, 'Payment not completed', message],
    review: [Headphones, 'Payment under review', message],
    pending: [Clock3, 'Confirmation pending', message],
    error: [AlertTriangle, 'Unable to verify payment', message],
    invalid: [AlertTriangle, 'Invalid payment return', message],
  }[state]
  const [Icon, title, detail] = content

  return (
    <section className={`subscription-result is-${state}`}>
      <div className="subscription-result-card">
        <span className="subscription-result-icon"><Icon className={state === 'checking' ? 'spin' : ''} size={42} /></span>
        <h1>{title}</h1>
        <p>{detail}</p>
        {payment && (
          <div className="subscription-result-summary">
            <span>{String(payment.plan_key || '').replace(/_/g, ' ')}</span>
            <strong>{payment.currency} {(Number(payment.amount_minor || 0) / 100).toLocaleString()}</strong>
          </div>
        )}
        <p className="subscription-manual-note">Legal World subscriptions renew manually. No automatic charge has been scheduled.</p>
        <div className="subscription-result-actions">
          {state === 'succeeded' && <Link className="primary-button" to="/dashboard">Continue to dashboard</Link>}
          {['failed', 'cancelled'].includes(state) && payment?.subscription_status === 'active' && <Link className="primary-button" to="/dashboard">Return to dashboard</Link>}
          {(state === 'cancelled' || state === 'pending') && payment?.checkout_url && <button className="primary-button" onClick={retry} type="button"><RotateCcw size={15} />Return to Safepay</button>}
          {['failed', 'cancelled', 'invalid'].includes(state) && <Link className="secondary-button" to="/settings/upgrade">Choose a plan</Link>}
          {['pending', 'error'].includes(state) && <button className="secondary-button" onClick={checkAgain} type="button">Check again</button>}
          {state === 'error' && !window.localStorage.getItem('access_token') && <Link className="primary-button" to={`/login?next=${encodeURIComponent(`${location.pathname}${location.search}`)}`}>Sign in to verify</Link>}
          {state === 'review' && <Link className="primary-button" to="/website/contact">Contact support</Link>}
          {state !== 'checking' && state !== 'succeeded' && <Link className="secondary-button" to="/settings?tab=usage">View billing</Link>}
        </div>
      </div>
    </section>
  )
}

export default SubscriptionPaymentResult
