import { useEffect, useState } from 'react'
import { BadgeCheck, Loader2, Mail, X } from 'lucide-react'
import ContentCard from './ContentCard'
import { cancelEmailChange, fetchPendingEmailChange, requestEmailChange, verifyEmailChange } from '../services/emailChangeService'
import { emailError } from '../utils/settingsValidation'

/** Settings > Profile: the sign-in email, changed only after a code sent to the new address is entered. */
function EmailChangeCard({ email, verified, onChanged }) {
  const [step, setStep] = useState('view') // view | form | code
  const [form, setForm] = useState({ newEmail: '', password: '', otp: '' })
  const [pendingEmail, setPendingEmail] = useState('')
  const [errors, setErrors] = useState({})
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    fetchPendingEmailChange().then((data) => {
      if (active && data.pending_email) { setPendingEmail(data.pending_email); setStep('code') }
    }).catch(() => {})
    return () => { active = false }
  }, [])

  const update = (name) => (event) => { setErrors((current) => ({ ...current, [name]: '' })); setForm((current) => ({ ...current, [name]: event.target.value })) }

  // Enter in a field runs this step's action (the card sits inside the Profile form, so it cannot be a form itself).
  const onEnter = (action) => (event) => {
    if (event.key === 'Enter') { event.preventDefault(); action() }
  }

  const sendCode = async () => {
    const next = { new_email: emailError(form.newEmail) || (form.newEmail.trim() ? '' : 'Enter the new email address.'), password: form.password ? '' : 'Enter your password.' }
    if (!next.new_email && form.newEmail.trim().toLowerCase() === (email || '').toLowerCase()) next.new_email = 'This is already your email address.'
    setErrors(next)
    if (next.new_email || next.password) return
    setBusy(true)
    try {
      const data = await requestEmailChange(form.newEmail.trim(), form.password)
      setPendingEmail(data.pending_email)
      setNotice(data.detail)
      setForm({ newEmail: '', password: '', otp: '' })
      setStep('code')
    } catch (error) {
      setErrors({ ...error.fields, form: Object.keys(error.fields || {}).length ? '' : error.message })
    } finally { setBusy(false) }
  }

  const verify = async () => {
    if (!/^\d{6}$/.test(form.otp)) { setErrors({ otp: 'Enter the 6-digit code.' }); return }
    setBusy(true)
    try {
      const data = await verifyEmailChange(form.otp)
      onChanged?.(data.email)
      setNotice('Your email address was changed and verified. Use it the next time you sign in.')
      setPendingEmail('')
      setForm({ newEmail: '', password: '', otp: '' })
      setStep('view')
    } catch (error) {
      setErrors({ otp: error.fields?.otp || error.message })
    } finally { setBusy(false) }
  }

  const cancel = async () => {
    if (pendingEmail) await cancelEmailChange().catch(() => {})
    setPendingEmail(''); setErrors({}); setNotice(''); setForm({ newEmail: '', password: '', otp: '' }); setStep('view')
  }

  const fieldError = (name) => errors[name] && <small className="billing-field-error settings-field-error" role="alert">{errors[name]}</small>

  return (
    <ContentCard title="Email address" description="Your sign-in email. A new address is used only after you confirm it with a code.">
      <div className="profile-email-row">
        <Mail size={17} />
        <strong>{email || '—'}</strong>
        <span className={`profile-email-status ${verified ? 'is-verified' : 'is-unverified'}`}>{verified ? <><BadgeCheck size={14} />Verified</> : 'Not verified'}</span>
        {step === 'view' && <button className="secondary-button" onClick={() => { setNotice(''); setStep('form') }} type="button">Change email</button>}
      </div>
      {notice && <p className="settings-field-ok" role="status">{notice}</p>}
      {step === 'form' && (
        <div className="settings-form-grid profile-email-form" onKeyDown={onEnter(sendCode)} role="group" aria-label="Change email">
          <label><span>New email address</span><input aria-invalid={Boolean(errors.new_email)} autoComplete="email" onChange={update('newEmail')} type="email" value={form.newEmail} />{fieldError('new_email')}</label>
          <label><span>Current password</span><input aria-invalid={Boolean(errors.password)} autoComplete="current-password" onChange={update('password')} type="password" value={form.password} />{fieldError('password')}</label>
          {errors.form && <p className="billing-section-error" role="alert">{errors.form}</p>}
          <div className="profile-email-actions">
            <button className="secondary-button" onClick={cancel} type="button"><X size={15} />Cancel</button>
            <button className="primary-button" disabled={busy} onClick={sendCode} type="button">{busy ? <Loader2 size={15} /> : <Mail size={15} />}Send code</button>
          </div>
        </div>
      )}
      {step === 'code' && (
        <div className="settings-form-grid profile-email-form" onKeyDown={onEnter(verify)} role="group" aria-label="Verify new email">
          <p className="privacy-note">Enter the 6-digit code sent to <strong>{pendingEmail}</strong>. Your current email stays active until you do.</p>
          <label><span>Verification code</span><input aria-invalid={Boolean(errors.otp)} autoComplete="one-time-code" inputMode="numeric" maxLength={6} onChange={update('otp')} value={form.otp} />{fieldError('otp')}</label>
          <div className="profile-email-actions">
            <button className="secondary-button" onClick={cancel} type="button"><X size={15} />Cancel change</button>
            <button className="primary-button" disabled={busy} onClick={verify} type="button">{busy ? <Loader2 size={15} /> : <BadgeCheck size={15} />}Verify and change</button>
          </div>
        </div>
      )}
    </ContentCard>
  )
}

export default EmailChangeCard
