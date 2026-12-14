import { useEffect, useState } from 'react'
import { AlertTriangle, CreditCard, Download, Loader2, Receipt, RotateCcw, XCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import ContentCard from './ContentCard'
import { cancelSubscription, downloadReceipt, fetchBilling, resumeSubscription } from '../services/subscriptionBillingService'

const planName = (value) => String(value || '').replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()) || '—'

function statusText(billing) {
  if (billing.subscription_status === 'active' && billing.cancelled_at) return `Active · cancelled, ends on ${billing.access_until || billing.renewal_date}`
  if (billing.subscription_status === 'active') return 'Active'
  if (billing.subscription_status === 'cancelled') return 'Cancelled'
  if (billing.subscription_status === 'trial_active') return 'Free trial'
  if (billing.subscription_status === 'trial_expired') return 'Trial expired'
  return planName(billing.subscription_status)
}

/** Settings > Plan & usage > Billing: payments, receipts, payment method, renewal and cancel. */
function BillingSettings() {
  const [billing, setBilling] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [confirmCancel, setConfirmCancel] = useState(false)

  useEffect(() => {
    let active = true
    fetchBilling()
      .then((data) => { if (active) setBilling(data) })
      .catch((requestError) => { if (active) setError(requestError.message) })
    return () => { active = false }
  }, [])

  const run = async (key, action) => {
    setBusy(key)
    setError('')
    try {
      const result = await action()
      if (result) setBilling(result)
      return true
    } catch (requestError) {
      setError(requestError.message)
      return false
    } finally {
      setBusy('')
    }
  }

  if (!billing) {
    return (
      <ContentCard title="Billing" description="Payments, receipts and renewal for your plan.">
        {error ? <p className="billing-section-error" role="alert"><AlertTriangle size={15} />{error}</p> : <p className="billing-section-loading" role="status"><Loader2 size={15} />Loading billing…</p>}
      </ContentCard>
    )
  }

  const isActive = billing.subscription_status === 'active'
  const method = billing.payment_method

  return (
    <ContentCard title="Billing" description="Payments, receipts and renewal for your plan.">
      {error && <p className="billing-section-error" role="alert"><AlertTriangle size={15} />{error}</p>}

      <div className="workspace-access-summary billing-summary">
        <div><span>Plan</span><strong>{planName(billing.plan_type)} · {planName(billing.billing_cycle)}</strong></div>
        <div><span>Price</span><strong>{billing.price || '—'}{billing.price && billing.billing_cycle !== 'enterprise' ? ` / ${billing.billing_cycle === 'yearly' ? 'year' : 'month'}` : ''}</strong></div>
        <div><span>Status</span><strong>{statusText(billing)}</strong></div>
        <div><span>{billing.cancelled_at ? 'Access until' : 'Next renewal'}</span><strong>{(billing.cancelled_at ? billing.access_until : billing.renewal_date) || '—'}</strong></div>
        <div><span>Payment method</span><strong>{method ? <><CreditCard size={14} /> {method.brand} ending {method.last4} · expires {method.expiry}</> : 'No card on file'}</strong></div>
        <div><span>Billing email</span><strong>{method?.billing_email || '—'}</strong></div>
      </div>

      <section aria-label="Payment history" className="billing-history">
        <h4>Payment history</h4>
        {billing.payments.length ? (
          <div className="billing-history-table" role="table">
            <div className="billing-history-row is-head" role="row">
              <span role="columnheader">Date</span><span role="columnheader">Description</span><span role="columnheader">Amount</span><span role="columnheader">Method</span><span role="columnheader">Status</span><span role="columnheader">Receipt</span>
            </div>
            {billing.payments.map((payment) => (
              <div className="billing-history-row" key={payment.id} role="row">
                <span role="cell">{payment.date}</span>
                <span role="cell">{payment.description}</span>
                <span role="cell">{payment.amount || '—'}</span>
                <span role="cell">{payment.method}</span>
                <span role="cell">{payment.status_display}</span>
                <span role="cell">
                  {payment.can_download_receipt
                    ? <button aria-label={`Download receipt ${payment.receipt_number}`} className="secondary-button" disabled={busy === `receipt-${payment.id}`} onClick={() => run(`receipt-${payment.id}`, () => downloadReceipt(payment.id))} type="button">{busy === `receipt-${payment.id}` ? <Loader2 size={14} /> : <Download size={14} />}Receipt</button>
                    : '—'}
                </span>
              </div>
            ))}
          </div>
        ) : <p className="billing-history-empty"><Receipt size={15} />No subscription payments yet.</p>}
      </section>

      <div className="billing-actions">
        {billing.can_manage && isActive && !billing.cancelled_at && (
          <button className="danger-button" onClick={() => setConfirmCancel(true)} type="button"><XCircle size={15} />Cancel subscription</button>
        )}
        {billing.can_manage && isActive && billing.cancelled_at && (
          <button className="secondary-button" disabled={busy === 'resume'} onClick={() => run('resume', resumeSubscription)} type="button"><RotateCcw size={15} />Resume subscription</button>
        )}
        {!billing.can_manage && isActive && <small>Only the workspace owner can cancel or change the plan.</small>}
        <Link className="secondary-button" to="/settings/upgrade">Change plan</Link>
        <small className="billing-terms">Prices are in Pakistani rupees. See the <Link to={billing.terms_url}>Terms of Service</Link> and <Link to={billing.refund_policy_url}>Refund Policy</Link>.</small>
      </div>

      {confirmCancel && (
        <div className="action-modal-backdrop" role="presentation">
          <section aria-label="Cancel subscription" aria-modal="true" className="action-modal" role="dialog">
            <div className="action-modal-heading">
              <span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span>
              <div>
                <strong>Cancel your subscription?</strong>
                <p>Your plan will not renew. You keep full access until {billing.renewal_date || 'the end of the paid period'}, and you can resume before then.</p>
              </div>
            </div>
            <div className="action-modal-actions">
              <button className="secondary-button" onClick={() => setConfirmCancel(false)} type="button">Keep subscription</button>
              <button className="danger-button" disabled={busy === 'cancel'} onClick={async () => { if (await run('cancel', cancelSubscription)) setConfirmCancel(false) }} type="button">{busy === 'cancel' ? <Loader2 size={15} /> : <XCircle size={15} />}Cancel subscription</button>
            </div>
          </section>
        </div>
      )}
    </ContentCard>
  )
}

export default BillingSettings
