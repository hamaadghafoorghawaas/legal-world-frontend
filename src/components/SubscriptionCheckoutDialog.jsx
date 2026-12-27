import { CreditCard, Loader2, ShieldCheck, X } from 'lucide-react'
import { useState } from 'react'

function SubscriptionCheckoutDialog({ checkout, onClose, onConfirm }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (!checkout) return null

  const submit = async () => {
    setBusy(true)
    setError('')
    try {
      await onConfirm(checkout)
    } catch (requestError) {
      setError(requestError.message || 'Unable to open Safepay checkout.')
      setBusy(false)
    }
  }

  return (
    <div className="action-modal-backdrop subscription-checkout-backdrop" role="presentation">
      <section aria-labelledby="subscription-checkout-title" aria-modal="true" className="action-modal subscription-checkout-dialog" role="dialog">
        <button aria-label="Close payment confirmation" className="subscription-checkout-close" disabled={busy} onClick={onClose} type="button"><X size={18} /></button>
        <div className="action-modal-heading">
          <span className="action-modal-icon"><CreditCard size={21} /></span>
          <div>
            <strong id="subscription-checkout-title">{checkout.title || 'Continue to secure payment'}</strong>
            <p>{checkout.description || 'You will complete payment on Safepay’s secure hosted checkout.'}</p>
          </div>
        </div>
        <div className="subscription-checkout-summary">
          <div><span>Plan</span><strong>{checkout.planName}</strong></div>
          {checkout.seats > 1 && <div><span>Seats</span><strong>{checkout.seats}</strong></div>}
          <div><span>Billing</span><strong>{checkout.billingCycle === 'yearly' ? 'Yearly' : 'Monthly'}</strong></div>
          <div><span>Amount</span><strong>{checkout.amountLabel || 'Calculated securely before checkout'}</strong></div>
        </div>
        <p className="subscription-manual-note"><ShieldCheck size={16} />Payments are one-time. Legal World will not charge you automatically.</p>
        {error && <p className="billing-section-error" role="alert">{error}</p>}
        <div className="action-modal-actions">
          <button className="secondary-button" disabled={busy} onClick={onClose} type="button">Not now</button>
          <button className="primary-button" disabled={busy} onClick={submit} type="button">
            {busy ? <><Loader2 className="spin" size={16} />Opening Safepay…</> : 'Continue to Safepay'}
          </button>
        </div>
      </section>
    </div>
  )
}

export default SubscriptionCheckoutDialog
