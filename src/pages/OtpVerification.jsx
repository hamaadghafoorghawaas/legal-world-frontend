import { ArrowLeft, CheckCircle2, Loader2, Lock, Mail, RotateCcw, ShieldCheck } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { baseUrl } from '../@utils/constants'
import OtpInput from '../components/OtpInput'
import { ACCOUNT_TYPES, saveSubscriptionPayload, setCurrentWorkspace } from '../data/workspaceAccess'

const OTP_LENGTH = 6
const RESEND_SECONDS = 59
const PENDING_OTP_KEY = 'legal-world-pending-otp'
const RESET_SESSION_KEYS = ['access_token', 'token', 'refresh_token', 'user_data', 'legal-world-auth-session', 'is_payment_completed', 'payment_made', 'legal-world-role']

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

function clearResetSessionStorage() {
  RESET_SESSION_KEYS.forEach((key) => window.localStorage.removeItem(key))
  window.localStorage.removeItem(PENDING_OTP_KEY)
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

  const isPaymentCompleted = data.is_payment_completed ?? data.payment_made ?? data.payment?.made ?? data.subscription?.is_payment_completed ?? data.subscription?.payment_made
  const paymentValue = isPaymentCompleted === true || isPaymentCompleted === 'true' ? 'true' : 'false'
  window.localStorage.setItem('is_payment_completed', paymentValue)
  window.localStorage.setItem('payment_made', paymentValue)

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
  const flow = new URLSearchParams(location.search).get('flow')
  const [otp, setOtp] = useState('')
  const [timer, setTimer] = useState(RESEND_SECONDS)
  const [status, setStatus] = useState('idle')
  const [resendLoading, setResendLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('Invalid OTP')
  const [pendingOtp, setPendingOtp] = useState(() => getPendingOtp())
  const [resetStep, setResetStep] = useState('otp')
  const [passwordValues, setPasswordValues] = useState({ password: '', confirmPassword: '' })
  const [passwordStatus, setPasswordStatus] = useState('idle')
  const [passwordError, setPasswordError] = useState('')
  const isResetPasswordFlow = flow === 'reset-password' || pendingOtp.flow === 'reset-password'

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
    if (!pendingOtp.verification_token && !pendingOtp.mfa_token && !isResetPasswordFlow) {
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

    if (isResetPasswordFlow) {
      if (!pendingOtp.email) {
        setErrorMessage('Reset session expired. Please request a new password reset.')
        setStatus('error')
        return
      }

      try {
        const response = await fetch(`${baseUrl}/account/password/reset/verify/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: pendingOtp.email,
            otp,
          }),
        })
        const data = await response.json().catch(() => ({}))

        if (!response.ok) {
          throw new Error(getErrorMessage(data, 'Invalid OTP'))
        }

        const nextPendingOtp = {
          ...pendingOtp,
          ...data,
          otp,
          reset_token: data.reset_token,
        }
        window.localStorage.setItem(PENDING_OTP_KEY, JSON.stringify(nextPendingOtp))
        window.localStorage.setItem('user_data', JSON.stringify(nextPendingOtp))
        setPendingOtp(nextPendingOtp)
        setStatus('success')
        window.setTimeout(() => {
          setResetStep('password')
          setStatus('idle')
          setOtp('')
        }, 650)
      } catch (error) {
        setErrorMessage(error.message || 'Invalid OTP')
        setStatus('error')
      }
      return
    }

    try {
      const isMfaFlow = flow === 'mfa' || pendingOtp.flow === 'mfa' || Boolean(pendingOtp.mfa_token)
      const response = await fetch(`${baseUrl}${isMfaFlow ? '/account/verify-otp/' : '/account/otp/verify/'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          verification_token: pendingOtp.verification_token,
          mfa_token: pendingOtp.mfa_token,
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
    if (!pendingOtp.verification_token && !isResetPasswordFlow) {
      setErrorMessage('OTP session expired. Please sign in again.')
      setStatus('error')
      return
    }

    if (isResetPasswordFlow) {
      if (!pendingOtp.email) {
        setErrorMessage('Reset session expired. Please request a new password reset.')
        setStatus('error')
        return
      }

      setResendLoading(true)
      try {
        const response = await fetch(`${baseUrl}/account/password/reset/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: pendingOtp.email }),
        })
        const data = await response.json().catch(() => ({}))

        if (!response.ok) {
          throw new Error(getErrorMessage(data, 'Unable to resend OTP.'))
        }

        const nextPendingOtp = {
          ...pendingOtp,
          ...data,
          flow: 'reset-password',
          createdAt: new Date().toISOString(),
        }
        window.localStorage.setItem(PENDING_OTP_KEY, JSON.stringify(nextPendingOtp))
        window.localStorage.setItem('user_data', JSON.stringify(nextPendingOtp))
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

  const updatePasswordField = (field) => (event) => {
    setPasswordValues((current) => ({ ...current, [field]: event.target.value }))
    if (passwordStatus !== 'loading') {
      setPasswordStatus('idle')
      setPasswordError('')
    }
  }

  const submitNewPassword = async (event) => {
    event.preventDefault()
    const password = passwordValues.password
    const confirmPassword = passwordValues.confirmPassword

    if (password.length < 8) {
      setPasswordError('Password must be at least 8 characters.')
      setPasswordStatus('error')
      return
    }

    if (password !== confirmPassword) {
      setPasswordError('Passwords do not match.')
      setPasswordStatus('error')
      return
    }

    if (!pendingOtp.email || (!pendingOtp.reset_token && !pendingOtp.otp)) {
      setPasswordError('Reset session expired. Please request a new password reset.')
      setPasswordStatus('error')
      return
    }

    setPasswordStatus('loading')
    try {
      const response = await fetch(`${baseUrl}/account/password/reset/confirm/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: pendingOtp.email,
          otp: pendingOtp.otp,
          reset_token: pendingOtp.reset_token,
          password,
          confirm_password: confirmPassword,
        }),
      })
      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(getErrorMessage(data, 'Unable to update password.'))
      }

      clearResetSessionStorage()
      setPasswordStatus('success')
      window.setTimeout(() => navigate('/login', { replace: true }), 900)
    } catch (error) {
      setPasswordError(error.message || 'Unable to update password.')
      setPasswordStatus('error')
    }
  }

  return (
    <section className="otp-page" aria-label="OTP verification">
      <div className="otp-shell">
        <button className="add-case-back otp-back" onClick={() => navigate(-1)} type="button"><ArrowLeft size={14} />Back</button>
        <article className="otp-card">
          <div className="otp-icon"><ShieldCheck size={34} /></div>
          {isResetPasswordFlow && resetStep === 'password' ? (
            <>
              <div className="otp-title">
                <span>Password recovery</span>
                <h1>Set New Password</h1>
                <p>Enter and confirm your new password to continue.</p>
              </div>

              <form className="otp-form otp-password-form" onSubmit={submitNewPassword}>
                <label className="otp-password-field">
                  <span>New Password</span>
                  <div>
                    <Lock size={18} />
                    <input
                      autoComplete="new-password"
                      onChange={updatePasswordField('password')}
                      placeholder="Enter new password"
                      type="password"
                      value={passwordValues.password}
                    />
                  </div>
                </label>
                <label className="otp-password-field">
                  <span>Confirm Password</span>
                  <div>
                    <Lock size={18} />
                    <input
                      autoComplete="new-password"
                      onChange={updatePasswordField('confirmPassword')}
                      placeholder="Confirm new password"
                      type="password"
                      value={passwordValues.confirmPassword}
                    />
                  </div>
                </label>

                <div className={`otp-status ${passwordStatus !== 'idle' ? `is-${passwordStatus}` : ''}`} aria-live="polite">
                  {passwordStatus === 'error' && <><Lock size={16} />{passwordError}</>}
                  {passwordStatus === 'success' && <><CheckCircle2 size={16} />Password Updated Successfully</>}
                </div>

                <button className="auth-primary otp-submit" disabled={passwordStatus === 'loading' || passwordStatus === 'success'} type="submit">
                  {passwordStatus === 'loading' ? <><Loader2 size={17} />Saving...</> : 'Update Password'}
                </button>
              </form>
            </>
          ) : (
            <>
              <div className="otp-title">
                <span>Secure verification</span>
                <h1>Verify OTP</h1>
                <p>Enter the verification code sent to your phone/email</p>
              </div>
              <div className="otp-destination"><Mail size={17} />Code sent to {destination}</div>
              {pendingOtp.otp && <div className="otp-destination"><Lock size={17} />Development OTP: {pendingOtp.otp}</div>}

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
            </>
          )}
        </article>
      </div>
    </section>
  )
}

export default OtpVerification
