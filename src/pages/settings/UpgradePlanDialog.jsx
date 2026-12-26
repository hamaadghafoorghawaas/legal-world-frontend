import { useState } from 'react'
import Dialog from '../../components/Dialog'
import Sym from '../../components/Sym'
import { ACCOUNT_TYPES, PLAN_CONFIG } from '../../data/workspaceAccess'
import { sendContactEmail } from '../../services/publicWebsiteService'
import { trackEvent } from '../../utils/analytics'
import { showSuccessToast } from '../../utils/appToast'

const { individualBasic, individualPro, lawFirmBasic, lawFirmPro, enterprise } = ACCOUNT_TYPES
const money = (value) => `PKR ${Number(value).toLocaleString('en-US')}`

/** Compare plans and ask for another one. The server cannot change a running plan, so the Legal World team does it. */
function UpgradePlanDialog({ user, currentType, cycle, isFirm, onClose }) {
  const [isYearly, setYearly] = useState(cycle === 'yearly')
  const types = isFirm ? [lawFirmBasic, lawFirmPro, enterprise] : [individualBasic, individualPro, lawFirmBasic]
  const [chosen, setChosen] = useState(() => types.find((type, index) => index > types.indexOf(currentType)) || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const plan = PLAN_CONFIG[chosen]
  const isCustom = plan?.monthlyPrice === 'Custom'
  const priceOf = (item) => (isYearly ? item.yearlyPrice : item.monthlyPrice)
  const nameOf = (item) => (item.packageName === 'Starter' && !isFirm ? 'Firm Starter' : item.packageName)

  const submit = async () => {
    if (!plan || busy) return
    setBusy(true)
    setError('')
    const price = isCustom ? 'custom price' : `${money(priceOf(plan))} per ${isYearly ? 'year' : 'month'}`
    try {
      await sendContactEmail({
        name: user.full_name || user.email, email: user.email, phone: user.phone || '', accountType: isFirm ? 'Law Firm' : 'Individual Lawyer',
        message: `Plan change request from Settings.\nCurrent plan: ${PLAN_CONFIG[currentType]?.label || 'none'}\nRequested plan: ${plan.label} (${price})`,
      })
      trackEvent('pricing_plan_selected', { plan_name: plan.packageName, audience: plan.userType, billing_cycle: isYearly ? 'yearly' : 'monthly', source: 'app_settings' })
      showSuccessToast(`Request sent. We will email you about the ${nameOf(plan)} plan.`)
      onClose()
    } catch (problem) {
      setError(problem.message)
      setBusy(false)
    }
  }
  return (
    <Dialog busy={busy} cancelLabel="Not now" className="st-upgrade" footer={<button className="lw-btn is-primary" disabled={!plan || busy} type="submit">{busy ? 'Sending…' : plan ? `Request ${nameOf(plan)}` : 'Choose a plan'}</button>} onClose={onClose} onSubmit={submit} title="Upgrade your plan">
      <div className="st-upgrade-top"><p>Prices in PKR.</p>
        <div aria-label="Billing" className="cl-segment" role="radiogroup">{[[false, 'Monthly'], [true, 'Yearly · save 2 months']].map(([key, label]) => <label key={label}><input checked={isYearly === key} name="cycle" onChange={() => setYearly(key)} type="radio" />{label}</label>)}</div></div>
      <div className="st-plans">{types.map((type) => {
        const item = PLAN_CONFIG[type]
        const isCurrent = type === currentType
        const custom = item.monthlyPrice === 'Custom'
        return (
          <article className={type === chosen ? 'is-chosen' : undefined} key={type}>
            <div><h3>{nameOf(item)}</h3>{isCurrent && <span className="lw-chip tone-low">Current</span>}</div>
            <p><strong>{custom ? 'Custom' : money(priceOf(item))}</strong>{!custom && ` / ${isYearly ? 'year' : 'month'}`}</p>
            <ul>{[item.seatsLabel, item.storageLabel, item.aiTokensLabel, ...(item.workspaceType === PLAN_CONFIG[individualBasic].workspaceType ? ['Cases, clients, hearings and billing'] : ['Conflict check', 'Team roles and permissions'])].map((text) => <li key={text}><Sym name="check" size={18} />{text}</li>)}</ul>
            <button aria-pressed={type === chosen} className={`lw-btn ${type === chosen ? 'is-tonal' : 'is-outline'}`} disabled={isCurrent} onClick={() => setChosen(type)} type="button">{isCurrent ? 'Current plan' : type === chosen ? 'Chosen' : `Choose ${nameOf(item)}`}</button>
          </article>
        )
      })}</div>
      <p className="st-small">Nothing is charged now. This sends your name, email and phone to the Legal World team, who will contact you to make the change.</p>
      {error && <p className="is-alert" role="alert">{error}</p>}
    </Dialog>
  )
}

export default UpgradePlanDialog
