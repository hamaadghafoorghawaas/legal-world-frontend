import { useState } from 'react'
import { Link } from 'react-router-dom'
import Dialog from '../../components/Dialog'
import Sym from '../../components/Sym'
import { cancelAccountDeletion, downloadDataExport, fetchPrivacy, requestAccountDeletion } from '../../services/privacyService'
import { showErrorToast, showSuccessToast } from '../../utils/appToast'
import { Field } from '../billing/BillingParts'
import { Chip } from '../case-management/CaseParts'
import { useLoad } from '../clients/clientData'
import { EmptyState } from '../clients/ClientParts'
import { PasswordField, Section } from './SettingsParts'

function DeleteAccount({ deletion, onClose, onDone }) {
  const [password, setPassword] = useState('')
  const [word, setWord] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const isReady = password && agreed && word.trim() === deletion.confirmation_word
  const submit = async () => {
    if (!isReady || busy) return
    setBusy(true)
    setErrors({})
    try {
      await requestAccountDeletion({ password, confirmation: word.trim() })
      showSuccessToast('Your deletion request was received.')
      onDone()
      onClose()
    } catch (error) {
      setErrors(error.fields || { form: error.message })
      setBusy(false)
    }
  }
  const lost = [
    'You can no longer sign in, and your profile and settings are closed',
    ...(deletion.is_workspace_owner ? ['Your clients, cases, hearings, tasks, documents and invoices go with it'] : []),
    ...(deletion.has_team_members ? ['Your team loses access, because it depends on your account'] : []),
  ]
  return (
    <Dialog busy={busy} cancelLabel="Keep my account" className="st-dialog" footer={<button className="lw-btn is-primary st-red" disabled={busy || !isReady} type="submit">{busy ? 'Sending…' : 'Delete account'}</button>} onClose={onClose} onSubmit={submit} title="Delete your account permanently?">
      <p>Your account closes {deletion.waiting_days} days from now. Until then you can keep using it and change your mind.</p>
      <ul className="st-lost">{lost.map((text) => <li key={text}><Sym name="close" size={18} />{text}</li>)}</ul>
      <Field error={errors.confirmation} label={`Type ${deletion.confirmation_word} to confirm`}><input autoComplete="off" name="confirmation" onChange={(event) => setWord(event.target.value)} value={word} /></Field>
      <PasswordField error={errors.password} label="Your password" name="password" onChange={(value) => { setPassword(value); setErrors({}) }} value={password} />
      <label className="cl-check"><input checked={agreed} onChange={(event) => setAgreed(event.target.checked)} type="checkbox" />I understand this cannot be undone after {deletion.waiting_days} days.</label>
      {errors.form && <p className="is-alert" role="alert">{errors.form}</p>}
    </Dialog>
  )
}

function PrivacyTab() {
  const load = useLoad(fetchPrivacy)
  const [busy, setBusy] = useState('')
  const [deleting, setDeleting] = useState(false)
  if (!load.data) {
    return <section className="lw-card">{load.error
      ? <EmptyState action={<button className="lw-btn is-tonal" onClick={load.reload} type="button"><Sym name="refresh" size={20} />Try again</button>} icon="cloud_off" title="Couldn’t load this">Check your internet connection and try again.</EmptyState>
      : <div aria-label="Loading privacy settings" className="lw-skeleton-rows" role="status">{[1, 2, 3].map((row) => <div key={row}><i /><span><b /><b /></span></div>)}</div>}</section>
  }
  const { verification, deletion, policies } = load.data
  const run = async (name, action, message) => {
    setBusy(name)
    try { await action(); showSuccessToast(message); return true } catch (error) { showErrorToast(error.message); return false } finally { setBusy('') }
  }
  const parts = ['Profile and preferences', 'Sign-in history', 'Plan payments', ...(deletion.is_workspace_owner ? ['Clients', 'Cases and hearings', 'Tasks and reminders', 'Invoices'] : [])]
  const checks = [['Email', verification.email_verified, 'Verified', 'Not verified'], ['Two-step verification', verification.two_factor_enabled, 'On', 'Off'], ['Account approval', verification.account_approved, 'Approved', 'Waiting']]
  return (
    <>
      <Section detail="Download a copy of what Legal World keeps for you." title="Export your data">
        <ul aria-label="In the file" className="bf-tags">{parts.map((part) => <li key={part}><Chip icon="check">{part}</Chip></li>)}</ul>
        <p>You get one JSON file. Uploaded documents are not in it; download those from <Link className="lw-link" to="/documents">My Briefcase</Link>.</p>
        <button className="lw-btn is-primary" disabled={busy === 'export'} onClick={() => run('export', downloadDataExport, 'Your data was downloaded.')} type="button"><Sym name="download" size={20} />{busy === 'export' ? 'Preparing…' : 'Download my data'}</button>
      </Section>
      <Section detail="What has been confirmed on your account." title="Verification">
        <ul className="st-rows">{checks.map(([name, ok, yes, no]) => <li key={name}><div><b>{name}</b></div>{name.startsWith('Two') && !ok && <Link className="lw-link" to="/settings?tab=security">Turn on</Link>}<Chip icon={ok ? 'check_circle' : 'radio_button_unchecked'} tone={ok ? 'low' : ''}>{ok ? yes : no}</Chip></li>)}</ul>
      </Section>
      <Section detail="How we handle your data and account." title="Policies">
        <ul className="st-rows">{policies.map((policy) => <li key={policy.url}><Link to={policy.url}><b>{policy.label}</b><Sym name="chevron_right" size={20} /></Link></li>)}</ul>
      </Section>
      <Section className="is-danger" detail={`Closes your account after ${deletion.waiting_days} days.`} title="Delete account">
        {deletion.requested ? <>
          <p className="bf-warning" role="status"><Sym name="warning" size={20} /><span><b>Deletion requested on {deletion.requested_at}.</b> Your account closes on or after {deletion.scheduled_for}. Until then you can keep using it.</span></p>
          <button className="lw-btn is-outline" disabled={busy === 'undo'} onClick={async () => { if (await run('undo', cancelAccountDeletion, 'Your account stays open.')) load.reload() }} type="button"><Sym name="undo" size={20} />Withdraw request</button>
        </> : <>
          <p className="st-danger"><Sym name="warning" size={20} /><span><b>This cannot be undone after {deletion.waiting_days} days</b>Records we must keep by law, such as issued invoices and payments, may be kept for as long as it requires.</span></p>
          <div className="cl-actions"><button className="lw-btn is-outline st-red" onClick={() => setDeleting(true)} type="button"><Sym name="delete" size={20} />Delete account</button><small>Tip: export your data first.</small></div>
        </>}
      </Section>
      {deleting && <DeleteAccount deletion={deletion} onClose={() => setDeleting(false)} onDone={load.reload} />}
    </>
  )
}

export default PrivacyTab
