import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  Crown,
  Eye,
  EyeOff,
  Headphones,
  Lock,
  Mail,
  MonitorSmartphone,
  Phone,
  ShieldCheck,
  UserRound,
  UsersRound,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { baseUrl } from '../@utils/constants'
import { ACCOUNT_TYPES, saveSubscriptionPayload, setCurrentWorkspace } from '../data/workspaceAccess'
import { trackEvent } from '../utils/analytics'
const trustFaces = ['AK', 'SM', 'OR', 'HN', 'BK']
const authSeoBaseUrl = 'https://admin.pakistanilaws.com'
const authSeoLogoUrl = `${authSeoBaseUrl}/legal-world-logo.jpg`
const PENDING_OTP_KEY = 'legal-world-pending-otp'

function upsertAuthMeta(attribute, key, content) {
  if (typeof document === 'undefined') return

  let element = document.head.querySelector(`meta[${attribute}="${key}"]`)

  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attribute, key)
    document.head.appendChild(element)
  }

  element.setAttribute('content', content)
}

function upsertAuthCanonical(href) {
  if (typeof document === 'undefined') return

  let element = document.head.querySelector('link[rel="canonical"]')

  if (!element) {
    element = document.createElement('link')
    element.setAttribute('rel', 'canonical')
    document.head.appendChild(element)
  }

  element.setAttribute('href', href)
}

function updateAuthSeo({ title, description, path, noIndex = true }) {
  if (typeof document === 'undefined') return

  const canonicalUrl = `${authSeoBaseUrl}${path}`

  document.title = title
  upsertAuthMeta('name', 'description', description)
  upsertAuthMeta('name', 'robots', noIndex ? 'noindex, follow' : 'index, follow')
  upsertAuthMeta('property', 'og:site_name', 'Legal World')
  upsertAuthMeta('property', 'og:type', 'website')
  upsertAuthMeta('property', 'og:title', title)
  upsertAuthMeta('property', 'og:description', description)
  upsertAuthMeta('property', 'og:url', canonicalUrl)
  upsertAuthMeta('property', 'og:image', authSeoLogoUrl)
  upsertAuthMeta('name', 'twitter:card', 'summary_large_image')
  upsertAuthMeta('name', 'twitter:title', title)
  upsertAuthMeta('name', 'twitter:description', description)
  upsertAuthMeta('name', 'twitter:image', authSeoLogoUrl)
  upsertAuthCanonical(canonicalUrl)
}

const signupPlans = {
  individual: [
    {
      id: 'individual_basic',
      accountType: ACCOUNT_TYPES.individualBasic,
      workspaceType: 'individual_basic',
      name: 'Basic',
      audience: 'Individual Lawyer',
      price: 'PKR 1,500 / Month',
      monthlyPrice: 1500,
      yearlyPrice: 15000,
      users: '1 User',
      storage: '5 GB Storage',
      tokens: '100K AI Tokens / Month',
      userLimit: 1,
      storageLimit: '5GB',
      aiTokenLimit: '100K',
    },
    {
      id: 'individual_pro',
      accountType: ACCOUNT_TYPES.individualPro,
      workspaceType: 'individual_pro',
      name: 'Pro',
      audience: 'Individual Lawyer',
      price: 'PKR 3,000 / Month',
      monthlyPrice: 3000,
      yearlyPrice: 30000,
      users: '1 User',
      storage: '25 GB Storage',
      tokens: '500K AI Tokens / Month',
      userLimit: 1,
      storageLimit: '25GB',
      aiTokenLimit: '500K',
    },
  ],
  lawFirm: [
    {
      id: 'law_firm_starter',
      accountType: ACCOUNT_TYPES.lawFirmBasic,
      workspaceType: 'law_firm_starter',
      name: 'Starter',
      audience: 'Law Firm',
      price: 'PKR 15,000 / Month',
      monthlyPrice: 15000,
      yearlyPrice: 150000,
      users: 'Up to 5 Users',
      storage: '100 GB Storage',
      tokens: '1M AI Tokens / Month',
      userLimit: 5,
      storageLimit: '100GB',
      aiTokenLimit: '1M',
    },
    {
      id: 'law_firm_growth',
      accountType: ACCOUNT_TYPES.lawFirmPro,
      workspaceType: 'law_firm_growth',
      name: 'Growth',
      audience: 'Law Firm',
      price: 'PKR 30,000 / Month',
      monthlyPrice: 30000,
      yearlyPrice: 300000,
      users: 'Up to 20 Users',
      storage: '500 GB Storage',
      tokens: '5M AI Tokens / Month',
      userLimit: 20,
      storageLimit: '500GB',
      aiTokenLimit: '5M',
    },
    {
      id: 'enterprise',
      accountType: ACCOUNT_TYPES.enterprise,
      workspaceType: 'enterprise',
      name: 'Enterprise',
      audience: 'Law Firm',
      price: 'Custom Pricing',
      monthlyPrice: null,
      yearlyPrice: null,
      users: 'Custom Users',
      storage: 'Custom Storage',
      tokens: 'Custom AI Tokens / Month',
      userLimit: 'custom',
      storageLimit: 'custom',
      aiTokenLimit: 'custom',
      enterprise: true,
    },
  ],
}

const allSignupPlans = [...signupPlans.individual, ...signupPlans.lawFirm]

const includedBenefits = [
  'AI Powered Legal Research',
  'Document Drafting & Review',
  'Case Management',
  'Legal Templates & Forms',
  'Analytics & Insights',
  'Secure Cloud Storage',
  'Email & Chat Support',
]

const whyLegalWorld = [
  ['Built for Legal Professionals', UserRound],
  ['AI-Powered Workflows', ShieldCheck],
  ['Bank-Level Security', Lock],
  ['Trusted by Lawyers', CheckCircle2],
  ['Customer Support', Headphones],
]

const billingCycles = {
  monthly: 'monthly',
  yearly: 'yearly',
}

function formatPrice(amount, billingCycle) {
  if (!amount) return 'Custom Pricing'

  const period = billingCycle === billingCycles.yearly ? 'Year' : 'Month'
  return `PKR ${amount.toLocaleString()} / ${period}`
}

function getSelectedPrice(plan, billingCycle) {
  if (plan.enterprise) return null

  return billingCycle === billingCycles.yearly ? plan.yearlyPrice : plan.monthlyPrice
}

function getDisplayPrice(plan, billingCycle) {
  return plan.enterprise ? plan.price : formatPrice(getSelectedPrice(plan, billingCycle), billingCycle)
}

function getBillingLabel(billingCycle) {
  return billingCycle === billingCycles.yearly ? 'Yearly Billing' : 'Monthly Billing'
}

function getSubscriptionPeriod(billingCycle) {
  return billingCycle === billingCycles.yearly ? 'year' : 'month'
}

function createWorkspacePayload(selectedWorkspace, selectedPlan, billingCycle) {
  return {
    user_type: selectedWorkspace === 'lawFirm' ? 'Law Firm' : 'Individual Lawyer',
    account_type: selectedPlan.accountType,
    plan_type: selectedPlan.accountType,
    billing_cycle: selectedPlan.enterprise ? 'enterprise' : billingCycle,
    selected_price: selectedPlan.enterprise ? 'custom' : getSelectedPrice(selectedPlan, billingCycle),
    subscription_period: selectedPlan.enterprise ? 'custom' : getSubscriptionPeriod(billingCycle),
    user_limit: selectedPlan.userLimit,
    storage_limit: selectedPlan.storageLimit,
    ai_token_limit: selectedPlan.aiTokenLimit,
    workspace_id: `ws_${selectedPlan.workspaceType}_${Date.now()}`,
    payment_status: selectedPlan.enterprise ? 'sales_requested' : 'payment_pending',
    subscription_status: selectedPlan.enterprise ? 'sales_review' : 'trial_active',
    package_features: [selectedPlan.users, selectedPlan.storage, selectedPlan.tokens, ...includedBenefits],
  }
}

function getErrorMessage(data, fallback) {
  if (!data || typeof data !== 'object') return fallback
  if (data.detail || data.message || data.error) return data.detail || data.message || data.error

  const firstError = Object.values(data).flat?.()[0]
  return typeof firstError === 'string' ? firstError : fallback
}

function mapBackendPlanToFrontend(plan) {
  let limit = plan.limit || {}
  if (typeof limit === 'string') {
    try { limit = JSON.parse(limit) } catch (e) {}
  }
  let features = plan.features || []
  if (typeof features === 'string') {
    try { features = JSON.parse(features) } catch (e) {}
  }
  const isEnterprise = plan.plan_key === 'enterprise' || plan.plan === 'Enterprise' || plan.name === 'Enterprise' || plan.audience === 'Enterprise' || plan.plan === 'enterprise'
  
  return {
    id: plan.id,
    accountType: plan.plan_key || (plan.audience === 'Law Firm' ? ACCOUNT_TYPES.lawFirmBasic : ACCOUNT_TYPES.individualBasic),
    workspaceType: plan.plan_key,
    name: plan.plan || plan.name,
    audience: plan.audience || (plan.plan_key?.includes('firm') ? 'Law Firm' : 'Individual Lawyer'),
    price: plan.monthly || (plan.monthly_value ? `PKR ${plan.monthly_value.toLocaleString()} / Month` : 'Custom Pricing'),
    monthlyPrice: plan.monthly_value,
    yearlyPrice: plan.yearly_value || (plan.monthly_value ? plan.monthly_value * 10 : null),
    users: features[0] || (limit.users ? `${limit.users} Users` : 'Custom Users'),
    storage: features[1] || (limit.storage ? `${limit.storage} Storage` : 'Custom Storage'),
    tokens: features[2] || (limit.ai_tokens ? `${limit.ai_tokens} AI Tokens / Month` : 'Custom AI Tokens / Month'),
    userLimit: limit.users || (isEnterprise ? 'custom' : 1),
    storageLimit: limit.storage || (isEnterprise ? 'custom' : '5GB'),
    aiTokenLimit: limit.ai_tokens || (isEnterprise ? 'custom' : '100K'),
    enterprise: isEnterprise,
  }
}

function maskEmail(email = '') {
  const [name, domain] = email.split('@')
  if (!name || !domain) return ''
  return `${name[0]}***@${domain}`
}

function normalizeEmail(value = '') {
  return String(value).trim().toLowerCase()
}

function getWorkspaceKeyFromAuth(data, fallback) {
  const accountType = data?.workspace?.account_type || data?.account_type || data?.subscription?.plan_type
  if (accountType) return accountType
  return fallback
}

function persistAuthData(data, fallbackWorkspace = ACCOUNT_TYPES.individualBasic) {
  const accessToken = data.access_token || data.access || data.token
  const refreshToken = data.refresh_token || data.refresh

  if (!accessToken) {
    throw new Error('Authentication succeeded, but no access token was returned.')
  }

  window.localStorage.setItem('access_token', accessToken)
  window.localStorage.setItem('token', accessToken)
  if (refreshToken) window.localStorage.setItem('refresh_token', refreshToken)
  window.localStorage.removeItem(PENDING_OTP_KEY)
  window.localStorage.setItem('user_data', JSON.stringify(data))
  const isPaymentCompleted = data.is_payment_completed ?? data.payment_made ?? data.payment?.made ?? data.subscription?.is_payment_completed ?? data.subscription?.payment_made
  const paymentValue = isPaymentCompleted === true || isPaymentCompleted === 'true' ? 'true' : 'false'
  window.localStorage.setItem('is_payment_completed', paymentValue)
  window.localStorage.setItem('payment_made', paymentValue)

  if (data.subscription) {
    saveSubscriptionPayload({
      ...data.subscription,
      account_type: data.workspace?.account_type || data.account_type || data.subscription.account_type,
      plan_type: data.subscription.plan_type || data.workspace?.account_type || data.account_type,
      workspace_id: data.workspace?.workspace_id || data.workspace_id || data.subscription.workspace_id,
    })
  } else {
    setCurrentWorkspace(data.workspace?.account_type || data.account_type || data.user?.workspace?.account_type || fallbackWorkspace)
  }
}

function persistPendingOtp(data, target, workspaceKey) {
  window.localStorage.removeItem('access_token')
  window.localStorage.removeItem('token')
  window.localStorage.removeItem('refresh_token')
  window.localStorage.removeItem('is_payment_completed')
  window.localStorage.removeItem('payment_made')
  window.localStorage.setItem(PENDING_OTP_KEY, JSON.stringify({
    verification_token: data.verification_token,
    mfa_token: data.mfa_token,
    masked_destination: data.masked_destination,
    expires_in: data.expires_in,
    flow: data.flow,
    otp: data.otp,
    user: data.user,
    workspace: data.workspace,
    account_type: data.account_type,
    workspaceKey,
    target,
    createdAt: new Date().toISOString(),
  }))
  window.localStorage.setItem('user_data', JSON.stringify(data))
  setCurrentWorkspace(workspaceKey)
}

function setWorkspaceAndEnter(workspaceKey, target = '/dashboard', shouldWriteWorkspace = true, authData = null) {
  if (authData) {
    persistAuthData(authData, workspaceKey)
  } else if (shouldWriteWorkspace) {
    setCurrentWorkspace(workspaceKey)
  }

  window.localStorage.setItem('legal-world-auth-session', JSON.stringify({
    workspaceKey,
    loginAt: new Date().toISOString(),
    authMode: target.includes('super-admin') ? 'super-admin' : 'workspace',
  }))
  window.location.assign(target)
}

function setPendingOtpAndEnter(workspaceKey, target, authData) {
  persistPendingOtp(authData, target, workspaceKey)
  window.localStorage.setItem('legal-world-auth-session', JSON.stringify({
    workspaceKey,
    loginAt: new Date().toISOString(),
    authMode: 'otp-pending',
  }))
  window.location.assign(target)
}

function setPendingPasswordResetOtp(email, data) {
  const trimmedEmail = normalizeEmail(email)
  const resetOtp = {
    ...data,
    verification_token: data.verification_token || data.reset_token || data.otp_token || data.token || trimmedEmail,
    masked_destination: data.masked_destination || maskEmail(trimmedEmail),
    email: trimmedEmail,
    flow: 'reset-password',
    target: '/login',
    createdAt: new Date().toISOString(),
  }

  window.localStorage.removeItem('access_token')
  window.localStorage.removeItem('token')
  window.localStorage.removeItem('refresh_token')
  window.localStorage.setItem(PENDING_OTP_KEY, JSON.stringify(resetOtp))
  window.localStorage.setItem('user_data', JSON.stringify(resetOtp))
  window.location.assign('/verify-otp?flow=reset-password&next=/login')
}

function BrandBlock() {
  return (
    <Link className="auth-brand" to="/" aria-label="Go to Legal World homepage">
      <img src="/legal-world-logo.jpg" alt="Legal World" />
      <div>
        <strong>LEGAL WORLD</strong>
        <span>AI Powered Legal Operating System</span>
      </div>
    </Link>
  )
}

function TrustStrip() {
  return (
    <div className="auth-trust">
      <div className="auth-trust-line" />
      <span>Trusted by 2,000+ Lawyers Across Pakistan</span>
      <div className="auth-trust-line" />
      <div className="auth-avatar-row">
        {trustFaces.map((face) => <span key={face}>{face}</span>)}
        <strong>+2K</strong>
      </div>
    </div>
  )
}

function AuthBenefits() {
  const benefits = [
    [Lock, 'Bank Level Security', 'Your data is encrypted and 100% secure'],
    [CalendarDays, '7-Day Free Trial', 'Try all features. Cancel anytime.'],
    [MonitorSmartphone, 'Access Anywhere', 'Web, iOS & Android supported'],
    [Headphones, 'Dedicated Support', 'Our team is here to help you'],
  ]

  return (
    <div className="auth-benefits">
      {benefits.map(([Icon, title, detail]) => (
        <div key={title}>
          <span><Icon size={22} /></span>
          <strong>{title}</strong>
          <small>{detail}</small>
        </div>
      ))}
    </div>
  )
}

function AuthIllustration({ type }) {
  return (
    <div className={`auth-illustration ${type === 'signup' ? 'is-signup' : ''}`} aria-hidden="true">
      <div className="auth-illustration-card">
        {type === 'signup' ? <UsersRound size={96} /> : <ShieldCheck size={100} />}
      </div>
      <div className="auth-illustration-lock"><Lock size={42} /></div>
      <div className="auth-illustration-id">
        <UserRound size={22} />
        <span />
        <span />
      </div>
    </div>
  )
}

function WorkspaceSelector({ selectedWorkspace, setSelectedWorkspace }) {
  return (
    <div className="auth-workspace-selector" aria-label="Workspace type">
      <button
        className={selectedWorkspace === 'individual' ? 'is-active' : ''}
        onClick={() => setSelectedWorkspace('individual')}
        type="button"
      >
        <span className="auth-workspace-icon"><UserRound size={28} /></span>
        <span>
          <strong>Individual Lawyer</strong>
          <small>For solo practitioners and individual lawyers</small>
        </span>
        {selectedWorkspace === 'individual' && <CheckCircle2 className="auth-selected-check" size={20} />}
      </button>
      {/* Law Firm signup is temporarily hidden. Keep this UI for later.
      <button
        className={selectedWorkspace === 'lawFirm' ? 'is-active' : ''}
        onClick={() => setSelectedWorkspace('lawFirm')}
        type="button"
      >
        <span className="auth-workspace-icon"><UsersRound size={28} /></span>
        <span>
          <strong>Law Firm</strong>
          <small>For law firms and legal teams</small>
        </span>
        {selectedWorkspace === 'lawFirm' && <CheckCircle2 className="auth-selected-check" size={20} />}
      </button>
      */}
    </div>
  )
}

function PasswordInput({ autoComplete = 'current-password', name = 'password', placeholder = 'Enter your password', required = false }) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="auth-input">
      <Lock size={18} />
      <input autoComplete={autoComplete} name={name} required={required} type={visible ? 'text' : 'password'} placeholder={placeholder} />
      <button
        aria-label={visible ? 'Hide password' : 'Show password'}
        className="auth-password-toggle"
        onClick={() => setVisible(!visible)}
        type="button"
      >
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  )
}

function SignupStepHeader({ detail, isOpen = true, onToggle, step, title }) {
  const content = (
    <>
      <span>Step {step}</span>
      <div>
        <strong>{title}</strong>
        {detail && <small>{detail}</small>}
      </div>
    </>
  )

  if (onToggle) {
    return (
      <button
        aria-expanded={isOpen}
        className="auth-section-heading auth-mobile-step-toggle"
        onClick={onToggle}
        type="button"
      >
        {content}
      </button>
    )
  }

  return (
    <div className="auth-section-heading">
      {content}
    </div>
  )
}

function StepIndicator() {
  const steps = ['Account Type', 'Plan', 'Details']

  return (
    <div className="auth-stepper" aria-label="Signup steps">
      {steps.map((step, index) => (
        <div className={index === 0 ? 'is-active' : ''} key={step}>
          <span>{index + 1}</span>
          <strong>{step}</strong>
        </div>
      ))}
    </div>
  )
}

function PlanCard({ billingCycle, plan, selectedPlanId, onSelect }) {
  const Icon = plan.enterprise ? Crown : plan.audience === 'Law Firm' ? Building2 : ShieldCheck

  return (
    <button
      className={`auth-plan-card ${selectedPlanId === plan.id ? 'is-active' : ''}`}
      onClick={() => onSelect(plan)}
      type="button"
    >
      {selectedPlanId === plan.id && <CheckCircle2 className="auth-plan-check" size={20} />}
      <span className="auth-plan-icon"><Icon size={21} /></span>
      <strong>{plan.name}</strong>
      <em>{getDisplayPrice(plan, billingCycle)}</em>
      {!plan.enterprise && billingCycle === billingCycles.yearly && <mark>Save 2 months</mark>}
      <small><CheckCircle2 size={14} />{plan.users}</small>
      <small><CheckCircle2 size={14} />{plan.storage}</small>
      <small><CheckCircle2 size={14} />{plan.enterprise ? 'Custom AI Tokens' : plan.tokens}</small>
    </button>
  )
}

function PlanSelector({ plansLoading, plans, billingCycle, isOpen, onOpen, onSelectBillingCycle, selectedPlanId, selectedWorkspace, onSelectPlan, setBillingCycle, showBillingOptions }) {
  const individualPlans = plans.filter((plan) => plan.audience === 'Individual Lawyer')
  // const firmPlans = plans.filter((plan) => plan.audience === 'Law Firm')
  const chooseBillingCycle = (cycle) => {
    setBillingCycle(cycle)
    onSelectBillingCycle?.()
  }

  const currentPlans = individualPlans

  return (
    <div className={`auth-flow-section auth-mobile-step-panel ${isOpen ? 'is-open' : 'is-collapsed'}`}>
      <SignupStepHeader detail="Choose your plan and billing option" isOpen={isOpen} onToggle={onOpen} step="2" title="Select Your Plan" />
      <div className="auth-mobile-step-content">
        {plansLoading ? (
          <div style={{ padding: '20px', textAlign: 'center', color: '#666' }}>Loading plans...</div>
        ) : currentPlans.length === 0 ? (
          <div style={{ padding: '20px', textAlign: 'center', color: '#666' }}>No plans available at the moment.</div>
        ) : (
          <>
            <div className={`auth-plan-group ${selectedWorkspace === 'individual' ? 'is-selected-workspace' : 'is-hidden-mobile-workspace'}`}>
              <span>Individual Lawyer Plans</span>
              <div className="auth-plan-grid is-individual">
                {individualPlans.map((plan) => <PlanCard billingCycle={billingCycle} key={plan.id} onSelect={onSelectPlan} plan={plan} selectedPlanId={selectedPlanId} />)}
              </div>
            </div>
            {/* Law Firm plans are temporarily hidden. Keep this markup for later.
            <div className={`auth-plan-group ${selectedWorkspace === 'lawFirm' ? 'is-selected-workspace' : 'is-hidden-mobile-workspace'}`}>
              <span>Law Firm Plans</span>
              <div className="auth-plan-grid is-firm">
                {firmPlans.map((plan) => <PlanCard billingCycle={billingCycle} key={plan.id} onSelect={onSelectPlan} plan={plan} selectedPlanId={selectedPlanId} />)}
              </div>
            </div>
            */}
            <p className="auth-plan-note">All plans include 7-day free trial | Cancel anytime | No long term commitment</p>
            {showBillingOptions && (
              <div className="auth-billing-inline">
                <span>Billing Options</span>
                <div className="auth-billing-toggle" role="group" aria-label="Billing Options">
                  <button
                    className={billingCycle === billingCycles.monthly ? 'is-active' : ''}
                    onClick={() => chooseBillingCycle(billingCycles.monthly)}
                    type="button"
                  >
                    Monthly
                  </button>
                  <button
                    className={billingCycle === billingCycles.yearly ? 'is-active' : ''}
                    onClick={() => chooseBillingCycle(billingCycles.yearly)}
                    type="button"
                  >
                    Yearly <span>Save 2 months</span>
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function PlanSummary({ billingCycle, plan }) {
  return (
    <div className="auth-plan-summary">
      <div>
        <span>Selected Plan</span>
        <strong>{plan.audience} - {plan.name}</strong>
      </div>
      <div>
        <span>{plan.enterprise ? 'Custom Pricing' : getBillingLabel(billingCycle)}</span>
        <strong>{getDisplayPrice(plan, billingCycle)}</strong>
        {!plan.enterprise && billingCycle === billingCycles.yearly && <em>Save 2 months</em>}
      </div>
      <div>
        <span>Limits</span>
        <strong>{plan.users} / {plan.storage} / {plan.tokens}</strong>
      </div>
    </div>
  )
}

function SignupSummarySidebar({ billingCycle, selectedWorkspace, selectedPlan, onEdit }) {
  return (
    <aside className="auth-summary-sidebar" aria-label="Signup summary">
      <StepIndicator />
      <div className="auth-summary-card">
        <div className="auth-summary-card-head">
          <strong>Your Selection</strong>
          <button onClick={onEdit} type="button">Edit</button>
        </div>
        <div className="auth-summary-block">
          <span>Account Type</span>
          <strong><UserRound size={22} />{selectedWorkspace === 'lawFirm' ? 'Law Firm' : 'Individual Lawyer'}</strong>
        </div>
        <div className="auth-summary-block">
          <span>Plan</span>
          <strong><ShieldCheck size={22} />{selectedPlan.name}</strong>
          <small>{getDisplayPrice(selectedPlan, billingCycle)}</small>
          <ul>
            <li><CheckCircle2 size={16} />{selectedPlan.users}</li>
            <li><CheckCircle2 size={16} />{selectedPlan.storage}</li>
            <li><CheckCircle2 size={16} />{selectedPlan.tokens}</li>
          </ul>
        </div>
        <div className="auth-billing-box">
          <span>{selectedPlan.enterprise ? 'Custom Pricing' : getBillingLabel(billingCycle)}</span>
          <CalendarDays size={16} />
          {selectedPlan.enterprise ? (
            <strong>Custom pricing<br /><em>Our sales team will contact you.</em></strong>
          ) : (
            <strong>7-day free trial<br /><em>Then {getDisplayPrice(selectedPlan, billingCycle)}</em>{billingCycle === billingCycles.yearly && <small>Save 2 months</small>}</strong>
          )}
        </div>
      </div>
      <div className="auth-summary-card">
        <strong>What&apos;s Included</strong>
        <ul className="auth-summary-list">
          {includedBenefits.map((benefit) => <li key={benefit}><CheckCircle2 size={15} />{benefit}</li>)}
        </ul>
      </div>
      <div className="auth-summary-card">
        <strong>Why Legal World?</strong>
        <ul className="auth-summary-list is-icons">
          {whyLegalWorld.map(([benefit, Icon]) => <li key={benefit}><Icon size={17} />{benefit}</li>)}
        </ul>
      </div>
      <div className="auth-summary-card">
        <strong>Need Help?</strong>
        <p>Our support team is here to help you get started.</p>
        <ul className="auth-summary-list">
          <li><Mail size={15} /><a href="mailto:support@legalworld.ai">support@legalworld.ai</a></li>
          <li><Phone size={15} />+92 301 9775260</li>
          <li><CalendarDays size={15} />Mon - Fri: 9:00 AM - 6:00 PM PKT</li>
        </ul>
      </div>
      <div className="auth-summary-card is-secure">
        <ShieldCheck size={38} />
        <div>
          <strong>Trusted & Secure</strong>
          <p>256-bit SSL encryption<br />PCI DSS compliant</p>
        </div>
      </div>
    </aside>
  )
}

function SigninSummaryPanel({ selectedWorkspace }) {
  return (
    <aside className="auth-login-side" aria-label="Sign in support">
      <AuthIllustration type="login" />
      <div className="auth-summary-card">
        <strong>Your Workspace</strong>
        <div className="auth-summary-block">
          <span>Account Type</span>
          <strong><UserRound size={22} />{selectedWorkspace === 'lawFirm' ? 'Law Firm' : 'Individual Lawyer'}</strong>
        </div>
        <ul className="auth-summary-list is-icons">
          <li><ShieldCheck size={17} />Secure workspace access</li>
          <li><Lock size={17} />Role-based data protection</li>
          <li><CheckCircle2 size={17} />Continue where you left off</li>
        </ul>
      </div>
      <div className="auth-summary-card is-secure">
        <ShieldCheck size={38} />
        <div>
          <strong>Trusted & Secure</strong>
          <p>256-bit SSL encryption<br />Protected Legal World login</p>
        </div>
      </div>
    </aside>
  )
}

function PaymentFields({ billingCycle, isOpen, onOpen, plan }) {
  return (
    <div className={`auth-flow-section auth-mobile-step-panel ${isOpen ? 'is-open' : 'is-collapsed'}`}>
      <div className="auth-payment-heading">
        <SignupStepHeader detail="Secure payment via debit / credit card" isOpen={isOpen} onToggle={onOpen} step="4" title="Payment Information" />
        <div className="auth-mobile-step-content auth-payment-secure"><ShieldCheck size={22} /><span><strong>Secure encrypted payment</strong><small>Your payment information is safe with us.</small></span></div>
      </div>
      <div className="auth-mobile-step-content">
        <PlanSummary billingCycle={billingCycle} plan={plan} />
        <div className="auth-payment-method"><CreditCard size={18} />Debit / Credit Card</div>
        <div className="auth-two-col">
          <label><span>Cardholder Name</span><div className="auth-input"><CreditCard size={18} /><input placeholder="Enter cardholder name" /></div></label>
          <label className="auth-wide"><span>Card Number</span><div className="auth-input auth-card-number"><CreditCard size={18} /><input inputMode="numeric" placeholder="1234 1234 1234 1234" /><span className="auth-card-logos"><b>VISA</b><b>MC</b><b>AMEX</b></span></div></label>
          <label><span>Expiry Date</span><div className="auth-input"><CalendarDays size={18} /><input placeholder="MM / YY" /></div></label>
          <label><span>CVV</span><div className="auth-input"><Lock size={18} /><input inputMode="numeric" placeholder="123" /></div></label>
          <label><span>Billing Email</span><div className="auth-input"><Mail size={18} /><input type="email" placeholder="Enter billing email" /></div></label>
          <label><span>Billing Phone</span><div className="auth-input"><Phone size={18} /><input placeholder="03XX XXXXXXX" /></div></label>
          <label className="auth-wide"><span>Billing Address</span><div className="auth-input"><Building2 size={18} /><input placeholder="Enter billing address" /></div></label>
        </div>
      </div>
    </div>
  )
}

function EnterpriseFields({ isOpen, onBack, onOpen, submitted }) {
  if (submitted) {
    return (
      <div className="auth-enterprise-success">
        <ShieldCheck size={30} />
        <strong>Thank you. Our sales team will contact you soon.</strong>
        <button className="auth-secondary-action" onClick={onBack} type="button">Continue Editing</button>
      </div>
    )
  }

  return (
    <div className={`auth-flow-section auth-mobile-step-panel ${isOpen ? 'is-open' : 'is-collapsed'}`}>
      <SignupStepHeader detail="Share your Enterprise requirements" isOpen={isOpen} onToggle={onOpen} step="4" title="Contact Sales" />
      <div className="auth-mobile-step-content auth-two-col">
        <label><span>Full Name</span><div className="auth-input"><UserRound size={18} /><input placeholder="Enter your full name" /></div></label>
        <label><span>Email Address</span><div className="auth-input"><Mail size={18} /><input type="email" placeholder="Enter your email address" /></div></label>
        <label><span>Phone Number</span><div className="auth-input"><Phone size={18} /><input placeholder="03XX XXXXXXX" /></div></label>
        <label><span>Organization / Law Firm Name</span><div className="auth-input"><Building2 size={18} /><input placeholder="Enter organization name" /></div></label>
        <label><span>Number of Users</span><div className="auth-input"><UsersRound size={18} /><input placeholder="Estimated users" /></div></label>
        <label><span>Required Storage</span><div className="auth-input"><Lock size={18} /><input placeholder="Required storage" /></div></label>
        <label><span>Estimated AI Usage</span><div className="auth-input"><ShieldCheck size={18} /><input placeholder="Estimated AI usage" /></div></label>
        <label className="auth-wide"><span>Message / Requirements</span><textarea placeholder="Tell us about your requirements" /></label>
      </div>
    </div>
  )
}

function AuthFlow({ mode = '/login' }) {
  const isLogin = mode === '/login'
  const isAdmin = mode === '/super-admin/login'
  // const defaultWorkspace = mode === '/signup/law-firm' ? 'lawFirm' : 'individual'
  const defaultWorkspace = 'individual'
  const [selectedWorkspace, setSelectedWorkspace] = useState(defaultWorkspace)
  const [plans, setPlans] = useState([])
  const [plansLoading, setPlansLoading] = useState(true)
  const [selectedPlanId, setSelectedPlanId] = useState(signupPlans[defaultWorkspace][0].id)
  const [billingCycle, setBillingCycle] = useState(billingCycles.monthly)
  const [enterpriseSubmitted, setEnterpriseSubmitted] = useState(false)
  const [authNotice, setAuthNotice] = useState('')
  const [signInLoading, setSignInLoading] = useState(false)
  const [signupLoading, setSignupLoading] = useState(false)
  const [resetEmail, setResetEmail] = useState('')
  const [mobileSignupStep, setMobileSignupStep] = useState('account')
  const [showForgotPassword, setShowForgotPassword] = useState(false)
  
  // const firmPlans = plans.filter(p => p.audience === 'Law Firm')
  const individualPlans = plans.filter(p => p.audience === 'Individual Lawyer')
  // const currentWorkspacePlans = selectedWorkspace === 'lawFirm' ? firmPlans : individualPlans
  const currentWorkspacePlans = individualPlans
  const fallbackPlan = { name: plansLoading ? 'Loading...' : 'No Plan', audience: 'Individual Lawyer', enterprise: false, price: '-', users: '-', storage: '-', tokens: '-' }
  const selectedPlan = currentWorkspacePlans.find((plan) => plan.id === selectedPlanId) ?? currentWorkspacePlans[0] ?? fallbackPlan

  useEffect(() => {
    async function fetchPlans() {
      try {
        const response = await fetch(`${baseUrl}/account/subscription-plans/`)
        const data = await response.json()
        const backendPlans = Array.isArray(data) ? data : data.results || data.data
        if (backendPlans && Array.isArray(backendPlans)) {
          const mappedPlans = backendPlans.map(mapBackendPlanToFrontend)
          setPlans(mappedPlans)
        }
      } catch (error) {
        console.error('Failed to fetch subscription plans:', error)
      } finally {
        setPlansLoading(false)
      }
    }
    if (!isLogin && !isAdmin) {
      fetchPlans()
    } else {
      setPlansLoading(false)
    }
  }, [isLogin, isAdmin])

  useEffect(() => {
    if (plans.length > 0 && currentWorkspacePlans.length > 0) {
      if (!currentWorkspacePlans.find(p => p.id === selectedPlanId)) {
        setSelectedPlanId(currentWorkspacePlans[0].id)
      }
    }
  }, [plans, selectedWorkspace, selectedPlanId, currentWorkspacePlans])

  const showTemporaryNotice = (message) => {
    setAuthNotice(message)
    window.setTimeout(() => setAuthNotice(''), 2800)
  }

  useEffect(() => {
    if (isAdmin) {
      updateAuthSeo({
        title: 'Super Admin Login | Legal World',
        description: 'Secure Legal World super admin login for authorized platform administrators.',
        path: '/super-admin/login',
      })
      return
    }

    updateAuthSeo({
      title: isLogin ? 'Sign In | Legal World' : 'Create Your Account | Legal World',
      description: isLogin
        ? "Sign in to Legal World, Pakistan's AI powered legal operating system for lawyers and law firms."
        : 'Create your Legal World account, choose a lawyer or law firm plan, and start your secure AI legal workspace.',
      path: isLogin ? '/login' : mode,
    })
  }, [isAdmin, isLogin, mode])

  const changeWorkspace = (workspace) => {
    // setSelectedWorkspace(workspace)
    // const nextPlans = workspace === 'lawFirm' ? firmPlans : individualPlans
    const nextPlans = individualPlans
    setSelectedWorkspace('individual')
    if (nextPlans.length > 0) {
      setSelectedPlanId(nextPlans[0].id)
    }
    setEnterpriseSubmitted(false)
    setMobileSignupStep('plan')
  }
  const selectPlan = (plan) => {
    setSelectedPlanId(plan.id)
    // setSelectedWorkspace(plan.audience === 'Law Firm' ? 'lawFirm' : 'individual')
    setSelectedWorkspace('individual')
    setEnterpriseSubmitted(false)
    setMobileSignupStep(plan.enterprise ? 'details' : 'plan')
  }
  const submitSignup = async (event) => {
    event.preventDefault()
    setSignupLoading(true)
    setAuthNotice('')
    const formData = new FormData(event.currentTarget)
    const disabledSignupPayload = {
      ...createWorkspacePayload(selectedWorkspace, selectedPlan, billingCycle),
      full_name: String(formData.get('full_name') || '').trim(),
      email: normalizeEmail(formData.get('email')),
      phone: String(formData.get('phone') || '').trim(),
      password: String(formData.get('password') || ''),
      confirm_password: String(formData.get('confirm_password') || ''),
      law_firm_name: String(formData.get('law_firm_name') || '').trim(),
      designation: String(formData.get('designation') || '').trim(),
    }
    void disabledSignupPayload

    trackEvent('sign_up_click', {
      account_type: selectedWorkspace === 'lawFirm' ? 'law_firm' : 'individual',
      plan_name: selectedPlan.name,
      source: 'signup_form_submit',
    })

    // TEMPORARY: customer self-signup for lawyer and law firm accounts is disabled for now, so do not call the signup API.
    setSignupLoading(false)
    showTemporaryNotice('Signup is temporarily unavailable right now. Please contact Legal World support.')
  }
  const submitSignIn = async (event, { source, target = '/dashboard', workspace = selectedWorkspace } = {}) => {
    event.preventDefault()
    setSignInLoading(true)
    setAuthNotice('')

    const formData = new FormData(event.currentTarget)
    const credentials = {
      email: normalizeEmail(formData.get('email')),
      password: String(formData.get('password') || ''),
    }
    const isSuperAdminLogin = workspace === 'superAdmin'

    try {
      const response = await fetch(`${baseUrl}${isSuperAdminLogin ? '/account/admin/signin/' : '/account/signin/'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(credentials),
      })
      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(getErrorMessage(data, 'Unable to sign in. Please check your email and password.'))
      }

      trackEvent('sign_in_click', {
        source,
        account_type: workspace === 'lawFirm' ? 'law_firm' : workspace === 'superAdmin' ? 'super_admin' : 'individual',
      })
      if (isSuperAdminLogin) {
        setWorkspaceAndEnter(getWorkspaceKeyFromAuth(data, workspace), target, false, data)
      } else if (data.mfa_required) {
        setPendingOtpAndEnter(getWorkspaceKeyFromAuth(data, workspace), `/verify-otp?next=${encodeURIComponent(target)}&flow=mfa`, data)
      } else {
        setWorkspaceAndEnter(getWorkspaceKeyFromAuth(data, workspace), target, true, data)
      }
    } catch (error) {
      showTemporaryNotice(error.message || 'Unable to sign in. Please try again.')
      setSignInLoading(false)
    }
  }
  const submitPasswordReset = async () => {
    const normalizedResetEmail = normalizeEmail(resetEmail)

    if (!normalizedResetEmail) {
      showTemporaryNotice('Enter your email address to reset your password.')
      return
    }

    try {
      const response = await fetch(`${baseUrl}/account/password/reset/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalizedResetEmail }),
      })
      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(getErrorMessage(data, 'Unable to prepare password reset. Please try again.'))
      }

      setShowForgotPassword(false)
      setPendingPasswordResetOtp(normalizedResetEmail, data)
    } catch (error) {
      showTemporaryNotice(error.message || 'Unable to prepare password reset. Please try again.')
    }
  }

  if (isAdmin) {
    return (
      <section className="auth-suite-page" aria-label="Super Admin Login">
        <div className="auth-shell single">
          <article className="auth-card">
            <header className="auth-card-header">
              <BrandBlock />
              <Link to="/login">Sign In</Link>
            </header>
            <div className="auth-form-zone">
              <h1>Super Admin Login</h1>
              <p>Access platform administration securely.</p>
              <form onSubmit={(event) => submitSignIn(event, { source: 'super_admin_login_submit', target: '/super-admin', workspace: 'superAdmin' })}>
                <label><span>Email Address</span><div className="auth-input"><Mail size={18} /><input autoComplete="email" name="email" required type="email" placeholder="Enter your email address" /></div></label>
                <label><span>Password</span><PasswordInput required placeholder="Enter your password" /></label>
                <button className="auth-primary" disabled={signInLoading} type="submit">{signInLoading ? 'Signing In...' : 'Sign In'}</button>
              </form>
            </div>
          </article>
        </div>
        {authNotice && <div className="action-toast" role="status">{authNotice}</div>}
      </section>
    )
  }

  if (isLogin) {
    return (
      <section className="auth-suite-page auth-register-page auth-login-page" aria-label="Sign In">
        <div className="auth-register-shell">
          <header className="auth-register-header">
            <BrandBlock />
            <p>New to Legal World? <Link to="/signup/individual">Sign Up</Link></p>
          </header>

          <main className="auth-register-card auth-login-card">
            <div className="auth-register-main">
              <div className="auth-register-title">
                <h1>Welcome Back</h1>
                <p>Sign in to continue to your account</p>
              </div>

              <div className="auth-flow-section">
                <SignupStepHeader step="1" title="Choose Account Type" detail="Select the workspace you want to open" />
                <WorkspaceSelector selectedWorkspace={selectedWorkspace} setSelectedWorkspace={changeWorkspace} />
              </div>

              <button
                className="auth-google auth-login-google"
                onClick={() => showTemporaryNotice('Google sign in is ready for backend OAuth connection.')}
                type="button"
              >
                <span>G</span>Continue with Google
              </button>
              <div className="auth-divider"><span />or sign in with email<span /></div>

              <form className="auth-register-form auth-login-form" onSubmit={(event) => submitSignIn(event, { source: 'login_form_submit' })}>
                <div className="auth-two-col">
                  <label><span>Email Address</span><div className="auth-input"><Mail size={18} /><input autoComplete="email" name="email" required type="email" placeholder="Enter your email address" /></div></label>
                  <label><span>Password</span><PasswordInput required placeholder="Enter your password" /></label>
                </div>

                <div className="auth-row">
                  <label className="auth-check"><input defaultChecked type="checkbox" />Remember me</label>
                  <button className="link-button" onClick={() => setShowForgotPassword(true)} type="button">Forgot password?</button>
                </div>

                <button className="auth-primary auth-register-submit" disabled={signInLoading} type="submit">
                  {signInLoading ? 'Signing In...' : 'Sign In'} {!signInLoading && <ArrowRight size={17} />}
                </button>
              </form>

              <div className="auth-secure-note">
                <ShieldCheck size={24} />
                <div>
                  <strong>Your data is 100% secure and encrypted</strong>
                  <span>We never share your information with anyone.</span>
                </div>
              </div>

              <TrustStrip />
            </div>

            <SigninSummaryPanel selectedWorkspace={selectedWorkspace} />
          </main>

          {showForgotPassword && (
            <div className="action-modal-backdrop" role="presentation">
              <section className="action-modal" aria-label="Forgot password" aria-modal="true" role="dialog">
                <div className="action-modal-heading">
                  <span className="action-modal-icon"><Lock size={21} /></span>
                  <div><strong>Reset Password</strong><p>Enter your email and Legal World will send a secure verification code.</p></div>
                </div>
                <label className="field full-width-field">
                  <Mail size={16} />
                  <input aria-label="Reset email" onChange={(event) => setResetEmail(event.target.value)} placeholder="Enter your email address" type="email" value={resetEmail} />
                </label>
                <div className="action-modal-actions">
                  <button className="secondary-button" onClick={() => setShowForgotPassword(false)} type="button">Cancel</button>
                  <button className="primary-button" onClick={submitPasswordReset} type="button">Send OTP</button>
                </div>
              </section>
            </div>
          )}
          {authNotice && <div className="action-toast" role="status">{authNotice}</div>}

          <AuthBenefits />

          <footer className="auth-register-footer">
            <span>&copy; 2026 Legal World. All rights reserved.</span>
            <nav>
              <Link to="/website/terms-of-services">Terms of Service</Link>
              <Link to="/website/privacy-policy">Privacy Policy</Link>
              <Link to="/website/disclaimer">Disclaimer</Link>
            </nav>
          </footer>
        </div>
      </section>
    )
  }

  if (!isLogin) {
    return (
      <section className="auth-suite-page auth-register-page" aria-label="Sign Up">
        <div className="auth-register-shell">
          <header className="auth-register-header">
            <BrandBlock />
            <p>Already have an account? <Link to="/login">Sign In</Link></p>
          </header>

          <main className="auth-register-card">
            <div className="auth-register-main">
              <div className="auth-register-title">
                <h1>Create Your Account</h1>
                <p>Start your 7-day free trial. Cancel anytime.</p>
              </div>

              <form className="auth-register-form" onSubmit={submitSignup}>
                <div className={`auth-flow-section auth-mobile-step-panel ${mobileSignupStep === 'account' ? 'is-open' : 'is-collapsed'}`}>
                  <SignupStepHeader detail="Select how you want to use Legal World" isOpen={mobileSignupStep === 'account'} onToggle={() => setMobileSignupStep('account')} step="1" title="Choose Account Type" />
                  <div className="auth-mobile-step-content">
                    <WorkspaceSelector selectedWorkspace={selectedWorkspace} setSelectedWorkspace={changeWorkspace} />
                  </div>
                </div>

                <PlanSelector
                  plans={plans}
                  plansLoading={plansLoading}
                  billingCycle={billingCycle}
                  isOpen={mobileSignupStep === 'plan'}
                  onOpen={() => setMobileSignupStep('plan')}
                  onSelectBillingCycle={() => setMobileSignupStep('details')}
                  onSelectPlan={selectPlan}
                  selectedPlanId={selectedPlanId}
                  selectedWorkspace={selectedWorkspace}
                  setBillingCycle={setBillingCycle}
                  showBillingOptions={!selectedPlan.enterprise}
                />

                <div className={`auth-flow-section auth-mobile-step-panel ${mobileSignupStep === 'details' ? 'is-open' : 'is-collapsed'}`}>
                  <SignupStepHeader detail="Enter your details to create your account" isOpen={mobileSignupStep === 'details'} onToggle={() => setMobileSignupStep('details')} step="3" title="Account Information" />
                  <div className="auth-mobile-step-content">
                    <div className="auth-two-col auth-three-col">
                      <label><span>Full Name</span><div className="auth-input"><UserRound size={18} /><input name="full_name" required placeholder="Full Name" /></div></label>
                      <label><span>Email Address</span><div className="auth-input"><Mail size={18} /><input name="email" required type="email" placeholder="Email Address" /></div></label>
                      <label><span>Phone Number</span><div className="auth-input"><Phone size={18} /><input name="phone" required placeholder="Phone Number" /></div></label>
                      {/* Law Firm account fields are temporarily hidden.
                      {selectedWorkspace === 'lawFirm' && <label><span>Law Firm Name</span><div className="auth-input"><Building2 size={18} /><input name="law_firm_name" required placeholder="Law Firm Name" /></div></label>}
                      {selectedWorkspace === 'lawFirm' && <label><span>Role / Designation</span><div className="auth-input"><UsersRound size={18} /><input name="designation" required placeholder="Role / Designation" /></div></label>}
                      */}
                      <label><span>Password</span><PasswordInput required placeholder="Password" /></label>
                      <label><span>Confirm Password</span><PasswordInput autoComplete="new-password" name="confirm_password" required placeholder="Confirm Password" /></label>
                    </div>
                    <label className="auth-check"><input required type="checkbox" />I agree to the <Link to="/website/terms-of-services">Terms of Service</Link> and <Link to="/website/privacy-policy">Privacy Policy</Link></label>
                  </div>
                </div>

                {selectedPlan.enterprise ? (
                  <EnterpriseFields isOpen={mobileSignupStep === 'payment'} onBack={() => setEnterpriseSubmitted(false)} onOpen={() => setMobileSignupStep('payment')} submitted={enterpriseSubmitted} />
                ) : (
                  <PaymentFields billingCycle={billingCycle} isOpen={mobileSignupStep === 'payment'} onOpen={() => setMobileSignupStep('payment')} plan={selectedPlan} />
                )}

                {!(selectedPlan.enterprise && enterpriseSubmitted) && (
                  <>
                    <button className="auth-primary auth-register-submit" disabled={signupLoading || plansLoading || currentWorkspacePlans.length === 0} type="submit">
                      <Lock size={17} />{signupLoading ? 'Creating Account...' : selectedPlan.enterprise ? 'Submit Sales Request' : 'Start 7-Day Free Trial'}
                    </button>
                    {!selectedPlan.enterprise && <p className="auth-trial-note">You won&apos;t be charged until your trial ends. Then {getDisplayPrice(selectedPlan, billingCycle)}.</p>}
                  </>
                )}
              </form>
            </div>

            <SignupSummarySidebar billingCycle={billingCycle} onEdit={() => window.scrollTo({ top: 0, behavior: 'smooth' })} selectedPlan={selectedPlan} selectedWorkspace={selectedWorkspace} />
          </main>

          <footer className="auth-register-footer">
            <span>&copy; 2026 Legal World. All rights reserved.</span>
            <nav>
              <Link to="/website/terms-of-services">Terms of Service</Link>
              <Link to="/website/privacy-policy">Privacy Policy</Link>
              <a href="/website/refund-policy">Refund Policy</a>
            </nav>
          </footer>
        </div>
      </section>
    )
  }

  return null
}

export default AuthFlow
