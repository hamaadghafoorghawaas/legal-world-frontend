import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  Check,
  ChevronDown,
  Crown,
  Folder,
  Headphones,
  Lock,
  Minus,
  MonitorSmartphone,
  Plus,
  Sparkles,
  ShieldCheck,
  UserRound,
  UsersRound,
  X,
} from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import WatchGuide from '../components/WatchGuide'
import SubscriptionCheckoutDialog from '../components/SubscriptionCheckoutDialog'
import { ACCOUNT_TYPES, getStoredSubscriptionState, isFirmWorkspace, saveSubscriptionPayload } from '../data/workspaceAccess'
import { asPlanList, formatMinorPkr } from '../data/subscriptionPlans'
import { beginSafepayCheckout } from '../services/paymentService'
import { fetchBilling, fetchSubscriptionPlans, requestPlanChange } from '../services/subscriptionBillingService'
import { trackConversion, trackEvent } from '../utils/analytics'
import PricingTerms from '../components/PricingTerms'

const sharedPlanFeatures = [
  'Ask Lex AI',
  'AI Drafting Assistant',
  'Legal Research Workspace',
  'AI Document Review',
  'AI Case Summaries',
  'Clients & Cases Management',
  'Secure Legal Document Vault',
  'Task & Reminder Management',
  'Calendar & Hearing Tracking',
  'Billing & Invoices',
  'Technical Support',
]
// Firm plans add the shared-practice tools individual plans do not include.
const firmPlanFeatures = [...sharedPlanFeatures.slice(0, -1), 'Conflict Check', 'Team & Role Permissions', 'Technical Support']

const fallbackPlans = [
  {
    audience: 'Individual Lawyer',
    name: 'Basic',
    color: 'blue',
    monthly: 'PKR 1,500',
    yearly: 'PKR 15,000',
    route: '/signup/individual',
    button: 'Start Free Trial',
    workspace: ACCOUNT_TYPES.individualBasic,
    features: ['1 User', '5 GB Storage', '100K AI Tokens / Month', ...sharedPlanFeatures],
  },
  {
    audience: 'Individual Lawyer',
    name: 'Pro',
    color: 'blue',
    popular: true,
    monthly: 'PKR 3,000',
    yearly: 'PKR 30,000',
    route: '/signup/individual',
    button: 'Start Free Trial',
    workspace: ACCOUNT_TYPES.individualPro,
    features: ['1 User', '25 GB Storage', '500K AI Tokens / Month', ...sharedPlanFeatures],
  },
  {
    audience: 'Law Firm',
    name: 'Starter',
    color: 'green',
    monthly: 'PKR 15,000',
    yearly: 'PKR 150,000',
    route: '/signup/law-firm',
    button: 'Book Demo',
    workspace: ACCOUNT_TYPES.lawFirmBasic,
    features: ['Up to 5 Users', '100 GB Storage', '1M AI Tokens / Month', ...firmPlanFeatures],
  },
  {
    audience: 'Law Firm',
    name: 'Growth',
    color: 'purple',
    monthly: 'PKR 30,000',
    yearly: 'PKR 300,000',
    route: '/signup/law-firm',
    button: 'Book Demo',
    workspace: ACCOUNT_TYPES.lawFirmPro,
    features: ['Up to 20 Users', '500 GB Storage', '5M AI Tokens / Month', ...firmPlanFeatures],
  },
  {
    audience: 'Law Firm',
    name: 'Enterprise',
    color: 'orange',
    monthly: 'Custom Pricing',
    yearly: 'Custom Pricing',
    route: '/website/contact',
    button: 'Contact Sales',
    workspace: ACCOUNT_TYPES.enterprise,
    features: ['Custom Users', 'Custom Storage', 'Custom AI Tokens / Month', ...firmPlanFeatures],
  },
]

function getPriceNumber(price) {
  return price === 'Custom Pricing' ? 'custom' : Number(price.replace(/[^\d]/g, ''))
}

// Law Firm plans are seat-priced: the plan's monthly/yearly figure is the
// per-seat price, multiplied by the number of seats chosen.
function planAmountLabel(plan, billingCycle, seats = 1) {
  const price = billingCycle === 'yearly' ? plan.yearly : plan.monthly
  if (price === 'Custom Pricing' || seats <= 1) return price
  const perSeat = getPriceNumber(price)
  return Number.isFinite(perSeat) ? `PKR ${(perSeat * seats).toLocaleString('en-US')}` : price
}

function parseSeatLimit(value) {
  const parsed = Number.parseInt(value, 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null
}

function planTotal(plan, billingCycle, seats) {
  const perSeat = getPriceNumber(billingCycle === 'yearly' ? plan.yearly : plan.monthly)
  return Number.isFinite(perSeat) ? perSeat * seats : NaN
}

const CAPACITY_PATTERNS = {
  users: /^(?:up to )?(\d+)\s*users?$/i,
  storage: /^(\d+(?:\.\d+)?)\s*gb\s*storage$/i,
  tokens: /^(\d+(?:\.\d+)?)\s*([km])\s*ai\s*tokens?\s*\/\s*month$/i,
}

/** Pulls the "N Users / N GB Storage / N(K|M) AI Tokens" lines a plan's
 * feature list always starts with into structured values, so the pricing
 * card can show them as capacity rows instead of plain checklist bullets. */
function splitCapacityFeatures(features) {
  let baseUsers = null
  let storageGb = null
  let tokens = null
  const rest = []
  for (const feature of features || []) {
    const text = String(feature).trim()
    const usersMatch = text.match(CAPACITY_PATTERNS.users)
    const storageMatch = text.match(CAPACITY_PATTERNS.storage)
    const tokensMatch = text.match(CAPACITY_PATTERNS.tokens)
    if (usersMatch) baseUsers = Number(usersMatch[1])
    else if (storageMatch) storageGb = Number(storageMatch[1])
    else if (tokensMatch) tokens = Number(tokensMatch[1]) * (tokensMatch[2].toLowerCase() === 'm' ? 1_000_000 : 1_000)
    else rest.push(feature)
  }
  return { baseUsers, storageGb, tokens, rest }
}

function formatTokenCount(value) {
  if (!Number.isFinite(value) || value <= 0) return null
  if (value >= 1_000_000) return `${+(value / 1_000_000).toFixed(value % 1_000_000 ? 1 : 0)}M`
  if (value >= 1_000) return `${+(value / 1_000).toFixed(value % 1_000 ? 1 : 0)}K`
  return String(Math.round(value))
}

function formatGb(value) {
  if (!Number.isFinite(value) || value <= 0) return null
  return Number.isInteger(value) ? String(value) : value.toFixed(1)
}

// Mirrors the flat-plan planChange() note below, but compares total price
// (per-seat price x seat count) so a seat-count-only change is also priced.
function teamPlanChange(currentPlan, currentSeats, targetPlan, targetSeats, billingCycle, isPayingCustomer) {
  if (!isPayingCustomer || !currentPlan) return null
  const currentTotal = planTotal(currentPlan, billingCycle, currentSeats)
  const targetTotal = planTotal(targetPlan, billingCycle, targetSeats)
  if (!Number.isFinite(currentTotal) || !Number.isFinite(targetTotal) || currentTotal === targetTotal) return null
  const difference = targetTotal - currentTotal
  const perPeriod = billingCycle === 'monthly' ? 'month' : 'year'
  return difference > 0
    ? { kind: 'upgrade', button: 'Upgrade Team Plan', note: `PKR ${difference.toLocaleString('en-US')} more per ${perPeriod} than your current plan` }
    : { kind: 'downgrade', button: 'Switch Team Plan', note: `PKR ${Math.abs(difference).toLocaleString('en-US')} less per ${perPeriod} than your current plan` }
}

const SEAT_MIN = 1
const SEAT_MAX = 500
const SEAT_HOLD_DELAY_MS = 400
const SEAT_HOLD_INTERVAL_MS = 60
const SEAT_WARNING_DURATION_MS = 3000

function capitalizeWords(value) {
  return String(value || '').replace(/\b\w/g, (char) => char.toUpperCase())
}

/** Seat type dropdown + seats stepper for the Team pricing card: a listbox
 * (not a native <select>, which can't be themed) and a press-and-hold
 * stepper with a directly editable seat count. */
function TeamSeatControls({ disabled, perSeatMonthly, planKey, plans, seats, selectedPlan, setSeats, setSelectedPlanKey }) {
  const [seatTypeOpen, setSeatTypeOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(() => Math.max(0, plans.findIndex((plan) => (plan.planKey || plan.workspace) === planKey)))
  const [seatsText, setSeatsText] = useState(String(seats))
  const [priorSeats, setPriorSeats] = useState(seats)
  const [warning, setWarning] = useState(null)
  const seatTypeRef = useRef(null)
  const triggerRef = useRef(null)
  const seatsRef = useRef(seats)
  const warningTimeoutRef = useRef(null)
  const holdTimeoutRef = useRef(null)
  const holdIntervalRef = useRef(null)
  const pointerActivatedRef = useRef(false)

  useEffect(() => { seatsRef.current = seats }, [seats])
  // The seat count can also change from outside (e.g. a plan switch resets
  // it), so keep the editable text in sync without an effect: React's own
  // "adjusting state when a prop changes" pattern.
  if (seats !== priorSeats) {
    setPriorSeats(seats)
    setSeatsText(String(seats))
  }

  useEffect(() => {
    if (!seatTypeOpen) return undefined
    const onClickOutside = (event) => { if (seatTypeRef.current && !seatTypeRef.current.contains(event.target)) setSeatTypeOpen(false) }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [seatTypeOpen])

  useEffect(() => () => {
    clearTimeout(warningTimeoutRef.current)
    clearTimeout(holdTimeoutRef.current)
    clearInterval(holdIntervalRef.current)
  }, [])

  const clamp = (value) => Math.min(SEAT_MAX, Math.max(SEAT_MIN, value))

  const showWarning = () => {
    setWarning(`Seats must be between ${SEAT_MIN} and ${SEAT_MAX}.`)
    clearTimeout(warningTimeoutRef.current)
    warningTimeoutRef.current = setTimeout(() => setWarning(null), SEAT_WARNING_DURATION_MS)
  }

  const stopHold = () => {
    clearTimeout(holdTimeoutRef.current)
    clearInterval(holdIntervalRef.current)
  }

  const stepSeats = (delta) => {
    const current = seatsRef.current
    const next = clamp(current + delta)
    if (next === current) { showWarning(); stopHold(); return }
    seatsRef.current = next
    setSeats(next)
  }

  const commitSeatsText = (value) => {
    const parsed = Number.parseInt(value, 10)
    if (!Number.isFinite(parsed)) { setSeatsText(String(seatsRef.current)); return }
    const clamped = clamp(parsed)
    if (clamped !== parsed) showWarning()
    seatsRef.current = clamped
    setSeats(clamped)
    setSeatsText(String(clamped))
  }

  const startHold = (delta) => {
    pointerActivatedRef.current = true
    stepSeats(delta)
    holdTimeoutRef.current = setTimeout(() => {
      holdIntervalRef.current = setInterval(() => stepSeats(delta), SEAT_HOLD_INTERVAL_MS)
    }, SEAT_HOLD_DELAY_MS)
  }

  const onStepClick = (delta) => {
    if (pointerActivatedRef.current) { pointerActivatedRef.current = false; return }
    stepSeats(delta)
  }

  const selectPlan = (key) => {
    setSelectedPlanKey(key)
    setSeatTypeOpen(false)
    triggerRef.current?.focus()
  }

  const onTriggerKeyDown = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      setActiveIndex(Math.max(0, plans.findIndex((plan) => (plan.planKey || plan.workspace) === planKey)))
      setSeatTypeOpen(true)
    }
  }

  const onMenuKeyDown = (event) => {
    if (event.key === 'Escape') { event.preventDefault(); setSeatTypeOpen(false); triggerRef.current?.focus(); return }
    if (event.key === 'Tab') { setSeatTypeOpen(false); return }
    if (event.key === 'ArrowDown') { event.preventDefault(); setActiveIndex((index) => Math.min(plans.length - 1, index + 1)) }
    if (event.key === 'ArrowUp') { event.preventDefault(); setActiveIndex((index) => Math.max(0, index - 1)) }
    if (event.key === 'Home') { event.preventDefault(); setActiveIndex(0) }
    if (event.key === 'End') { event.preventDefault(); setActiveIndex(plans.length - 1) }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      const plan = plans[activeIndex]
      if (plan) selectPlan(plan.planKey || plan.workspace)
    }
  }

  const activeOptionId = `team-seat-type-option-${activeIndex}`

  return (
    <div className="pricing-team-row">
      <div className="pricing-team-col">
        <span className="pricing-team-col-label">Seat type</span>
        <div className={`pricing-seat-select ${seatTypeOpen ? 'is-open' : ''}`} ref={seatTypeRef}>
          <button
            aria-activedescendant={seatTypeOpen ? activeOptionId : undefined}
            aria-expanded={seatTypeOpen}
            aria-haspopup="listbox"
            className="pricing-seat-select-trigger"
            disabled={disabled}
            onClick={() => { setActiveIndex(Math.max(0, plans.findIndex((plan) => (plan.planKey || plan.workspace) === planKey))); setSeatTypeOpen((open) => !open) }}
            onKeyDown={onTriggerKeyDown}
            ref={triggerRef}
            type="button"
          >
            <span>{capitalizeWords(selectedPlan.name)}</span>
            <ChevronDown size={16} />
          </button>
          {seatTypeOpen && (
            <ul className="lw-pop pricing-seat-select-menu" onKeyDown={onMenuKeyDown} role="listbox" tabIndex={-1}>
              {plans.map((plan, index) => {
                const key = plan.planKey || plan.workspace
                const planPerSeat = getPriceNumber(plan.monthly)
                return (
                  <li
                    aria-selected={key === planKey}
                    className={`${key === planKey ? 'is-selected' : ''} ${index === activeIndex ? 'is-active' : ''}`}
                    id={`team-seat-type-option-${index}`}
                    key={key}
                    onMouseDown={(event) => { event.preventDefault(); selectPlan(key) }}
                    onMouseEnter={() => setActiveIndex(index)}
                    role="option"
                  >
                    <span className="pricing-seat-select-option-name">
                      <span>{capitalizeWords(plan.name)}</span>
                      {Number.isFinite(planPerSeat) && <small>PKR {planPerSeat.toLocaleString('en-US')} / seat</small>}
                    </span>
                    {key === planKey && <Check size={14} />}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>

      <div className="pricing-team-col">
        <span className="pricing-team-col-label">Seats</span>
        <div className="pricing-team-stepper">
          <button
            aria-label="Remove one seat"
            disabled={disabled || seats <= SEAT_MIN}
            onClick={() => onStepClick(-1)}
            onPointerDown={() => startHold(-1)}
            onPointerLeave={stopHold}
            onPointerUp={stopHold}
            type="button"
          ><Minus size={16} /></button>
          <input
            aria-label="Number of seats"
            disabled={disabled}
            inputMode="numeric"
            maxLength={4}
            onBlur={() => commitSeatsText(seatsText)}
            onChange={(event) => setSeatsText(event.target.value.replace(/\D/g, '').slice(0, 4))}
            onKeyDown={(event) => {
              if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur() }
              if (event.key === 'ArrowUp') { event.preventDefault(); stepSeats(1) }
              if (event.key === 'ArrowDown') { event.preventDefault(); stepSeats(-1) }
            }}
            value={seatsText}
          />
          <button
            aria-label="Add one seat"
            disabled={disabled || seats >= SEAT_MAX}
            onClick={() => onStepClick(1)}
            onPointerDown={() => startHold(1)}
            onPointerLeave={stopHold}
            onPointerUp={stopHold}
            type="button"
          ><Plus size={16} /></button>
        </div>
      </div>

      <p aria-live="polite" className={`pricing-team-seat-note ${warning ? 'is-warning' : ''}`}>
        {warning || `${capitalizeWords(selectedPlan.name)} seats cost ${Number.isFinite(perSeatMonthly) ? `PKR ${perSeatMonthly.toLocaleString('en-US')}` : 'custom pricing'} each. Choose ${SEAT_MIN} to ${SEAT_MAX} seats.`}
      </p>
    </div>
  )
}

function TeamPricingCard({
  billingCycle,
  busy,
  canManage,
  canRenew,
  currentPlanType,
  currentSeats,
  isCurrentTeamSeatPlan,
  isPayingCustomer,
  isPublicPricing,
  onChoose,
  plans,
  renewalDate,
  seats,
  selectedPlanKey,
  setSeats,
  setSelectedPlanKey,
}) {
  const selectedPlan = plans.find((plan) => (plan.planKey || plan.workspace) === selectedPlanKey) || plans[0]
  if (!selectedPlan) return null
  const planKey = selectedPlan.planKey || selectedPlan.workspace
  const perSeatMonthly = getPriceNumber(selectedPlan.monthly)
  const perSeatYearly = getPriceNumber(selectedPlan.yearly)
  const total = planTotal(selectedPlan, billingCycle, seats)
  const discountPct = Number.isFinite(perSeatMonthly) && perSeatMonthly > 0 && Number.isFinite(perSeatYearly)
    ? Math.round((1 - perSeatYearly / (perSeatMonthly * 12)) * 100)
    : 0
  const atMonthlyRateTotal = Number.isFinite(perSeatMonthly) ? perSeatMonthly * 12 * seats : NaN

  const { baseUsers, storageGb, tokens, rest: checklistFeatures } = splitCapacityFeatures(selectedPlan.features)
  const perSeatStorageGb = baseUsers ? formatGb(storageGb / baseUsers) : formatGb(storageGb)
  const perSeatTokens = baseUsers ? formatTokenCount(tokens / baseUsers) : formatTokenCount(tokens)

  const currentPlan = isCurrentTeamSeatPlan ? plans.find((plan) => (plan.planKey || plan.workspace) === currentPlanType) : null
  const change = teamPlanChange(currentPlan, currentSeats, selectedPlan, seats, billingCycle, isPayingCustomer)
  const isExactlyCurrent = isCurrentTeamSeatPlan && planKey === currentPlanType && seats === currentSeats
  const busyKey = `${planKey}-${billingCycle}-${seats}`
  const isBusy = busy === busyKey
  const renewBlocked = !isPublicPricing && isExactlyCurrent && canRenew === false

  const buttonLabel = isPublicPricing
    ? 'Book Demo'
    : isExactlyCurrent
      ? 'Renew now'
      : change
        ? change.button
        : isPayingCustomer
          ? 'Choose Team'
          : 'Start Free Trial'

  return (
    <article className="pricing-plan-card is-green pricing-team-card">
      <div className="pricing-plan-icon"><UsersRound size={28} /></div>
      <span>Law Firm</span>
      <h2>Team</h2>
      <p className="pricing-team-tagline">For law firms and chambers.</p>

      <div className="pricing-team-price">
        <strong className="pricing-team-total">
          {Number.isFinite(total) ? `PKR ${total.toLocaleString('en-US')}` : 'Custom Pricing'}
          <small>{billingCycle === 'monthly' ? ' /month' : ' /year'}</small>
        </strong>
        {Number.isFinite(perSeatMonthly) && (
          <em className="pricing-team-per-seat">
            PKR {(billingCycle === 'yearly' ? Math.round(perSeatYearly / 12) : perSeatMonthly).toLocaleString('en-US')} per seat per month on average
          </em>
        )}
        <span className="pricing-team-seat-summary">{seats} seat{seats !== 1 ? 's' : ''}, billed {billingCycle === 'monthly' ? 'monthly' : 'yearly'}</span>
        {billingCycle === 'yearly' && discountPct > 0 && Number.isFinite(atMonthlyRateTotal) && (
          <div className="pricing-team-savings">
            <span className="pricing-team-strike">At monthly rates PKR {atMonthlyRateTotal.toLocaleString('en-US')}/yr</span>
            <mark>{discountPct}% off · Save PKR {(atMonthlyRateTotal - total).toLocaleString('en-US')}/year</mark>
          </div>
        )}
      </div>

      <TeamSeatControls
        perSeatMonthly={perSeatMonthly}
        planKey={planKey}
        plans={plans}
        seats={seats}
        selectedPlan={selectedPlan}
        setSeats={setSeats}
        setSelectedPlanKey={setSelectedPlanKey}
      />

      {(perSeatStorageGb || perSeatTokens) && (
        <div className="pricing-team-capacity">
          {perSeatStorageGb && <div className="pricing-team-capacity-row"><span><Folder size={16} />Document vault</span><strong>{perSeatStorageGb} GB per seat</strong></div>}
          {perSeatTokens && <div className="pricing-team-capacity-row"><span><Sparkles size={16} />Ask Lex AI</span><strong>{perSeatTokens} tokens per seat / month</strong></div>}
          <div className="pricing-team-capacity-row"><span><UserRound size={16} />Team members</span><strong>{seats} seat{seats !== 1 ? 's' : ''}</strong></div>
        </div>
      )}

      <ul>
        {checklistFeatures.map((feature) => (
          <li key={feature}><Check size={16} />{feature}</li>
        ))}
      </ul>

      <div className="pricing-team-footer">
        {change && !isExactlyCurrent && !isPublicPricing && <small className="pricing-plan-difference">{change.note}</small>}
        <button
          className="pricing-select-button"
          disabled={isBusy || renewBlocked || (!isPublicPricing && canManage === false)}
          onClick={() => onChoose(selectedPlan, seats)}
          type="button"
        >
          {isBusy ? 'Checking…' : buttonLabel}
        </button>
        {!isPublicPricing && canManage === false && <small>Only the workspace owner can manage this plan.</small>}
        {renewBlocked && <small>Active until {renewalDate || 'your renewal date'}. You can renew closer to then.</small>}
      </div>
    </article>
  )
}

function selectPlan(plan, billingCycle = 'monthly', shouldNavigate = true) {
  const isEnterprise = plan.name === 'Enterprise'
  const selectedCycle = isEnterprise ? 'enterprise' : billingCycle
  const selectedPrice = selectedCycle === 'yearly' ? plan.yearly : plan.monthly

  saveSubscriptionPayload({
    account_type: plan.workspace,
    plan_type: plan.workspace,
    workspace_type: isEnterprise ? 'enterprise' : plan.audience === 'Law Firm' ? 'law_firm' : 'individual',
    billing_cycle: selectedCycle,
    selected_price: getPriceNumber(selectedPrice),
    subscription_period: selectedCycle === 'yearly' ? 'year' : selectedCycle === 'enterprise' ? 'custom' : 'month',
    payment_status: isEnterprise ? 'sales_requested' : 'payment_pending',
    subscription_status: isEnterprise ? 'Sales Review' : 'trial_active',
  })
  if (shouldNavigate) {
    window.location.assign(plan.route)
  }
}

function UpgradePlan() {
  const [billingCycle, setBillingCycle] = useState('monthly')
  const [plans, setPlans] = useState(fallbackPlans.map((plan, index) => ({
    ...plan,
    id: `fallback-${index}`,
    planKey: plan.workspace,
    enterprise: plan.workspace === ACCOUNT_TYPES.enterprise,
  })))
  const [billing, setBilling] = useState(null)
  const [plansLoading, setPlansLoading] = useState(true)
  const [actionError, setActionError] = useState('')
  const [actionNotice, setActionNotice] = useState('')
  const [planBusy, setPlanBusy] = useState('')
  const [checkout, setCheckout] = useState(null)
  const [salesModal, setSalesModal] = useState(null)
  const [demoComingSoon, setDemoComingSoon] = useState(null)
  const [salesSubmitted, setSalesSubmitted] = useState(false)
  const [teamPlanKey, setTeamPlanKey] = useState('')
  const [teamSeats, setTeamSeats] = useState(0)
  const location = useLocation()
  const isPublicPricing = location.pathname === '/pricing'
  // Signed in, the workspace's own plan is marked instead of offering it again.
  const subscriptionState = isPublicPricing ? { billingCycle: '', planType: '', status: '' } : getStoredSubscriptionState()
  const currentPlanType = billing?.plan_type || subscriptionState.planType
  const currentBillingCycle = billing?.billing_cycle || subscriptionState.billingCycle || 'monthly'
  const currentSubscriptionStatus = billing?.subscription_status || subscriptionState.status
  // A paying customer is not offered a free trial; plans above theirs read
  // "Upgrade to …" with the extra cost, plans below read "Switch to …".
  const isPayingCustomer = Boolean(currentPlanType) && Boolean(currentSubscriptionStatus) && !['trial_active', 'trial_expired', 'expired', 'cancelled', 'sales_review'].includes(currentSubscriptionStatus)
  const currentPlan = plans.find((plan) => (plan.planKey || plan.workspace) === currentPlanType)
  const planPrice = (plan) => getPriceNumber(billingCycle === 'monthly' ? plan.monthly : plan.yearly)
  const planChange = (plan) => {
    if (!isPayingCustomer || !currentPlan || plan.audience !== currentPlan.audience) return null
    const difference = planPrice(plan) - planPrice(currentPlan)
    if (Number.isNaN(difference) || difference === 0) return null
    return difference > 0
      ? { button: `Upgrade to ${plan.name}`, note: `PKR ${difference.toLocaleString('en-US')} more per ${billingCycle === 'monthly' ? 'month' : 'year'} than your ${currentPlan.name} plan` }
      : { button: `Switch to ${plan.name}`, note: `PKR ${Math.abs(difference).toLocaleString('en-US')} less per ${billingCycle === 'monthly' ? 'month' : 'year'} than your ${currentPlan.name} plan` }
  }
  // Plans for the visitor's own kind of account come first: individual lawyers
  // (and visitors) see individual plans first, firms see firm plans first.
  const audienceOrder = !isPublicPricing && isFirmWorkspace() ? ['Law Firm', 'Individual Lawyer'] : ['Individual Lawyer', 'Law Firm']
  // The plan's audience, not its key, says who it is for: keys are typed by an admin.
  const visiblePlans = isPublicPricing
    ? plans
    : plans.filter((plan) => plan.enterprise || plan.audience === audienceOrder[0])
  const planGroups = audienceOrder
    .map((audience) => ({ audience, plans: visiblePlans.filter((plan) => plan.audience === audience) }))
    .filter((group) => group.plans.length)
  const teamSeatPlans = visiblePlans.filter((plan) => plan.audience === 'Law Firm' && !plan.enterprise)
  const currentSeats = parseSeatLimit(billing?.user_limit) || 1
  const isCurrentTeamSeatPlan = Boolean(currentPlanType) && teamSeatPlans.some((plan) => (plan.planKey || plan.workspace) === currentPlanType)
  // Derived (not stored) defaults: the user's own selection (teamPlanKey/teamSeats
  // state) wins once they touch the dropdown/stepper; until then this tracks the
  // firm's current plan/seat count, or the first available seat type.
  const defaultTeamPlan = teamSeatPlans.find((plan) => (plan.planKey || plan.workspace) === currentPlanType) || teamSeatPlans[0]
  const effectiveTeamPlanKey = teamSeatPlans.some((plan) => (plan.planKey || plan.workspace) === teamPlanKey)
    ? teamPlanKey
    : (defaultTeamPlan?.planKey || defaultTeamPlan?.workspace || '')
  const effectiveTeamSeats = teamSeats || (isCurrentTeamSeatPlan ? currentSeats : 1)

  useEffect(() => {
    let active = true
    const requests = [fetchSubscriptionPlans()]
    if (!isPublicPricing) requests.push(fetchBilling())
    Promise.all(requests)
      .then(([planPayload, billingPayload]) => {
        if (!active) return
        const mapped = asPlanList(planPayload)
        if (mapped.length) setPlans(mapped.map((plan) => ({ ...plan, workspace: plan.planKey })))
        if (billingPayload) {
          setBilling(billingPayload)
          setBillingCycle(billingPayload.billing_cycle === 'yearly' ? 'yearly' : 'monthly')
        }
      })
      .catch((error) => { if (active) setActionError(error.message || 'Unable to load subscription plans.') })
      .finally(() => { if (active) setPlansLoading(false) })
    return () => { active = false }
  }, [isPublicPricing])
  const closeSalesModal = () => {
    setSalesModal(null)
    setSalesSubmitted(false)
  }
  const closeDemoComingSoon = () => setDemoComingSoon(null)
  const submitSalesForm = (event) => {
    event.preventDefault()
    trackConversion('contact_sales_submission', { plan_name: salesModal || 'unknown', source: isPublicPricing ? 'public_pricing' : 'app_pricing' })
    setSalesSubmitted(true)
  }
  const handlePlanClick = async (plan, seats = 1) => {
    const isLawFirmPlan = plan.audience === 'Law Firm' && !plan.enterprise
    const effectiveSeats = isLawFirmPlan ? Math.max(1, Math.round(seats)) : 1
    trackEvent('pricing_plan_selected', {
      plan_name: plan.name,
      audience: plan.audience,
      billing_cycle: billingCycle,
      seats: effectiveSeats,
      source: isPublicPricing ? 'public_pricing' : 'app_pricing',
    })

    if (!isPublicPricing) {
      if (plan.enterprise) {
        setSalesModal(plan.name)
        return
      }
      const planKey = plan.planKey || plan.workspace
      const amountLabel = planAmountLabel(plan, billingCycle, effectiveSeats)
      setActionError('')
      setActionNotice('')
      setPlanBusy(`${planKey}-${billingCycle}-${effectiveSeats}`)
      try {
        if (planKey === currentPlanType && billingCycle === currentBillingCycle && (!isLawFirmPlan || effectiveSeats === currentSeats)) {
          if (billing && !billing.can_renew) {
            setActionError(`Your plan is already active${billing.renewal_date ? ` until ${billing.renewal_date}` : ''}. You can renew closer to that date.`)
            return
          }
          setCheckout({
            planKey,
            planName: plan.name,
            billingCycle,
            seats: effectiveSeats,
            amountLabel,
            title: billing?.subscription_status === 'active' ? 'Renew your subscription' : 'Activate your subscription',
          })
          return
        }
        const result = await requestPlanChange(planKey, billingCycle, effectiveSeats)
        if (result.next_action === 'checkout') {
          setCheckout({
            planKey,
            planName: plan.name,
            billingCycle,
            seats: effectiveSeats,
            amountLabel: result.amount_minor ? formatMinorPkr(result.amount_minor) : amountLabel,
            title: result.change_type === 'upgrade' ? 'Confirm immediate upgrade' : 'Activate selected plan',
            description: result.detail,
          })
        } else {
          // A downgrade/cycle change can't apply mid-period and nothing is
          // saved for later - just relay the backend's "come back after your
          // current period ends" message as-is.
          setActionNotice(result.detail || 'Come back once your current plan expires to switch to this plan.')
        }
      } catch (error) {
        setActionError(error.message || 'Unable to change this plan.')
      } finally {
        setPlanBusy('')
      }
      return
    }

    if (plan.audience === 'Law Firm' && plan.name !== 'Enterprise') {
      setDemoComingSoon(plan.name)
      return
    }

    if (plan.audience === 'Law Firm') {
      selectPlan(plan, billingCycle, false)
      setSalesModal(plan.name)
      return
    }

    selectPlan(plan, billingCycle)
  }

  return (
    <section className={`pricing-page ${isPublicPricing ? 'is-public' : 'is-inside-app lw-dash'}`} aria-label="Legal World pricing">
      {isPublicPricing ? (
        <header className="pricing-nav">
          <Link aria-label="Go to Legal World homepage" className="pricing-brand" to="/">
            <img src="/legal-world-logo.jpg" alt="Legal World" />
            <div>
              <strong>LEGAL WORLD</strong>
              <span>AI Powered Legal Operating System</span>
            </div>
          </Link>
          <nav>
            <a href="#plans">Product</a>
            <a href="#plans">Features</a>
            <a className="is-active" href="#plans">Pricing</a>
            <a href="#support">Resources</a>
            <a href="#support">About Us</a>
          </nav>
          <div className="pricing-nav-actions">
            <span><ShieldCheck size={17} />Secure. Trusted. Built for Legal Professionals.</span>
            <Link to="/login">Sign In</Link>
          </div>
        </header>
      ) : (
        <header className="add-case-header">
          <div>
            <Link className="add-case-back" to="/settings"><ArrowLeft size={14} />Back to Settings</Link>
            <h1>Upgrade Plan</h1>
            <p>Choose more storage, users, and AI capacity for your workspace.</p>
          </div>
          <div className="add-case-header-actions">
            <WatchGuide moduleKey="UpgradePlan" />
            <Link className="secondary-button" to="/settings">Cancel</Link>
          </div>
        </header>
      )}

      <div className="pricing-container">
        <section className="pricing-hero">
          <h1>Choose the Right Plan for Your Legal Practice</h1>
          <p>{isPayingCustomer ? `You are on the ${currentPlan?.name || 'current'} plan. Compare plans and change when you need more.` : 'Start with a 7-day free trial. Cancel anytime.'}</p>
          <div className="pricing-toggle" aria-label="Billing cycle">
            <button className={billingCycle === 'monthly' ? 'is-active' : ''} onClick={() => setBillingCycle('monthly')} type="button">Monthly</button>
            <button className={billingCycle === 'yearly' ? 'is-active' : ''} onClick={() => setBillingCycle('yearly')} type="button">Yearly</button>
            <span>Save 16.67%</span>
            <small><ArrowLeft size={14} />Save more with yearly billing</small>
          </div>
        </section>

        <section className="pricing-plan-grid" id="plans" aria-label="Packages">
          {plansLoading && <p className="billing-section-loading">Loading current plans…</p>}
          {actionError && <p className="billing-section-error" role="alert">{actionError}</p>}
          {actionNotice && <p className="billing-section-success" role="status">{actionNotice}</p>}
          {planGroups.map((group) => [
            <h2 className="pricing-group-heading" key={`heading-${group.audience}`}>{group.audience === 'Law Firm' ? 'For law firms' : 'For individual lawyers'}</h2>,
            group.audience === 'Law Firm' && teamSeatPlans.length > 0 && (
              <TeamPricingCard
                billingCycle={billingCycle}
                busy={planBusy}
                canManage={isPublicPricing || !billing ? true : billing.can_manage}
                canRenew={isPublicPricing || !billing ? true : billing.can_renew}
                currentPlanType={currentPlanType}
                currentSeats={currentSeats}
                isCurrentTeamSeatPlan={isCurrentTeamSeatPlan}
                isPayingCustomer={isPayingCustomer}
                isPublicPricing={isPublicPricing}
                key="team-seat-card"
                onChoose={handlePlanClick}
                plans={teamSeatPlans}
                renewalDate={billing?.renewal_date}
                seats={effectiveTeamSeats}
                selectedPlanKey={effectiveTeamPlanKey}
                setSeats={setTeamSeats}
                setSelectedPlanKey={setTeamPlanKey}
              />
            ),
            ...group.plans.filter((plan) => !(group.audience === 'Law Firm' && !plan.enterprise)).map((plan) => {
            const price = billingCycle === 'monthly' ? plan.monthly : plan.yearly
            const planKey = plan.planKey || plan.workspace
            const isCurrentPlan = Boolean(currentPlanType) && planKey === currentPlanType
            const isCurrentSelection = isCurrentPlan && billingCycle === currentBillingCycle
            const change = planChange(plan)
            const busy = planBusy === `${planKey}-${billingCycle}`
            const renewBlocked = !isPublicPricing && isCurrentSelection && billing && !billing.can_renew
            const buttonLabel = !isPublicPricing && isCurrentSelection
              ? billing?.subscription_status === 'active' ? 'Renew now' : 'Activate plan'
              : !isPublicPricing && isCurrentPlan
                ? `Switch to ${billingCycle === 'yearly' ? 'yearly' : 'monthly'} billing`
                : change
                  ? change.button
                  : isPayingCustomer && plan.button === 'Start Free Trial' ? `Choose ${plan.name}` : plan.button

            const { baseUsers: planUsers, storageGb: planStorageGb, tokens: planTokens, rest: planChecklist } = splitCapacityFeatures(plan.features)
            const planStorageLabel = formatGb(planStorageGb)
            const planTokensLabel = formatTokenCount(planTokens)

            return (
              <article aria-current={isCurrentPlan ? 'true' : undefined} className={`pricing-plan-card is-${plan.color} ${plan.popular ? 'is-popular' : ''} ${isCurrentPlan ? 'is-current' : ''}`} key={planKey}>
                {isCurrentPlan ? <div className="pricing-popular pricing-current"><BadgeCheck size={14} />CURRENT PLAN</div> : plan.popular && <div className="pricing-popular"><BadgeCheck size={14} />MOST POPULAR</div>}
                <div className="pricing-plan-icon">
                  {plan.name === 'Enterprise' ? <Crown size={28} /> : plan.audience === 'Law Firm' ? <UsersRound size={28} /> : <UserRound size={28} />}
                </div>
                <span>{plan.audience}</span>
                <h2>{plan.name}</h2>
                <strong>{price}<small>{price === 'Custom Pricing' ? '' : billingCycle === 'monthly' ? ' /month' : ' /year'}</small></strong>
                {price !== 'Custom Pricing' && <em>{billingCycle === 'monthly' ? plan.yearly : plan.monthly}{billingCycle === 'monthly' ? ' /year' : ' /month'}</em>}
                {(planStorageLabel || planTokensLabel || planUsers) && (
                  <div className="pricing-team-capacity">
                    {planUsers && <div className="pricing-team-capacity-row"><span><UserRound size={16} />Team members</span><strong>{planUsers} seat{planUsers !== 1 ? 's' : ''}</strong></div>}
                    {planStorageLabel && <div className="pricing-team-capacity-row"><span><Folder size={16} />Document vault</span><strong>{planStorageLabel} GB</strong></div>}
                    {planTokensLabel && <div className="pricing-team-capacity-row"><span><Sparkles size={16} />Ask Lex AI</span><strong>{planTokensLabel} tokens / month</strong></div>}
                  </div>
                )}
                <ul>
                  {planChecklist.map((feature) => (
                    <li key={feature}><Check size={16} />{feature}</li>
                  ))}
                </ul>
                {change && !isCurrentPlan && <small className="pricing-plan-difference">{change.note}</small>}
                <button className={plan.enterprise ? 'pricing-outline-button' : 'pricing-select-button'} disabled={busy || renewBlocked || (!isPublicPricing && billing && !billing.can_manage)} onClick={() => handlePlanClick(plan)} type="button">
                  {busy ? 'Checking…' : buttonLabel}
                </button>
                {!isPublicPricing && billing && !billing.can_manage && <small>Only the workspace owner can manage this plan.</small>}
                {renewBlocked && <small>Active until {billing.renewal_date || 'your renewal date'}. You can renew closer to then.</small>}
              </article>
            )
          }),
          ])}
        </section>
        <PricingTerms />

        <section className="pricing-trust-bar" id="support">
          <div><ShieldCheck size={30} /><strong>Trusted by 2,000+ Lawyers</strong><span>Across Pakistan</span></div>
          <div><Lock size={30} /><strong>Bank Level Security</strong><span>Your data is encrypted and 100% secure</span></div>
          {!isPayingCustomer && <div><CalendarDays size={30} /><strong>7-Day Free Trial</strong><span>Try all features. Cancel anytime.</span></div>}
          <div><MonitorSmartphone size={30} /><strong>Access Anywhere</strong><span>Web, iOS & Android</span></div>
          <div><Headphones size={30} /><strong>Need Help Choosing?</strong><span>Talk to Sales <ArrowRight size={14} /></span></div>
        </section>

        {!isPublicPricing && (
          <section className="pricing-inline-actions">
            <Link className="secondary-button" to="/settings">Cancel</Link>
            <Link className="primary-button" to="/pricing">Open Full Pricing <ArrowRight size={16} /></Link>
          </section>
        )}
      </div>
      <SubscriptionCheckoutDialog
        checkout={checkout}
        onClose={() => setCheckout(null)}
        onConfirm={(selection) => beginSafepayCheckout(selection.planKey, selection.billingCycle, selection.seats || 1)}
      />
      {salesModal && (
        <div className="pricing-sales-modal" role="dialog" aria-modal="true" aria-labelledby="pricing-sales-title">
          <div className="pricing-sales-panel">
            <button aria-label="Close Contact Sales" className="pricing-sales-close" onClick={closeSalesModal} type="button"><X size={18} /></button>
            {salesSubmitted ? (
              <div className="pricing-sales-success">
                <BadgeCheck size={42} />
                <h3>Thank you. Our sales team will contact you soon.</h3>
                <button className="pricing-select-button" onClick={closeSalesModal} type="button">Close</button>
              </div>
            ) : (
              <>
                <h3 id="pricing-sales-title">Contact Sales</h3>
                <p>{salesModal === 'Enterprise' ? 'Tell us about your enterprise requirements.' : `Book a demo for Law Firm ${salesModal}.`}</p>
                <form className="pricing-sales-form" onSubmit={submitSalesForm}>
                  <label><span>Full Name</span><input required /></label>
                  <label><span>Email Address</span><input type="email" required /></label>
                  <label><span>Phone Number</span><input required /></label>
                  <label><span>Organization / Law Firm Name</span><input required /></label>
                  <label><span>Role / Designation</span><input /></label>
                  <label><span>Number of Users</span><input /></label>
                  <label><span>Required Storage</span><input /></label>
                  <label><span>Estimated AI Usage / Tokens</span><input /></label>
                  <label className="is-wide"><span>Message / Requirements</span><textarea rows="4" /></label>
                  <button className="pricing-select-button is-wide" type="submit">Submit</button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
      {demoComingSoon && (
        <div className="pricing-sales-modal" role="dialog" aria-modal="true" aria-labelledby="pricing-demo-title">
          <div className="pricing-sales-panel pricing-coming-soon-panel">
            <button aria-label="Close Coming Soon" className="pricing-sales-close" onClick={closeDemoComingSoon} type="button"><X size={18} /></button>
            <div className="pricing-sales-success">
              <BadgeCheck size={42} />
              <h3 id="pricing-demo-title">Coming Soon</h3>
              <p>Demo booking for the Law Firm {demoComingSoon} plan will be available soon.</p>
              <button className="pricing-select-button" onClick={closeDemoComingSoon} type="button">Close</button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

export default UpgradePlan
