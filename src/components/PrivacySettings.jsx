import { useEffect, useState } from 'react'
import { AlertTriangle, BadgeCheck, CheckCircle2, Download, ExternalLink, Loader2, LogOut, ShieldAlert, Trash2, Undo2, XCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import ContentCard from './ContentCard'
import { cancelAccountDeletion, downloadDataExport, fetchPrivacy, requestAccountDeletion, signOutOtherSessions } from '../services/privacyService'

function StatusItem({ ok, label, okText, noText }) {
  return (
    <div className={`privacy-status ${ok ? 'is-ok' : 'is-missing'}`}>
      {ok ? <CheckCircle2 size={17} /> : <XCircle size={17} />}
      <span>{label}</span>
      <strong>{ok ? okText : noText}</strong>
    </div>
  )
}

/** Settings > Privacy & account. */
function PrivacySettings() {
  const [overview, setOverview] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState('')
  const [confirmSignOut, setConfirmSignOut] = useState(false)
  const [deleteDialog, setDeleteDialog] = useState(false)
  const [deleteForm, setDeleteForm] = useState({ password: '', confirmation: '' })
  const [deleteErrors, setDeleteErrors] = useState({})

  useEffect(() => {
    let active = true
    fetchPrivacy()
      .then((data) => { if (active) setOverview(data) })
      .catch((requestError) => { if (active) setError(requestError.message) })
    return () => { active = false }
  }, [])

  const run = async (key, action, successNotice) => {
    setBusy(key)
    setError('')
    setNotice('')
    try {
      const result = await action()
      if (result) setOverview(result)
      if (successNotice) setNotice(successNotice)
      return true
    } catch (requestError) {
      setError(requestError.message)
      return false
    } finally {
      setBusy('')
    }
  }

  const submitDeletion = async (event) => {
    event.preventDefault()
    const word = overview.deletion.confirmation_word
    const errors = {}
    if (!deleteForm.password) errors.password = 'Enter your password.'
    if (deleteForm.confirmation.trim() !== word) errors.confirmation = `Type ${word} to confirm.`
    setDeleteErrors(errors)
    if (Object.keys(errors).length) return
    setBusy('delete')
    try {
      setOverview(await requestAccountDeletion(deleteForm))
      setDeleteDialog(false)
      setDeleteForm({ password: '', confirmation: '' })
      setNotice('Your deletion request was received.')
    } catch (requestError) {
      setDeleteErrors(requestError.fields || { form: requestError.message })
    } finally {
      setBusy('')
    }
  }

  if (!overview) {
    return (
      <ContentCard title="Privacy & account" description="Your data, sessions and account.">
        {error ? <p className="billing-section-error" role="alert"><AlertTriangle size={15} />{error}</p> : <p className="billing-section-loading" role="status"><Loader2 size={15} />Loading…</p>}
      </ContentCard>
    )
  }

  const { verification, sessions, deletion, policies } = overview

  return (
    <section aria-label="Privacy and account settings" className="settings-grid privacy-settings-grid">
      {(error || notice) && (
        <p className={error ? 'billing-section-error privacy-message' : 'privacy-message is-success'} role={error ? 'alert' : 'status'}>
          {error ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}{error || notice}
        </p>
      )}

      <ContentCard title="Verification status" description="What has been confirmed on your account.">
        <div className="privacy-status-list">
          <StatusItem label={`Email (${verification.email})`} noText="Not verified" ok={verification.email_verified} okText="Verified" />
          <StatusItem label="Two-factor authentication" noText="Off" ok={verification.two_factor_enabled} okText="On" />
          <StatusItem label="Account approval" noText="Pending" ok={verification.account_approved} okText="Approved" />
        </div>
        {!verification.two_factor_enabled && <Link className="secondary-button privacy-inline-action" to="/settings?tab=security"><BadgeCheck size={15} />Turn on two-factor authentication</Link>}
      </ContentCard>

      <ContentCard title="Sessions" description="Recent sign-ins to your account.">
        {sessions.recent_sign_ins.length ? (
          <ul className="privacy-session-list">
            {sessions.recent_sign_ins.map((item, index) => (
              <li key={`${item.date}-${index}`}>
                <strong>{item.method} sign-in · {item.status}</strong>
                <span>{item.date}{item.location ? ` · ${item.location}` : ''}</span>
                {item.device && <small>{item.device}</small>}
              </li>
            ))}
          </ul>
        ) : <p className="billing-history-empty">No sign-ins recorded yet.</p>}
        {sessions.signed_out_others_at && <p className="privacy-note">Other sessions last signed out on {sessions.signed_out_others_at}.</p>}
        <button className="secondary-button privacy-inline-action" disabled={busy === 'signout'} onClick={() => setConfirmSignOut(true)} type="button"><LogOut size={15} />Sign out of all other sessions</button>
      </ContentCard>

      <ContentCard title="Export your data" description="Download a copy of what Legal World stores for your account.">
        <p className="privacy-note">
          The file (JSON) includes your profile, preferences, sign-in history and subscription payments.
          {deletion.is_workspace_owner ? ' As the workspace owner it also includes your clients, cases, hearings, tasks and invoices.' : ''}
          {' '}Uploaded documents are not included; download them from Documents.
        </p>
        <button className="secondary-button privacy-inline-action" disabled={busy === 'export'} onClick={() => run('export', downloadDataExport, 'Your data export was downloaded.')} type="button">
          {busy === 'export' ? <Loader2 size={15} /> : <Download size={15} />}Export data
        </button>
      </ContentCard>

      <ContentCard title="Delete account" description="Ask for your account and its data to be deleted.">
        {deletion.requested ? (
          <div className="privacy-deletion-pending" role="status">
            <ShieldAlert size={18} />
            <div>
              <strong>Deletion requested on {deletion.requested_at}.</strong>
              <p>Your account will be closed on or after {deletion.scheduled_for}. Until then you can keep using it and withdraw the request.</p>
            </div>
            <button className="secondary-button" disabled={busy === 'undo'} onClick={() => run('undo', cancelAccountDeletion, 'Your deletion request was withdrawn.')} type="button"><Undo2 size={15} />Withdraw request</button>
          </div>
        ) : (
          <>
            <p className="privacy-note">
              After you ask, there is a {deletion.waiting_days}-day waiting period in which you can keep using the account and change your mind.
              After that the account is closed and you can no longer sign in. Records that must be kept for legal or accounting reasons, such as issued invoices and payments, may be kept for as long as the law requires; see Data Retention in the <Link to="/website/privacy-policy">Privacy Policy</Link>.
              {deletion.is_workspace_owner ? (deletion.has_team_members
                ? ' You own this workspace: export your data first, and tell your team members, because their access depends on your account.'
                : ' Export your data first if you want to keep a copy of your clients, cases and invoices.') : ''}
            </p>
            <button className="danger-button privacy-inline-action" onClick={() => { setDeleteErrors({}); setDeleteDialog(true) }} type="button"><Trash2 size={15} />Delete account</button>
          </>
        )}
      </ContentCard>

      <ContentCard title="Policies" description="How Legal World handles your data and account.">
        <ul className="privacy-policy-links">
          {policies.map((policy) => <li key={policy.url}><Link to={policy.url}><ExternalLink size={14} />{policy.label}</Link></li>)}
        </ul>
      </ContentCard>

      {confirmSignOut && (
        <div className="action-modal-backdrop" role="presentation">
          <section aria-label="Sign out of other sessions" aria-modal="true" className="action-modal" role="dialog">
            <div className="action-modal-heading">
              <span className="action-modal-icon is-warning"><LogOut size={21} /></span>
              <div><strong>Sign out of all other sessions?</strong><p>Every other browser and device signed in to your account will be signed out. You stay signed in here.</p></div>
            </div>
            <div className="action-modal-actions">
              <button className="secondary-button" onClick={() => setConfirmSignOut(false)} type="button">Cancel</button>
              <button className="primary-button" disabled={busy === 'signout'} onClick={async () => { if (await run('signout', signOutOtherSessions, 'All other sessions were signed out.')) setConfirmSignOut(false) }} type="button">{busy === 'signout' ? <Loader2 size={15} /> : <LogOut size={15} />}Sign out others</button>
            </div>
          </section>
        </div>
      )}

      {deleteDialog && (
        <div className="action-modal-backdrop" role="presentation">
          <form aria-label="Delete account" aria-modal="true" className="action-modal privacy-delete-modal" noValidate onSubmit={submitDeletion} role="dialog">
            <div className="action-modal-heading">
              <span className="action-modal-icon is-warning"><Trash2 size={21} /></span>
              <div><strong>Delete your account?</strong><p>After {deletion.waiting_days} days your account is closed and you can no longer sign in. You can withdraw the request before then.</p></div>
            </div>
            <label><span>Password</span><input aria-invalid={Boolean(deleteErrors.password)} autoComplete="current-password" onChange={(event) => setDeleteForm((current) => ({ ...current, password: event.target.value }))} type="password" value={deleteForm.password} />{deleteErrors.password && <small className="billing-field-error settings-field-error" role="alert">{deleteErrors.password}</small>}</label>
            <label><span>Type {deletion.confirmation_word} to confirm</span><input aria-invalid={Boolean(deleteErrors.confirmation)} autoComplete="off" onChange={(event) => setDeleteForm((current) => ({ ...current, confirmation: event.target.value }))} value={deleteForm.confirmation} />{deleteErrors.confirmation && <small className="billing-field-error settings-field-error" role="alert">{deleteErrors.confirmation}</small>}</label>
            {deleteErrors.form && <p className="billing-section-error" role="alert"><AlertTriangle size={15} />{deleteErrors.form}</p>}
            <div className="action-modal-actions">
              <button className="secondary-button" onClick={() => setDeleteDialog(false)} type="button">Keep my account</button>
              <button className="danger-button" disabled={busy === 'delete'} type="submit">{busy === 'delete' ? <Loader2 size={15} /> : <Trash2 size={15} />}Request deletion</button>
            </div>
          </form>
        </div>
      )}
    </section>
  )
}

export default PrivacySettings
