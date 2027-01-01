import { ArrowLeft, ArrowRight, CheckCircle2, Circle, Eye, EyeOff, Loader2, Lock } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { baseUrl } from '../@utils/constants'
import AuthShell from '../components/AuthShell'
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

function formatTimer(seconds) {
  return `0:${String(seconds).padStart(2, '0')}`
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
      workspace_type: data.workspace?.workspace_type || data.workspace_type,
      workspace_id: data.workspace?.workspace_id || data.workspace_id || data.subscription.workspace_id,
    })
  } else {
    setCurrentWorkspace(getWorkspaceKeyFromAuth(data, fallbackWorkspace), undefined, data.workspace?.workspace_type || data.workspace_type)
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
  const [showPassword, setShowPassword] = useState(false)
  const isResetPasswordFlow = flow === 'reset-password' || pendingOtp.flow === 'reset-password'

  const destination = useMemo(() => {
    const stored = pendingOtp.verification_token ? pendingOtp : getStoredUser()
    const user = stored.user || stored
    const email = stored.email || user.email || stored.data?.email
    if (stored.masked_destination) return stored.masked_destination
    return maskEmail(email) || 'your registered email address'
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
    } catch (error) {
      setPasswordError(error.message || 'Unable to update password.')
      setPasswordStatus('error')
    }
  }

  // Opened directly, with no code on its way: start from the beginning instead.
  if (!pendingOtp.verification_token && !pendingOtp.mfa_token && !pendingOtp.email) {
    return <Navigate replace to={isResetPasswordFlow || flow === 'mfa' ? '/login' : '/signup/individual'} />
  }

  return (
    <AuthShell label="OTP verification">
      <div className="lwa-code-page">
        <header className="lwa-register-header">
          <Link className="lwa-brand" to="/" aria-label="Go to Legal World homepage">
            <img src="/legal-world-logo.jpg" alt="Legal World" />
            <div><strong>LEGAL WORLD</strong><span>AI Powered Legal Operating System</span></div>
          </Link>
        </header>

        <main className="lwa-otp-shell">
          {passwordStatus === 'success' ? (
            <article className="lwa-otp-card">
              <span className="lwa-done"><CheckCircle2 size={28} /></span>
              <div className="lwa-otp-title">
                <h1>Password updated</h1>
                <p>You can now sign in with your new password.</p>
              </div>
              <button className="lwa-primary" onClick={() => navigate('/login', { replace: true })} type="button">Sign in <ArrowRight size={17} /></button>
            </article>
          ) : isResetPasswordFlow && resetStep === 'password' ? (
            <article className="lwa-otp-card">
              <div className="lwa-otp-title">
                <h1>Set a new password</h1>
                <p>Use at least 8 characters.</p>
              </div>

              <form className="lwa-otp-form lwa-otp-password-form" onSubmit={submitNewPassword}>
                <label className="lwa-otp-password-field">
                  <span>New password</span>
                  <div>
                    <input autoComplete="new-password" onChange={updatePasswordField('password')} placeholder="Enter new password" type={showPassword ? 'text' : 'password'} value={passwordValues.password} />
                    <button aria-label={showPassword ? 'Hide password' : 'Show password'} className="lwa-password-toggle" onClick={() => setShowPassword(!showPassword)} type="button">{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
                  </div>
                </label>
                <p className={`lwa-rule ${passwordValues.password.length >= 8 ? 'is-met' : ''}`}>{passwordValues.password.length >= 8 ? <CheckCircle2 size={15} /> : <Circle size={15} />}8 or more characters</p>
                <label className="lwa-otp-password-field">
                  <span>Confirm new password</span>
                  <div>
                    <input autoComplete="new-password" onChange={updatePasswordField('confirmPassword')} placeholder="Confirm new password" type={showPassword ? 'text' : 'password'} value={passwordValues.confirmPassword} />
                    {passwordValues.confirmPassword && passwordValues.confirmPassword === passwordValues.password && <CheckCircle2 className="lwa-match" size={18} />}
                  </div>
                </label>

                <div className={`lwa-otp-status ${passwordStatus !== 'idle' ? `is-${passwordStatus}` : ''}`} aria-live="polite">
                  {passwordStatus === 'error' && <><Lock size={16} />{passwordError}</>}
                </div>

                <button className="lwa-primary lwa-otp-submit" disabled={passwordStatus === 'loading'} type="submit">
                  {passwordStatus === 'loading' ? <><Loader2 size={17} />Saving...</> : 'Update password'}
                </button>
              </form>
            </article>
          ) : (
            <article className="lwa-otp-card">
              <button className="lwa-otp-back" onClick={() => navigate(-1)} type="button"><ArrowLeft size={16} />{isResetPasswordFlow ? 'Use a different email' : 'Back'}</button>
              <div className="lwa-otp-title">
                <h1>Check your email</h1>
                <p>We sent a 6-digit code to {destination}.</p>
              </div>
              {pendingOtp.otp && <div className="lwa-otp-destination"><Lock size={17} />Development OTP: {pendingOtp.otp}</div>}

              <form className="lwa-otp-form" onSubmit={verifyOtp}>
                <OtpInput length={OTP_LENGTH} onChange={(nextOtp) => {
                  setOtp(nextOtp)
                  if (status !== 'loading') setStatus('idle')
                }} value={otp} />

                <div className={`lwa-otp-status ${status !== 'idle' ? `is-${status}` : ''}`} aria-live="polite">
                  {status === 'error' && <><Lock size={16} />{errorMessage}</>}
                  {status === 'success' && <><CheckCircle2 size={16} />OTP Verified Successfully</>}
                </div>

                <button className="lwa-primary lwa-otp-submit" disabled={status === 'loading' || status === 'success'} type="submit">
                  {status === 'loading' ? <><Loader2 size={17} />Verifying...</> : 'Verify'}
                </button>
              </form>

              <div className="lwa-otp-resend">
                <span>Did not get it?</span>
                <button disabled={timer > 0 || resendLoading} onClick={resendOtp} type="button">
                  {resendLoading && <Loader2 size={15} />}{timer > 0 ? `Resend code in ${formatTimer(timer)}` : 'Resend code'}
                </button>
              </div>
            </article>
          )}
        </main>

        <footer className="lwa-register-footer">
          &copy; 2026 Legal World. All Rights Reserved. · <Link to="/website/privacy-policy">Privacy Policy</Link> · <Link to="/website/terms-of-services">Terms of Services</Link>
        </footer>
      </div>
    </AuthShell>
  )
}

export default OtpVerification
