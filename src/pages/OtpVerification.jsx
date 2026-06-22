import { ArrowLeft, CheckCircle2, Loader2, Lock, Mail, RotateCcw, ShieldCheck } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { baseUrl } from '../@utils/constants'
import OtpInput from '../components/OtpInput'
import { ACCOUNT_TYPES, saveSubscriptionPayload, setCurrentWorkspace } from '../data/workspaceAccess'

const OTP_LENGTH = 6
const RESEND_SECONDS = 59
const PENDING_OTP_KEY = 'legal-world-pending-otp'

function getStoredUser() {
  try {
    return JSON.parse(window.localStorage.getItem(PENDING_OTP_KEY) || window.localStorage.getItem('user_data') || 'null') || {}
  } catch {
    return {}
  }
}

function getPendingOtp() {
  try {
    return JSON.parse(window.localStorage.getItem(PENDING_OTP_KEY) || 'null') || {}
  } catch {
    return {}
  }
}

function maskEmail(email = '') {
  const [name, domain] = email.split('@')
  if (!name || !domain) return ''
  return `${name[0]}***@${domain}`
}

function maskPhone(phone = '') {
  const digits = phone.replace(/\s/g, '')
  if (!digits) return ''
  return `${digits.slice(0, 3)}******${digits.slice(-3)}`
}

function formatTimer(seconds) {
  return `00:${String(seconds).padStart(2, '0')}`
}

function getErrorMessage(data, fallback) {
  if (!data || typeof data !== 'object') return fallback
  if (data.detail || data.message || data.error) return data.detail || data.message || data.error

  const firstError = Object.values(data).flat?.()[0]
  return typeof firstError === 'string' ? firstError : fallback
}

function getWorkspaceKeyFromAuth(data, fallback) {
  const accountType = data?.workspace?.account_type || data?.account_type || data?.subscription?.plan_type
  return accountType || fallback || ACCOUNT_TYPES.individualBasic
}

function persistAuthData(data, fallbackWorkspace = ACCOUNT_TYPES.individualBasic) {
  const accessToken = data.access_token || data.access || data.token
  const refreshToken = data.refresh_token || data.refresh

  if (!accessToken) {
    throw new Error('OTP verified, but no access token was returned.')
  }

  window.localStorage.setItem('access_token', accessToken)
  window.localStorage.setItem('token', accessToken)
  if (refreshToken) window.localStorage.setItem('refresh_token', refreshToken)
  window.localStorage.removeItem(PENDING_OTP_KEY)
  window.localStorage.setItem('user_data', JSON.stringify(data))

  const paymentMade = data.payment_made ?? data.payment?.made ?? data.subscription?.payment_made
  window.localStorage.setItem('payment_made', paymentMade === true || paymentMade === 'true' ? 'true' : 'false')

  if (data.subscription) {
    saveSubscriptionPayload({
      ...data.subscription,
      account_type: data.workspace?.account_type || data.account_type || data.subscription.account_type,
      plan_type: data.subscription.plan_type || data.workspace?.account_type || data.account_type,
      workspace_id: data.workspace?.workspace_id || data.workspace_id || data.subscription.workspace_id,
    })
  } else {
    setCurrentWorkspace(getWorkspaceKeyFromAuth(data, fallbackWorkspace))
  }
}

function OtpVerification() {
  const navigate = useNavigate()
  const location = useLocation()
  const [otp, setOtp] = useState('')
  const [timer, setTimer] = useState(RESEND_SECONDS)
  const [status, setStatus] = useState('idle')
  const [resendLoading, setResendLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('Invalid OTP')
  const [pendingOtp, setPendingOtp] = useState(() => getPendingOtp())

  const destination = useMemo(() => {
    const stored = pendingOtp.verification_token ? pendingOtp : getStoredUser()
    const user = stored.user || stored
    const email = stored.email || user.email || stored.data?.email
    const phone = stored.phone || stored.contact_number || user.phone || user.contact_number
    if (stored.masked_destination) return stored.masked_destination
    return maskPhone(phone) || maskEmail(email) || '+92******123'
  }, [pendingOtp])

  const nextPath = new URLSearchParams(location.search).get('next') || '/dashboard'

  useEffect(() => {
    if (timer <= 0) return undefined
    const interval = window.setInterval(() => setTimer((current) => current - 1), 1000)
    return () => window.clearInterval(interval)
  }, [timer])

  const verifyOtp = async (event) => {
    event.preventDefault()
    if (!pendingOtp.verification_token) {
      setErrorMessage('OTP session expired. Please sign in again.')
      setStatus('error')
      return
    }
    if (otp.length !== OTP_LENGTH) {
      setErrorMessage('Enter the 6 digit OTP.')
      setStatus('error')
      return
    }

    setStatus('loading')

    try {
      const response = await fetch(`${baseUrl}/account/otp/verify/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          verification_token: pendingOtp.verification_token,
          otp,
        }),
      })
      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(getErrorMessage(data, 'Invalid OTP'))
      }

      persistAuthData(data, pendingOtp.workspaceKey)
      setStatus('success')
      window.setTimeout(() => navigate(nextPath, { replace: true }), 850)
    } catch (error) {
      setErrorMessage(error.message || 'Invalid OTP')
      setStatus('error')
    }
  }

  const resendOtp = async () => {
    if (!pendingOtp.verification_token) {
      setErrorMessage('OTP session expired. Please sign in again.')
      setStatus('error')
      return
    }

    setResendLoading(true)
    try {
      const response = await fetch(`${baseUrl}/account/otp/resend/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ verification_token: pendingOtp.verification_token }),
      })
      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(getErrorMessage(data, 'Unable to resend OTP.'))
      }

      const nextPendingOtp = {
        ...pendingOtp,
        ...data,
        createdAt: new Date().toISOString(),
      }
      window.localStorage.setItem(PENDING_OTP_KEY, JSON.stringify(nextPendingOtp))
      window.localStorage.setItem('user_data', JSON.stringify(data))
      setPendingOtp(nextPendingOtp)
      setOtp('')
      setStatus('idle')
      setTimer(RESEND_SECONDS)
    } catch (error) {
      setErrorMessage(error.message || 'Unable to resend OTP.')
      setStatus('error')
    } finally {
      setResendLoading(false)
    }
  }

  return (
    <section className="otp-page" aria-label="OTP verification">
      <div className="otp-shell">
        <button className="add-case-back otp-back" onClick={() => navigate(-1)} type="button"><ArrowLeft size={14} />Back</button>
        <article className="otp-card">
          <div className="otp-icon"><ShieldCheck size={34} /></div>
          <div className="otp-title">
            <span>Secure verification</span>
            <h1>Verify OTP</h1>
            <p>Enter the verification code sent to your phone/email</p>
          </div>
          <div className="otp-destination"><Mail size={17} />Code sent to {destination}</div>

          <form className="otp-form" onSubmit={verifyOtp}>
            <OtpInput length={OTP_LENGTH} onChange={(nextOtp) => {
              setOtp(nextOtp)
              if (status !== 'loading') setStatus('idle')
            }} value={otp} />

            <div className={`otp-status ${status !== 'idle' ? `is-${status}` : ''}`} aria-live="polite">
              {status === 'error' && <><Lock size={16} />{errorMessage}</>}
              {status === 'success' && <><CheckCircle2 size={16} />OTP Verified Successfully</>}
            </div>

            <button className="auth-primary otp-submit" disabled={status === 'loading' || status === 'success'} type="submit">
              {status === 'loading' ? <><Loader2 size={17} />Verifying...</> : 'Verify'}
            </button>
          </form>

          <div className="otp-resend">
            <span>{timer > 0 ? `Resend code in ${formatTimer(timer)}` : 'Did not receive the code?'}</span>
            <button disabled={timer > 0 || resendLoading} onClick={resendOtp} type="button">
              {resendLoading ? <Loader2 size={15} /> : <RotateCcw size={15} />}Resend OTP
            </button>
          </div>
        </article>
      </div>
    </section>
  )
}

export default OtpVerification
