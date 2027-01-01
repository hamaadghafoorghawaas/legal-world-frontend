import { useState } from 'react'
import { Link } from 'react-router-dom'
import Dialog from '../../components/Dialog'
import Sym from '../../components/Sym'
import { PLAN_CONFIG, normalizePlanType } from '../../data/workspaceAccess'
import { fetchWorkspaceAIUsage } from '../../services/aiUsageService'
import { fetchBriefcaseSummary } from '../../services/briefcaseService'
import { fetchLawFirmTeamMembers } from '../../services/lawFirmService'
import { cancelSubscription, downloadReceipt, fetchBilling, resumeSubscription } from '../../services/subscriptionBillingService'
import { showErrorToast, showSuccessToast } from '../../utils/appToast'
import { formatDate, isPastDay } from '../../utils/datePreferences'
import { pakistanToday } from '../../utils/pakistanTime'
import { tokenReset, tokenShare } from '../../utils/tokenReset'
import { Chip } from '../case-management/CaseParts'
import { joinDots, plural, useLoad } from '../clients/clientData'
import { EmptyState, Panel } from '../clients/ClientParts'

const words = (value) => String(value || '').replace(/[_-]+/g, ' ').trim().replace(/\b\w/g, (letter) => letter.toUpperCase()) || '—'
const number = (value) => (value === null || value === undefined || value === '' || !Number.isFinite(Number(value)) ? null : Number(value))
const count = (value) => Number(value).toLocaleString('en-US')

function statusOf(plan, billing, overdue) {
  if (overdue) return ['high', 'error', 'Renewal overdue']
  const status = String(plan.subscription_status || '').toLowerCase()
  if (status === 'active') return billing?.cancelled_at ? ['medium', 'schedule', 'Ends soon'] : ['low', 'check_circle', 'Active']
  if (status === 'trial_active') return ['new', 'hourglass_top', 'Free trial']
  if (status === 'trial_expired') return ['high', 'error', 'Trial expired']
  return ['', 'info', words(status)]
}

function priceOf(plan) {
  const price = String(plan.selected_price ?? '').trim()
  if (!price) return '—'
  if (/custom/i.test(price)) return 'Custom'
  const amount = Number(price.replace(/[^\d.]/g, ''))
  return amount ? `PKR ${count(amount)} / ${plan.billing_cycle === 'yearly' ? 'year' : 'month'}` : price
}

/** A bar that turns amber from 80% and red when nothing is left. */
function Usage({ load, icon, title, used, limit, percent, detail, full, nearly, shareInTitle = false }) {
  const share = percent === null || percent === undefined ? null : Math.min(100, Math.max(0, percent))
  const tone = share >= 100 ? 'is-full' : share >= 80 ? 'is-near' : ''
  return (
    <article className={`st-usage ${tone}`}>
      <header><Sym name={icon} size={20} /><b>{title}</b><span>{load.loading ? 'Loading…' : load.error ? 'Not available' : limit ? <><b>{used}</b> of {limit}</> : <b>{used}</b>}</span></header>
      {!load.loading && !load.error && <>
        {share !== null && <div aria-label={`${title}: ${Math.round(share)}% used`} aria-valuemax={100} aria-valuemin={0} aria-valuenow={Math.round(share)} className="st-bar" role="progressbar"><i style={{ width: `${share}%` }} /></div>}
        <small>{tone && <Sym name={share >= 100 ? 'error' : 'warning'} size={16} />}{joinDots(!shareInTitle && share !== null && `${share < 10 ? Number(share.toFixed(1)) : Math.round(share)}% used`, tone === 'is-full' ? full : tone === 'is-near' ? nearly : detail)}</small>
      </>}
      {load.error && <button className="lw-link" onClick={load.reload} type="button">Try again</button>}
    </article>
  )
}

function ManageBilling({ billing, onClose, onChanged }) {
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async (action, message) => {
    setBusy(true)
    setError('')
    try { await action(); showSuccessToast(message); onChanged(); onClose() } catch (problem) { setError(problem.message); setBusy(false) }
  }
  const { payment_method: card } = billing
  const isActive = billing.subscription_status === 'active'
  const canCancel = billing.can_manage && isActive && !billing.cancelled_at
  const until = billing.renewal_date || 'the end of the paid period'
  const isLate = isPastDay(billing.renewal_date)
  // The server ends a cancelled plan on the renewal day itself.
  const endsNow = isLate || (billing.renewal_date && formatDate(billing.renewal_date) === formatDate(pakistanToday()))
  if (asking) {
    return (
      <Dialog busy={busy} cancelLabel="Keep subscription" className="is-small" footer={<button className="lw-btn is-primary st-red" disabled={busy} type="submit">{busy ? 'Cancelling…' : 'Cancel subscription'}</button>} key="ask" onCancel={() => setAsking(false)} onClose={onClose} onSubmit={() => run(cancelSubscription, 'Your plan will not renew.')} title="Cancel your subscription?">
        <p>{endsNow ? `Your paid period ${isLate ? 'ended on' : 'ends today,'} ${until}, so your access ends as soon as you cancel.` : `Your plan will not renew. You keep full access until ${until}, and you can resume before then.`}</p>{error && <p className="is-alert" role="alert">{error}</p>}
      </Dialog>
    )
  }
  return (
    <Dialog busy={busy} cancelLabel="Close" className="st-dialog" key="billing" onClose={onClose} onSubmit={() => { if (billing.cancelled_at && isActive && billing.can_manage) run(resumeSubscription, 'Your plan will renew again.') }} title="Manage billing"
      footer={billing.can_manage && isActive && billing.cancelled_at ? <button className="lw-btn is-primary" disabled={busy} type="submit">{busy ? 'Resuming…' : 'Resume subscription'}</button> : null}>
      <dl className="st-facts">
        <div><dt>Payment method</dt><dd>{card ? `${card.brand} ending ${card.last4}` : 'No card on file'}{card && <small>Expires {card.expiry}</small>}</dd></div>
        <div><dt>Billing email</dt><dd>{card?.billing_email || '—'}</dd></div>
        <div><dt>{billing.cancelled_at ? 'Access until' : isLate ? 'Renewal was due' : 'Next renewal'}</dt><dd>{(billing.cancelled_at ? billing.access_until : billing.renewal_date) || '—'}</dd></div>
      </dl>
      {!billing.can_manage && isActive && <p className="st-small">Only the workspace owner can cancel or change the plan.</p>}
      <p className="st-small">Prices are in Pakistani rupees. See the <Link className="lw-link" to={billing.terms_url}>Terms of Service</Link> and <Link className="lw-link" to={billing.refund_policy_url}>Refund Policy</Link>.</p>
      {canCancel && <button className="lw-link st-red" onClick={() => setAsking(true)} type="button">Cancel subscription</button>}
      {error && <p className="is-alert" role="alert">{error}</p>}
    </Dialog>
  )
}

function History({ load }) {
  const [busy, setBusy] = useState('')
  const payments = load.data?.payments || []
  const receipts = payments.filter((payment) => payment.can_download_receipt)
  const save = async (name, items) => {
    setBusy(name)
    try { for (const item of items) await downloadReceipt(item.id) } catch (error) { showErrorToast(error.message) } finally { setBusy('') }
  }
  return (
    <Panel action={receipts.length > 1 && <button className="lw-btn is-text" disabled={Boolean(busy)} onClick={() => save('all', receipts)} type="button"><Sym name="download" size={20} />{busy === 'all' ? 'Downloading…' : 'Download all'}</button>}
      empty={!payments.length && <EmptyState icon="receipt_long" title="No payments yet">Receipts for your Legal World plan will show here.</EmptyState>} load={load} title="Billing history and receipts">
      <table className="lw-table cl-table st-history">
        <thead><tr><th>Date</th><th>Description</th><th>Receipt no.</th><th>Amount</th><th>Status</th><th><span className="cl-hidden">Receipt</span></th></tr></thead>
        <tbody>{payments.map((payment) => <tr key={payment.id}>
          <td>{payment.date}</td><td data-label="Description">{payment.description}</td><td data-label="Receipt no.">{payment.receipt_number}</td><td data-label="Amount">{payment.amount || '—'}</td>
          <td data-label="Status"><Chip icon={payment.can_download_receipt ? 'check_circle' : 'schedule'} tone={payment.can_download_receipt ? 'low' : 'medium'}>{payment.status_display}</Chip></td>
          <td>{payment.can_download_receipt && <button aria-label={`Download receipt ${payment.receipt_number}`} className="lw-icon-btn" disabled={Boolean(busy)} onClick={() => save(payment.id, [payment])} title="Download receipt" type="button"><Sym className={busy === payment.id ? 'lw-spin' : ''} name={busy === payment.id ? 'progress_activity' : 'download'} size={20} /></button>}</td>
        </tr>)}</tbody>
      </table>
    </Panel>
  )
}

function PlanTab({ user, isFirm }) {
  const [managing, setManaging] = useState(false)
  const billing = useLoad(fetchBilling)
  const ai = useLoad(fetchWorkspaceAIUsage)
  const files = useLoad(fetchBriefcaseSummary)
  const team = useLoad(fetchLawFirmTeamMembers, isFirm)
  const plan = user.workspace?.subscription || {}
  const type = plan.plan_type ? normalizePlanType(plan.plan_type, user.workspace?.workspace_type) : ''
  const renewalDate = billing.data?.renewal_date || plan.renewal_date
  // The server's renewal_due is also true in the week before the date, so
  // overdue goes by the date itself, as the sidebar does.
  const isOverdue = String(plan.subscription_status).toLowerCase() === 'active' && !billing.data?.cancelled_at && isPastDay(renewalDate)
  const [tone, icon, status] = statusOf(plan, billing.data, isOverdue)
  const isTrial = String(plan.subscription_status).toLowerCase() === 'trial_active'
  const daysLeft = number(plan.trial_days_remaining)
  // An expired plan has no scheduled renewal to show; a cancelled one still
  // has access (and a real end date) until the period it was already paid for.
  const hasScheduledBilling = !['expired', 'trial_expired'].includes(String(billing.data?.subscription_status || plan.subscription_status).toLowerCase())
  const facts = [
    ['User type', isFirm ? 'Law firm' : 'Individual lawyer'], ['Billing type', words(plan.billing_cycle)], ['Price', priceOf(plan)],
    ...(isTrial
      ? [['Trial left', daysLeft === null ? '—' : plural(daysLeft, 'day')], ['Trial ends', plan.trial_end ? formatDate(plan.trial_end) : '—']]
      : [
          ['Payment', billing.data?.payment_method ? `Card ending ${billing.data.payment_method.last4}` : '—'],
          ...(hasScheduledBilling ? [[billing.data?.cancelled_at ? 'Access until' : isOverdue ? 'Renewal was due' : 'Next billing date', renewalDate ? formatDate(renewalDate) : '—']] : []),
        ]),
  ]
  const summary = ai.data?.summary || {}
  const aiShare = tokenShare(summary)
  const aiReset = tokenReset(summary.period_start)
  const space = files.data || {}
  const people = Array.isArray(team.data) ? team.data.filter((member) => member?.is_active !== false).length : null
  const seats = number(plan.user_limit)
  const caseLimit = number(plan.case_limit ?? plan.active_case_limit)
  const needsRenew = billing.data?.can_renew && (isOverdue || ['cancelled', 'trial_expired'].includes(String(plan.subscription_status).toLowerCase()))
  return (
    <>
      <section className="lw-card st-plan">
        <header><div><small>CURRENT PLAN</small><h2>{type ? `${PLAN_CONFIG[type]?.packageName || words(plan.plan_type)} plan` : 'No plan yet'}{plan.subscription_status && <Chip icon={icon} tone={tone}>{status}</Chip>}</h2></div>
          <div className="cl-actions"><button className="lw-btn is-outline" disabled={!billing.data} onClick={() => setManaging(true)} type="button">Manage billing</button><Link className="lw-btn is-primary" to="/settings/upgrade"><Sym name="bolt" size={20} />{needsRenew ? 'Renew plan' : 'Upgrade plan'}</Link></div></header>
        {isOverdue && <div className="cl-banner is-error st-overdue" role="status"><Sym name="error" size={20} /><p>Your renewal was due on <b>{formatDate(renewalDate)}</b> and has not been paid.{' '}
          {!billing.data ? '' : billing.data.can_renew ? 'Plans do not renew on their own. Choose Renew plan to pay and continue.' : billing.data.can_manage ? 'Contact Legal World to renew this plan.' : 'Ask the workspace owner to renew it.'}</p></div>}
        <dl className="st-facts">{facts.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
      </section>
      <section className="lw-card">
        <header className="lw-card-head"><div><h2>Usage</h2><p>What your workspace uses of its plan</p></div></header>
        <div className="st-usages">
          <Usage detail={space.storage_remaining_label} full="Storage is full. Delete files or upgrade to add more." icon="folder" limit={space.storage_limit_label} load={files} nearly={`Storage almost full · ${space.storage_remaining_label}`} percent={number(space.storage_usage_percent)} title="Storage" used={space.storage_used_label || '—'} />
          {isFirm && <Usage detail={seats !== null && people !== null ? `${plural(Math.max(0, seats - people), 'seat')} free` : ''} full="All seats in use. Upgrade to add people." icon="group" limit={seats && count(seats)} load={team} nearly={seats !== null && people !== null ? `${plural(Math.max(0, seats - people), 'seat')} free` : ''} percent={seats && people !== null ? (people / seats) * 100 : null} title="Team seats" used={people ?? '—'} />}
          <Usage detail={aiReset} full={joinDots('You have used all of this month’s AI allowance', aiReset)} icon="auto_awesome" load={ai} nearly={joinDots('Almost used up', aiReset)} percent={aiShare.percent} shareInTitle title="AI usage" used={number(summary.used_tokens) === null ? '—' : aiShare.label} />
          <Usage detail={joinDots(`${count(space.active_cases ?? 0)} active`, `${count(space.archived_cases ?? 0)} archived`, !caseLimit && 'no limit')} full="You reached your case limit." icon="work" limit={caseLimit && count(caseLimit)} load={files} nearly="Close to your case limit" percent={caseLimit ? ((space.cases_count || 0) / caseLimit) * 100 : null} title="Cases" used={count(space.cases_count ?? 0)} />
        </div>
      </section>
      <History load={billing} />
      {managing && billing.data && <ManageBilling billing={billing.data} onChanged={billing.reload} onClose={() => setManaging(false)} />}
    </>
  )
}

export default PlanTab
