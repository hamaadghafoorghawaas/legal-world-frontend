import { useState } from 'react'
import Dialog from '../../components/Dialog'
import Sym from '../../components/Sym'
import { signOutOtherSessions } from '../../services/privacyService'
import { showSuccessToast } from '../../utils/appToast'
import { formatDateTime } from '../../utils/datePreferences'
import { passwordRuleStatus } from '../../utils/settingsValidation'
import { Switch } from '../billing/BillingParts'
import { Chip } from '../case-management/CaseParts'
import { joinDots, useLoad } from '../clients/clientData'
import { EmptyState } from '../clients/ClientParts'
import { deviceName, isPhone, request } from './settingsData'
import { PasswordField, Section } from './SettingsParts'

const STRENGTH = ['', 'Weak password', 'Fair password', 'Good password', 'Strong password']

function Password({ password, user, busy, onSave }) {
  const { values, errors, set } = password
  const rules = passwordRuleStatus(values.new_password)
  const met = values.new_password ? rules.filter((rule) => rule.met).length : 0
  const field = (name) => ({ error: errors[name], name, value: values[name], onChange: (value) => set({ [name]: value }) })
  return (
    <Section detail={user.password_changed_at ? `Last changed ${formatDateTime(user.password_changed_at, '')}.` : 'Use one you do not use anywhere else.'} title="Change password">
      {/* Its own form, with the email it belongs to: otherwise the browser's password manager types the email into the search at the top. */}
      <form className="st-password" onSubmit={(event) => event.preventDefault()}>
        <input autoComplete="username" hidden name="username" readOnly type="email" value={user.email || ''} />
        <div>
          <PasswordField label="Current password" {...field('current_password')} />
          <PasswordField autoComplete="new-password" label="New password" {...field('new_password')} />
          <PasswordField autoComplete="new-password" label="Confirm new password" {...field('confirm_password')} />
        </div>
        <div>
          <div className="st-strength">
            <div aria-hidden="true" className={met === 4 ? 'is-good' : undefined}>{rules.map((rule, index) => <i className={index < met ? 'is-on' : undefined} key={rule.key} />)}</div>
            <span aria-live="polite">{STRENGTH[met]}</span>
            <ul>{rules.map((rule) => <li className={rule.met ? 'is-met' : undefined} key={rule.key}><Sym name={rule.met ? 'check_circle' : 'radio_button_unchecked'} size={18} />{rule.label}<span className="cl-hidden">{rule.met ? ' – done' : ' – missing'}</span></li>)}</ul>
          </div>
          <button className="lw-btn is-outline" disabled={busy || !(values.new_password || values.confirm_password)} onClick={onSave} type="button"><Sym name="lock" size={20} />{busy ? 'Updating…' : 'Update password'}</button>
        </div>
      </form>
    </Section>
  )
}

function Sessions() {
  const history = useLoad(() => request('/account/login-history/').then((data) => (Array.isArray(data) ? data : data.results || [])))
  const [count, setCount] = useState(5)
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const signOut = async () => {
    setBusy(true)
    setError('')
    try {
      await signOutOtherSessions()
      setAsking(false)
      showSuccessToast('Signed out everywhere else.')
    } catch (problem) { setError(problem.message) } finally { setBusy(false) }
  }
  const list = history.data || []
  return (
    <Section detail="Where your account was used. If you do not know one, sign out everywhere else and change your password." title="Recent sign-ins">
      {history.error ? <EmptyState action={<button className="lw-btn is-tonal" onClick={history.reload} type="button"><Sym name="refresh" size={20} />Try again</button>} icon="cloud_off" title="Couldn’t load your sign-ins" />
        : history.loading ? <div aria-label="Loading sign-ins" className="lw-skeleton-rows" role="status">{[1, 2, 3].map((row) => <div key={row}><i /><span><b /><b /></span></div>)}</div>
          : list.length ? <ul className="st-rows">{list.slice(0, count).map((item) => (
            <li key={item.id}><i><Sym name={isPhone(item.user_agent) ? 'smartphone' : 'computer'} size={20} /></i><div><b>{deviceName(item.user_agent)}</b><small>{joinDots(item.location || item.ip_address, formatDateTime(item.created_at, item.created_at_display))}</small></div>
              {/success/i.test(item.status || 'success') ? <Chip icon="check_circle" tone="low">Signed in</Chip> : <Chip icon="error" tone="high">{item.status}</Chip>}</li>
          ))}</ul> : <p>No sign-ins recorded yet.</p>}
      <div className="cl-actions">
        <button className="lw-btn is-outline" onClick={() => setAsking(true)} type="button"><Sym name="logout" size={20} />Sign out of all other sessions</button>
        {list.length > count && <button className="lw-btn is-text" onClick={() => setCount(count + 10)} type="button">Show older</button>}
      </div>
      {asking && <Dialog busy={busy} className="is-small" footer={<button className="lw-btn is-primary" disabled={busy} type="submit">{busy ? 'Signing out…' : 'Sign out others'}</button>} onClose={() => setAsking(false)} onSubmit={signOut} title="Sign out everywhere else?">
        <p>Every other browser and device signed in to your account will be signed out. You stay signed in here.</p>{error && <p className="is-alert" role="alert">{error}</p>}
      </Dialog>}
    </Section>
  )
}

function SecurityTab({ form, user, password, busy, onSavePassword }) {
  const isOn = form.values.mfa_enabled
  const isSaved = !form.changed.includes('mfa_enabled')
  return (
    <>
      <Password busy={busy} onSave={onSavePassword} password={password} user={user} />
      <Section detail="Ask for a code as well as your password when someone signs in." title="Two-step verification">
        <Switch checked={isOn} detail={isSaved ? (isOn ? `We email a 6-digit code to ${user.email} at each sign-in.` : 'Only your password protects your account now.') : `Save your changes to turn it ${isOn ? 'on' : 'off'}.`} onChange={(checked) => form.set({ mfa_enabled: checked })} title={`Two-step verification${isSaved ? ` is ${isOn ? 'on' : 'off'}` : ''}`} />
      </Section>
      <Sessions />
    </>
  )
}

export default SecurityTab
