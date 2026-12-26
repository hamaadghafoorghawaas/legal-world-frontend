import { useEffect, useState } from 'react'
import Dialog from '../../components/Dialog'
import Sym from '../../components/Sym'
import { cancelEmailChange, requestEmailChange, verifyEmailChange } from '../../services/emailChangeService'
import { showSuccessToast } from '../../utils/appToast'
import { emailError } from '../../utils/settingsValidation'
import { Field } from '../billing/BillingParts'
import { Chip } from '../case-management/CaseParts'
import { PasswordField } from './SettingsParts'

const WAIT = 60

/** Step 1 sends a code to the new address, step 2 checks it. The old email works until then. */
function ChangeEmail({ current, pending, onClose, onChanged }) {
  const [sentTo, setSentTo] = useState(pending || '')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState('')
  const [wait, setWait] = useState(0)
  useEffect(() => {
    if (!wait) return undefined
    const timer = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  const run = async (name, action) => {
    if (busy) return
    setBusy(name)
    setErrors({})
    try { await action() } catch (error) { setErrors(Object.keys(error.fields || {}).length ? error.fields : { form: error.message }) } finally { setBusy('') }
  }
  const send = () => run('send', async () => {
    const data = await requestEmailChange(email.trim(), password)
    setSentTo(data.pending_email)
    setCode('')
    setWait(WAIT)
  })
  const submit = () => {
    if (sentTo) {
      if (code.length < 6) { setErrors({ otp: 'Enter the 6-digit code.' }); return }
      run('verify', async () => {
        const data = await verifyEmailChange(code)
        onChanged(data.email)
        showSuccessToast('Email changed. Use the new one the next time you sign in.')
        onClose()
      })
      return
    }
    const problem = email.trim() ? emailError(email) || (email.trim().toLowerCase() === String(current).toLowerCase() && 'This is already your email address.') : 'Enter the new email address.'
    if (problem || !password) { setErrors({ new_email: problem || '', password: password ? '' : 'Enter your password.' }); return }
    send()
  }
  const back = () => { setSentTo(''); setErrors({}); setCode('') }

  return (
    <Dialog busy={Boolean(busy)} cancelLabel={sentTo ? 'Back' : 'Cancel'} className="st-dialog" onCancel={sentTo ? back : onClose} onClose={onClose} onSubmit={submit} title="Change sign-in email"
      footer={<button className="lw-btn is-primary" disabled={Boolean(busy) || (sentTo && code.length < 6)} type="submit">{busy === 'verify' ? 'Checking…' : busy ? 'Sending…' : sentTo ? 'Verify and change' : 'Send code'}</button>}>
      <div className="st-steps"><Chip icon={sentTo ? 'check_circle' : 'mail'} tone={sentTo ? 'low' : 'new'}>1 · New email</Chip><Sym name="chevron_right" size={18} /><Chip icon="lock" tone={sentTo ? 'new' : ''}>2 · Enter code</Chip></div>
      {sentTo ? <>
        <p>We sent a 6-digit code to <b>{sentTo}</b>. It expires in 10 minutes.</p>
        <div className={`st-code ${errors.otp ? 'has-error' : ''}`} key="code">
          <input aria-invalid={Boolean(errors.otp)} aria-label="6-digit code" autoComplete="one-time-code" autoFocus inputMode="numeric" maxLength={6} name="otp" onChange={(event) => { setCode(event.target.value.replace(/\D/g, '').slice(0, 6)); setErrors({}) }} value={code} />
          {[0, 1, 2, 3, 4, 5].map((place) => <span aria-hidden="true" className={place === Math.min(code.length, 5) ? 'is-next' : undefined} key={place}>{code[place]}</span>)}
        </div>
        {errors.otp && <p className="is-alert" role="alert">{errors.otp}</p>}
        <p className="st-small">Didn’t get it? {wait ? `You can resend it in ${wait} s` : <button className="lw-link" onClick={password ? send : back} type="button">{password ? 'Resend code' : 'Send a new one'}</button>}</p>
        <p className="st-small">Your current email keeps working until the new one is verified. <button className="lw-link" onClick={() => run('stop', async () => { await cancelEmailChange(); showSuccessToast('Email change cancelled.'); onClose() })} type="button">Cancel this change</button></p>
      </> : <>
        <Field error={errors.new_email} hint="We will send a code to this address" label="New email"><input aria-invalid={Boolean(errors.new_email)} autoComplete="email" name="new_email" onChange={(event) => { setEmail(event.target.value); setErrors({}) }} type="email" value={email} /></Field>
        <PasswordField error={errors.password} hint="To make sure it is you" label="Your password" name="password" onChange={(value) => { setPassword(value); setErrors({}) }} value={password} />
      </>}
      {errors.form && <p className="is-alert" role="alert">{errors.form}</p>}
    </Dialog>
  )
}

export default ChangeEmail
