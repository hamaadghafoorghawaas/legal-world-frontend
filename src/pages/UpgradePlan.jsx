import { useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  Check,
  Crown,
  Headphones,
  Lock,
  MonitorSmartphone,
  ShieldCheck,
  UserRound,
  UsersRound,
  X,
} from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import WatchGuide from '../components/WatchGuide'
import { ACCOUNT_TYPES, getStoredSubscriptionState, isFirmWorkspace, saveSubscriptionPayload } from '../data/workspaceAccess'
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

const plans = [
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

function selectPlan(plan, billingCycle = 'monthly', shouldNavigate = true) {
  const isEnterprise = plan.name === 'Enterprise'
  const selectedCycle = isEnterprise ? 'enterprise' : billingCycle
  const selectedPrice = selectedCycle === 'yearly' ? plan.yearly : plan.monthly

  saveSubscriptionPayload({
    account_type: plan.workspace,
    plan_type: plan.workspace,
    billing_cycle: selectedCycle,
    selected_price: getPriceNumber(selectedPrice),
    subscription_period: selectedCycle === 'yearly' ? 'year' : selectedCycle === 'enterprise' ? 'custom' : 'month',
    payment_status: isEnterprise ? 'sales_requested' : 'paid',
    subscription_status: isEnterprise ? 'Sales Review' : 'Active',
  })
  if (shouldNavigate) {
    window.location.assign(plan.route)
  }
}

function UpgradePlan() {
  const [billingCycle, setBillingCycle] = useState('monthly')
  const [salesModal, setSalesModal] = useState(null)
  const [demoComingSoon, setDemoComingSoon] = useState(null)
  const [salesSubmitted, setSalesSubmitted] = useState(false)
  const location = useLocation()
  const isPublicPricing = location.pathname === '/pricing'
  // Signed in, the workspace's own plan is marked instead of offering it again.
  const subscriptionState = isPublicPricing ? { planType: '', status: '' } : getStoredSubscriptionState()
  const currentPlanType = subscriptionState.planType
  // A paying customer is not offered a free trial; plans above theirs read
  // "Upgrade to …" with the extra cost, plans below read "Switch to …".
  const isPayingCustomer = Boolean(currentPlanType) && Boolean(subscriptionState.status) && !['trial_active', 'trial_expired', 'sales_review'].includes(subscriptionState.status)
  const currentPlan = plans.find((plan) => plan.workspace === currentPlanType)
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
  const planGroups = audienceOrder.map((audience) => ({ audience, plans: plans.filter((plan) => plan.audience === audience) }))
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
  const handlePlanClick = (plan) => {
    trackEvent('pricing_plan_selected', {
      plan_name: plan.name,
      audience: plan.audience,
      billing_cycle: billingCycle,
      source: isPublicPricing ? 'public_pricing' : 'app_pricing',
    })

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
    <section className={`pricing-page ${isPublicPricing ? 'is-public' : 'is-inside-app'}`} aria-label="Legal World pricing">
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
          {planGroups.map((group) => [
            <h2 className="pricing-group-heading" key={`heading-${group.audience}`}>{group.audience === 'Law Firm' ? 'For law firms' : 'For individual lawyers'}</h2>,
            ...group.plans.map((plan) => {
            const price = billingCycle === 'monthly' ? plan.monthly : plan.yearly
            const isCurrentPlan = Boolean(currentPlanType) && plan.workspace === currentPlanType
            const change = planChange(plan)

            return (
              <article aria-current={isCurrentPlan ? 'true' : undefined} className={`pricing-plan-card is-${plan.color} ${plan.popular ? 'is-popular' : ''} ${isCurrentPlan ? 'is-current' : ''}`} key={plan.name}>
                {isCurrentPlan ? <div className="pricing-popular pricing-current"><BadgeCheck size={14} />CURRENT PLAN</div> : plan.popular && <div className="pricing-popular"><BadgeCheck size={14} />MOST POPULAR</div>}
                <div className="pricing-plan-icon">
                  {plan.name === 'Enterprise' ? <Crown size={28} /> : plan.audience === 'Law Firm' ? <UsersRound size={28} /> : <UserRound size={28} />}
                </div>
                <span>{plan.audience}</span>
                <h2>{plan.name}</h2>
                <strong>{price}<small>{price === 'Custom Pricing' ? '' : billingCycle === 'monthly' ? ' /month' : ' /year'}</small></strong>
                {price !== 'Custom Pricing' && <em>{billingCycle === 'monthly' ? plan.yearly : plan.monthly}{billingCycle === 'monthly' ? ' /year' : ' /month'}</em>}
                <ul>
                  {plan.features.map((feature) => (
                    <li key={feature}><Check size={16} />{feature}</li>
                  ))}
                </ul>
                {isCurrentPlan ? (
                  <button className="pricing-outline-button is-current" disabled type="button">Current plan</button>
                ) : (
                  <>
                    {change && <small className="pricing-plan-difference">{change.note}</small>}
                    <button className={plan.name === 'Enterprise' ? 'pricing-outline-button' : 'pricing-select-button'} onClick={() => handlePlanClick(plan)} type="button">
                      {change ? change.button : isPayingCustomer && plan.button === 'Start Free Trial' ? `Choose ${plan.name}` : plan.button}
                    </button>
                  </>
                )}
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
