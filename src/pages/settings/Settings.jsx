import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import Dialog from '../../components/Dialog'
import Sym from '../../components/Sym'
import { isFirmWorkspace } from '../../data/workspaceAccess'
import { showSuccessToast } from '../../utils/appToast'
import { validatePasswordChange } from '../../utils/settingsValidation'
import { Path } from '../briefcase/BriefcaseParts'
import { useLoad } from '../clients/clientData'
import { EmptyState } from '../clients/ClientParts'
import InvoiceTab from './InvoiceTab'
import NotificationsTab from './NotificationsTab'
import PlanTab from './PlanTab'
import PreferencesTab from './PreferencesTab'
import PrivacyTab from './PrivacyTab'
import ProfileTab from './ProfileTab'
import SecurityTab from './SecurityTab'
import { FIELDS, TABS, changedText, loadSettings, request, saveSettings, settingsErrors } from './settingsData'

const NO_PASSWORD = { current_password: '', new_password: '', confirm_password: '' }
const VIEWS = { profile: ProfileTab, invoice: InvoiceTab, security: SecurityTab, notifications: NotificationsTab, preferences: PreferencesTab }
const same = (a, b) => a === b || (!a?.file && !b?.file && JSON.stringify(a) === JSON.stringify(b))

function SettingsForm({ tab, start }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [user, setUser] = useState(start.user)
  const [saved, setSaved] = useState(start.values)
  const [edits, setEdits] = useState({})
  const [password, setPassword] = useState(NO_PASSWORD)
  const [errors, setErrors] = useState({})
  const [saveError, setSaveError] = useState('')
  const [busy, setBusy] = useState(false)
  const [target, setTarget] = useState(null)
  const root = useRef(null)
  const isFirm = isFirmWorkspace()

  const values = { ...saved, ...edits }
  const changed = (FIELDS[tab] || []).filter(([name]) => name in edits && !same(edits[name], saved[name]))
  const names = changed.map(([name]) => name)
  const hasPassword = tab === 'security' && Object.values(password).some(Boolean)
  const isDirty = names.length > 0 || hasPassword

  const clear = (keys) => setErrors((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !keys.some((name) => key === name || (name === 'bank_accounts' && /-\d+$/.test(key))))))
  const form = {
    values, saved, errors, changed: names,
    set: (next) => { setEdits((current) => ({ ...current, ...next })); clear(Object.keys(next)); setSaveError('') },
    fail: (name, text) => setErrors((current) => ({ ...current, [name]: text })),
  }
  const passwordForm = { values: password, errors, set: (next) => { setPassword((current) => ({ ...current, ...next })); clear(Object.keys(next)); setSaveError('') } }

  // Closing the page and any link in the app ask first while something is not saved.
  useEffect(() => {
    if (!isDirty) return undefined
    const warn = (event) => { event.preventDefault() }
    const onClick = (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = event.target.closest?.('a[href]')
      if (!link || link.target === '_blank' || link.hasAttribute('download')) return
      const url = new URL(link.href, window.location.href)
      const path = `${url.pathname}${url.search}${url.hash}`
      if (url.origin !== window.location.origin || path === `${window.location.pathname}${window.location.search}${window.location.hash}`) return
      event.preventDefault()
      event.stopPropagation()
      setTarget({ to: path })
    }
    window.addEventListener('beforeunload', warn)
    document.addEventListener('click', onClick, true)
    return () => {
      window.removeEventListener('beforeunload', warn)
      document.removeEventListener('click', onClick, true)
    }
  }, [isDirty])
  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: 'start' })
  }, [location.hash, tab])

  // Keep the open tab in view where the bar scrolls.
  useEffect(() => {
    const button = root.current?.querySelector('.st-tabs [aria-pressed="true"]')
    if (button) button.parentElement.scrollLeft += button.getBoundingClientRect().left - button.parentElement.getBoundingClientRect().left - 40
  }, [tab])

  const discard = () => { setEdits({}); setPassword(NO_PASSWORD); setErrors({}); setSaveError('') }
  const go = ({ to, state }) => { setTarget(null); navigate(to, { state }) }
  const showErrors = (found) => {
    setErrors(found)
    const order = Object.keys(found)
    setTimeout(() => {
      const field = [...(root.current?.querySelectorAll('[name]') || [])].find((item) => order.includes(item.name))
      field?.scrollIntoView({ block: 'center' })
      field?.focus({ preventScroll: true })
    }, 0)
  }

  /** Saves the open tab. "only" is 'password' for the button under the password fields. */
  const save = async (only) => {
    if (busy || !isDirty) return false
    const fields = only === 'password' ? [] : names
    const found = { ...settingsErrors(values, fields), ...(hasPassword ? validatePasswordChange(password) : {}) }
    if (Object.keys(found).length) { showErrors(found); setTarget(null); return false }
    setBusy(true)
    setSaveError('')
    setErrors({})
    try {
      await saveSettings(values, fields, (part, nextUser) => {
        setSaved((current) => ({ ...current, ...part }))
        setEdits((current) => Object.fromEntries(Object.entries(current).filter(([name]) => !(name in part))))
        if (nextUser) setUser(nextUser)
      })
      if (hasPassword) {
        await request('/account/password/change/', { method: 'POST', body: password })
        setPassword(NO_PASSWORD)
        setUser((current) => ({ ...current, password_changed_at: new Date().toISOString() }))
      }
      showSuccessToast(only === 'password' ? 'Password updated.' : 'Settings saved.')
      return true
    } catch (error) {
      // Problems with a field show under it; the rest shows on top.
      const known = Object.entries(error.fields || {}).filter(([name]) => name in password || (names.includes(name) && name !== 'bank_accounts'))
      setSaveError(known.length ? 'Some changes could not be saved. Check the fields marked in red.' : Object.values(error.fields || {})[0] || error.message)
      if (known.length) showErrors(Object.fromEntries(known))
      else window.scrollTo({ top: 0 })
      setTarget(null)
      return false
    } finally {
      setBusy(false)
    }
  }

  // Not a <form>: the dialogs of these tabs have their own, and forms cannot sit inside each other.
  const onKeyDown = (event) => {
    const { target: field } = event
    if (event.key !== 'Enter' || event.defaultPrevented || event.nativeEvent.isComposing || field.tagName !== 'INPUT' || ['checkbox', 'radio', 'file'].includes(field.type) || field.closest('[role="dialog"]')) return
    event.preventDefault()
    save(field.name in password ? 'password' : undefined)
  }

  const View = VIEWS[tab]
  const status = isDirty ? ['edit', changedText([...changed.map(([, name]) => name), ...(hasPassword ? ['Password'] : [])])] : ['cloud', 'No unsaved changes']
  return (
    <div className="st-body" ref={root}>
      <nav aria-label="Settings sections" className="lw-card st-tabs"><div className="lw-tabs cl-tabs">
        {TABS.map(([key, label]) => <button aria-pressed={tab === key} key={key} onClick={() => {
          if (key === tab) return
          const next = { to: `/settings?tab=${key}`, state: location.state }
          if (isDirty) setTarget(next)
          else { discard(); go(next) }
        }} type="button">{label}</button>)}
      </div></nav>
      {saveError && <div className="cl-banner is-error bf-error" role="alert"><Sym name="error" size={20} /><p>{saveError}</p></div>}

      {View ? <div className="st-form" onKeyDown={onKeyDown}>
        <View busy={busy} form={form} isFirm={isFirm} onEmailChanged={(email) => setUser((current) => ({ ...current, email, is_verified: true }))} onSavePassword={() => save('password')} password={passwordForm} user={user} />
      </div> : <div className="st-form">{tab === 'privacy' ? <PrivacyTab /> : <PlanTab isFirm={isFirm} user={user} />}</div>}

      {View && <footer className={`cl-savebar ${isDirty ? 'is-dirty' : ''}`}>
        <span role="status"><Sym name={status[0]} size={18} />{status[1]}</span>
        <button className="lw-btn is-text" disabled={busy || !isDirty} onClick={discard} type="button">Cancel</button>
        <button className="lw-btn is-primary" disabled={busy || !isDirty} onClick={() => save()} type="button"><Sym className={busy ? 'lw-spin' : ''} name={busy ? 'progress_activity' : 'check'} size={20} />{busy ? 'Saving…' : 'Save Changes'}</button>
      </footer>}

      {target && <Dialog busy={busy} cancelLabel="Keep editing" className="is-small" footer={<><button className="lw-btn is-outline" disabled={busy} onClick={() => { discard(); go(target) }} type="button">Discard</button><button className="lw-btn is-primary" disabled={busy} type="submit">{busy ? 'Saving…' : 'Save'}</button></>} onClose={() => setTarget(null)} onSubmit={async () => { if (await save()) go(target) }} title="Save your changes?">
        <p>{status[1]}, but not saved yet.</p>
      </Dialog>}
    </div>
  )
}

function Settings() {
  const [params] = useSearchParams()
  const { state } = useLocation()
  const load = useLoad(loadSettings)
  const asked = params.get('tab')
  const tab = TABS.some(([key]) => key === asked) ? asked : 'profile'
  const backTo = state?.returnTo || '/dashboard'
  const isForm = tab in VIEWS
  return (
    <section aria-label="Settings" className={`lw-dash cl-page bf-page st-page ${isForm ? 'cl-add' : ''}`}>
      <header className="cl-head"><div><Path steps={[[state?.returnLabel?.replace(/^Back to /, '') || 'Dashboard', backTo]]}>Settings</Path><h1>Settings</h1><p>Your profile, invoice branding, security and plan. Changes apply after you save.</p></div></header>
      {load.data ? <SettingsForm start={load.data} tab={tab} />
        : <section className="lw-card">{load.error
          ? <EmptyState action={<button className="lw-btn is-tonal" onClick={load.reload} type="button"><Sym name="refresh" size={20} />Try again</button>} icon="cloud_off" title="We couldn’t load your settings">Check your internet connection and try again.</EmptyState>
          : <div aria-label="Loading settings" className="lw-skeleton-rows" role="status">{[1, 2, 3, 4, 5].map((row) => <div key={row}><i /><span><b /><b /></span></div>)}</div>}</section>}
    </section>
  )
}

export default Settings
