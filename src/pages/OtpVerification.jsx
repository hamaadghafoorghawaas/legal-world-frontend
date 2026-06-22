import { ArrowLeft, CheckCircle2, Loader2, Lock, Mail, RotateCcw, ShieldCheck } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import OtpInput from '../components/OtpInput'

const OTP_LENGTH = 6
const RESEND_SECONDS = 59

function getStoredUser() {
  try {
    return JSON.parse(window.localStorage.getItem('user_data') || 'null') || {}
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

function OtpVerification() {
  const navigate = useNavigate()
  const location = useLocation()
  const [otp, setOtp] = useState('')
  const [timer, setTimer] = useState(RESEND_SECONDS)
  const [status, setStatus] = useState('idle')

  const destination = useMemo(() => {
    const user = getStoredUser()
    const email = user.email || user.user?.email || user.data?.email
    const phone = user.phone || user.contact_number || user.user?.phone || user.user?.contact_number
    return maskPhone(phone) || maskEmail(email) || '+92******123'
  }, [])

  const nextPath = new URLSearchParams(location.search).get('next') || '/dashboard'

  useEffect(() => {
    if (timer <= 0) return undefined
    const interval = window.setInterval(() => setTimer((current) => current - 1), 1000)
    return () => window.clearInterval(interval)
  }, [timer])

  const verifyOtp = (event) => {
    event.preventDefault()
    setStatus('loading')

    window.setTimeout(() => {
      if (otp.length !== OTP_LENGTH || otp === '000000') {
        setStatus('error')
        return
      }

      setStatus('success')
      window.setTimeout(() => navigate(nextPath, { replace: true }), 850)
    }, 650)
  }

  const resendOtp = () => {
    setOtp('')
    setStatus('idle')
    setTimer(RESEND_SECONDS)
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
              {status === 'error' && <><Lock size={16} />Invalid OTP</>}
              {status === 'success' && <><CheckCircle2 size={16} />OTP Verified Successfully</>}
            </div>

            <button className="auth-primary otp-submit" disabled={status === 'loading' || status === 'success'} type="submit">
              {status === 'loading' ? <><Loader2 size={17} />Verifying...</> : 'Verify'}
            </button>
          </form>

          <div className="otp-resend">
            <span>{timer > 0 ? `Resend code in ${formatTimer(timer)}` : 'Did not receive the code?'}</span>
            <button disabled={timer > 0} onClick={resendOtp} type="button"><RotateCcw size={15} />Resend OTP</button>
          </div>
        </article>
      </div>
    </section>
  )
}

export default OtpVerification
