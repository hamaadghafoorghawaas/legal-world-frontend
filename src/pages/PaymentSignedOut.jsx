import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import AuthShell from '../components/AuthShell'
import { paymentReference } from '../utils/paymentReference'
import { links } from '../website/content'

/** Shown when Safepay returns someone who is no longer signed in. The status itself needs a sign-in. */
function PaymentSignedOut() {
  const { pathname, search } = useLocation()
  const cancelled = pathname.startsWith('/payment/cancel')
  const reference = paymentReference(pathname.split('/')[3], search)

  useEffect(() => {
    document.title = 'Payment status | Legal World'
  }, [])

  return (
    <AuthShell label="Payment status">
      <div className="lwa-code-page">
        <header className="lwa-register-header">
          <Link className="lwa-brand" to="/" aria-label="Go to Legal World homepage">
            <img src="/legal-world-logo.jpg" alt="Legal World" />
            <div><strong>LEGAL WORLD</strong><span>AI Powered Legal Operating System</span></div>
          </Link>
        </header>
        <main className="lwa-otp-shell">
          <div className="lwa-otp-title">
            <h1>{cancelled ? 'You left the checkout' : 'Sign in to see your payment'}</h1>
            <p>{cancelled ? 'Sign in to check whether anything was paid, or to choose a plan again.' : 'You are signed out, so we cannot show the result here. Sign in and we will check it with Safepay.'}</p>
          </div>
          {reference && <p className="lwa-payment-reference">Payment reference<strong>{reference}</strong></p>}
          <Link className="lwa-primary" to={`/login?next=${encodeURIComponent(`${pathname}${search}`)}`}>Sign in to check payment</Link>
          <p className="lwa-switch">Need help? <a href={links.whatsapp} rel="noreferrer" target="_blank">WhatsApp us</a> or email <a href="mailto:support@legalworld.ai">support@legalworld.ai</a></p>
        </main>
      </div>
    </AuthShell>
  )
}

export default PaymentSignedOut
