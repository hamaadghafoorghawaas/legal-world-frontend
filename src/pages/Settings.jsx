import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, ArrowLeft, BadgeCheck, Bell, Bot, BriefcaseBusiness, Calendar, Camera, CheckCircle2, CircleHelp, CreditCard, Database, Eye, EyeOff, Files, History, KeyRound, Laptop, Loader2, LockKeyhole, Plus, Receipt, Save, ShieldCheck, SlidersHorizontal, Trash2, Upload, UserRound, Users, X } from 'lucide-react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import ContentCard from '../components/ContentCard'
import NotificationSettings from '../components/NotificationSettings'
import BillingSettings from '../components/BillingSettings'
import PrivacySettings from '../components/PrivacySettings'
import EmailChangeCard from '../components/EmailChangeCard'
import { BAR_COUNCILS, PRACTISING_COURTS, PROVINCES, normalizeProvince } from '../data/profileOptions'
import PageHeader from '../components/PageHeader'
import { baseUrl, baseUrlNoApi, isLoggedIn, resolveFileUrl } from '../@utils/constants'
import { formatTokens, firmOnlyRoutes, roleDisplayName } from '../data/workspaceAccess'
import { fetchWorkspaceAIUsage } from '../services/aiUsageService'
import { clearAccountSession } from '../data/workspaceAccess'
import { fetchBriefcaseSummary } from '../services/briefcaseService'
import { fetchClients } from '../services/clientService'
import { fetchLawFirmTeamMembers } from '../services/lawFirmService'
import { PASSWORD_MISMATCH, formatCnicInput, passwordRuleStatus, validateInvoice, validatePasswordChange, validateProfile } from '../utils/settingsValidation'
import { DATE_FORMAT_OPTIONS, TIME_ZONE_OPTIONS, formatDate, formatDateTime, setDatePreferences } from '../utils/datePreferences'

const profileFields = [
  ['full_name', 'Full Name', ''],
  ['designation', 'Professional Title', ''],
  ['cnic', 'CNIC', ''],
  ['province', 'Province', ''],
  ['city', 'City', ''],
  ['phone', 'Phone', ''],
  ['bar_council', 'Bar Council', ''],
  ['enrolment_number', 'Enrolment Number', ''],
]
const professionalFieldNames = ['full_name', 'designation', 'bar_council', 'enrolment_number']
const profileSelectOptions = { province: PROVINCES, bar_council: BAR_COUNCILS }
const profilePlaceholders = { cnic: '35202-1234567-1', phone: '0300-1234567', enrolment_number: 'e.g. LHC/12345' }

const expertiseSuggestions = [
  'Administrative Law', 'Admiralty and Maritime Law', 'Alternative Dispute Resolution', 'Animal Law', 'Anti-Corruption and Accountability',
  'Antitrust and Competition Law', 'Aviation Law', 'Arbitration', 'Banking and Finance', 'Bankruptcy and Insolvency',
  'Business and Commercial Law', 'Civil Litigation', 'Civil Rights', 'Class Actions', 'Commercial Litigation',
  'Constitutional Law', 'Construction Law', 'Contracts', 'Consumer Protection', 'Corporate Governance', 'Corporate Law',
  'Criminal Defense', 'Criminal Law', 'Customs and Trade Law', 'Cybercrime', 'Data Protection and Privacy', 'Defamation',
  'Disability Law', 'Education Law', 'Employment and Labor Law', 'Elections and Political Law', 'Energy and Natural Resources',
  'Environmental Law', 'Entertainment and Media Law', 'Estate Planning', 'Family Law', 'Financial Regulation', 'Franchising',
  'Healthcare Law', 'Human Rights', 'Immigration and Nationality Law', 'Insurance Law', 'Intellectual Property',
  'International Commercial Law', 'International Humanitarian Law', 'International Trade', 'Islamic Banking and Finance', 'Islamic Law',
  'Judicial Review', 'Juvenile Justice', 'Landlord and Tenant Law', 'Legal Compliance', 'Mediation', 'Medical Negligence',
  'Mergers and Acquisitions', 'Military Law', 'Mining Law', 'Nonprofit and Charity Law', 'Patents', 'Personal Injury',
  'Property and Real Estate', 'Public International Law', 'Public Procurement', 'Refugee and Asylum Law', 'Securities and Capital Markets',
  'Sports Law', 'Succession and Inheritance', 'Tax Law', 'Technology Law', 'Telecommunications Law', 'Trademarks and Copyright',
  'Trusts and Waqf', 'White-Collar Crime', 'Workers’ Compensation',
]

const bankFields = [
  ['bank_name', 'Bank Name'],
  ['account_holder_name', 'Account Holder Name'],
  ['iban_number', 'IBAN Number'],
  ['account_number', 'Account Number'],
]

const createBankAccount = () => Object.fromEntries(bankFields.map(([name]) => [name, '']))

const defaultPaymentNote = 'Thank you for placing your trust in our legal services. Kindly complete your payment within 7 days using the provided payment details and include your invoice number as a reference. We sincerely appreciate your cooperation and continued confidence in our services.'

const profileInitialValues = { ...Object.fromEntries(profileFields.map(([name]) => [name, ''])), areas_of_expertise: [], practising_courts: [] }
// Choices match AccountSettingsSerializer in the API.
const preferenceGroups = [
  {
    title: 'Notifications and reminders',
    description: 'Where alerts reach you and the defaults for new reminders.',
    icon: Bell,
    fields: [
      ['notification_channel', 'Notification channel', ['Email and in-app', 'Email', 'In-app', 'None']],
      ['hearing_reminder_days', 'Default hearing reminder', ['Same day', '1 day before', '3 days before', '7 days before']],
      ['task_default_priority', 'Default task priority', ['Low', 'Normal', 'High', 'Urgent']],
    ],
  },
  {
    title: 'Cases and documents',
    description: 'Defaults used when you create cases and upload documents.',
    icon: BriefcaseBusiness,
    fields: [
      ['default_jurisdiction', 'Default jurisdiction', ['Pakistan']],
      ['case_default_status', 'Default case status', ['Draft', 'New', 'Open']],
      ['document_indexing', 'Document indexing', ['On upload', 'Manual', 'Disabled']],
    ],
  },
  {
    title: 'AI and audit',
    description: 'How Lex AI starts and whether sensitive actions are logged.',
    icon: Bot,
    fields: [
      ['ai_default_mode', 'Default AI mode', ['Research and drafting', 'Research', 'Drafting', 'Disabled']],
      ['audit_sensitive_actions', 'Audit sensitive actions', ['Enabled', 'Disabled']],
    ],
  },
]
const invoiceCurrencyOptions = [['PKR', 'Pakistani Rupee (PKR)'], ['USD', 'US Dollar (USD)'], ['GBP', 'British Pound (GBP)'], ['AED', 'UAE Dirham (AED)'], ['SAR', 'Saudi Riyal (SAR)'], ['EUR', 'Euro (EUR)']]
const preferenceExampleDate = '2026-12-09T12:35:00Z'

const accountSettingsInitialValues = {
  mfa_enabled: false,
  date_format: 'DD MMM YYYY',
  timezone: 'Asia/Karachi',
  default_jurisdiction: 'Pakistan',
  notification_channel: 'Email and in-app',
  case_default_status: 'Draft',
  hearing_reminder_days: '1 day before',
  task_default_priority: 'Normal',
  document_indexing: 'On upload',
  ai_default_mode: 'Research and drafting',
  audit_sensitive_actions: 'Enabled',
}
const invoiceInitialValues = Object.fromEntries([...bankFields.map(([name]) => [name, '']), ['bank_accounts', [createBankAccount()]], ['chamber_name', ''], ['chamber_email', ''], ['chamber_phone', ''], ['chamber_address', ''], ['currency', 'PKR'], ['default_tax', '0.00'], ['payment_due_days', '7'], ['invoice_access', ''], ['payment_note', defaultPaymentNote], ['chamber_logo', ''], ['e_signature', ''], ['auto_apply_signature', false]])

function emptyValue(value) {
  return value === null || value === undefined ? '' : value
}

function normalizeExpertise(value) {
  if (Array.isArray(value)) return value.filter(Boolean).map((item) => String(item).trim()).filter(Boolean)
  if (!value) return []
  try {
    const parsed = JSON.parse(value)
    if (Array.isArray(parsed)) return normalizeExpertise(parsed)
  } catch {
    // Support the legacy comma-separated profile field during rollout.
  }
  return String(value).split(',').map((item) => item.trim()).filter(Boolean)
}

const GIGABYTE_IN_BYTES = 1024 ** 3

function toFiniteNumber(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function storageLabelToGigabytes(value) {
  const match = String(value || '').trim().match(/^([\d.]+)\s*(B|KB|MB|GB|TB)$/i)
  if (!match) return null
  const amount = Number(match[1])
  if (!Number.isFinite(amount)) return null
  const units = { b: 1 / GIGABYTE_IN_BYTES, kb: 1 / (1024 ** 2), mb: 1 / 1024, gb: 1, tb: 1024 }
  return amount * units[match[2].toLowerCase()]
}

// One decimal below 10% so small usage reads "0.5% used", not "0%" or "1%".
function formatPercentUsed(percent) {
  if (typeof percent !== 'number' || !Number.isFinite(percent)) return ''
  const capped = Math.min(Math.max(percent, 0), 100)
  return `${capped < 10 ? Number(capped.toFixed(1)) : Math.round(capped)}% used`
}

function percentLabel(used, limit) {
  if (typeof used !== 'number' || typeof limit !== 'number' || limit <= 0) return ''
  return formatPercentUsed((used / limit) * 100)
}

function formatSubscriptionIdentifier(value) {
  const normalized = String(value || '').trim()
  return normalized
    ? normalized.replace(/[_-]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
    : '—'
}

function formatBillingCycle(value) {
  const normalized = String(value || '').trim().toLowerCase()
  if (!normalized) return '—'
  return normalized.charAt(0).toUpperCase() + normalized.slice(1)
}

function formatSubscriptionStatus(value) {
  const normalized = String(value || '').trim().toLowerCase()
  if (normalized === 'trial_active') return 'Free Trial – Active'
  if (normalized === 'trial_expired') return 'Trial Expired'
  if (!normalized) return '—'
  return normalized.replace(/[_-]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function formatPackagePrice(value, billingCycle) {
  if (value === null || value === undefined || value === '') return '—'
  if (String(value).toLowerCase() === 'custom') return 'Custom Pricing'

  const amount = Number(String(value).replace(/[^\d.-]/g, ''))
  if (Number.isNaN(amount)) return String(value)
  return `PKR ${amount.toLocaleString('en-PK')} / ${formatBillingCycle(billingCycle === 'enterprise' ? 'Custom' : billingCycle)}`
}

function mapApiValues(fields, data) {
  return Object.fromEntries(fields.map((name) => [name, emptyValue(data?.[name])]))
}

function resolveInvoiceFileUrl(value) {
  if (!value) return ''
  try {
    return new URL(value, baseUrlNoApi).toString()
  } catch {
    return String(value)
  }
}

function getProfileImageValue(userData) {
  const value = String(userData?.profile_image || userData?.image || '').trim()
  return /Profile\/default\.jpeg(?:\?.*)?$/i.test(value) ? '' : value
}

function getErrorMessage(data, fallback) {
  if (!data || typeof data !== 'object') return fallback
  if (data.detail || data.message || data.error) return data.detail || data.message || data.error

  const firstError = Object.values(data).flat?.()[0]
  return typeof firstError === 'string' ? firstError : fallback
}

async function accountRequest(path, options = {}) {
  const token = isLoggedIn()
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      ...(options.isMultipart ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  })
  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(getErrorMessage(data, 'Unable to save account settings. Please try again.'))
  }

  return data
}

function SettingsPage() {
  const pageRef = useRef(null)
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const returnTarget = location.state?.returnTo || '/dashboard'
  const returnLabel = location.state?.returnLabel || 'Go to Dashboard'
  const requestedTab = searchParams.get('tab')
  const [activeTab, setActiveTab] = useState('profile')
  const activeSettingsTab = ['invoice', 'security', 'usage', 'notifications', 'preferences', 'privacy'].includes(requestedTab) ? requestedTab : activeTab
  const [flow, setFlow] = useState('idle')
  const [flowError, setFlowError] = useState('')
  const [bankAccountError, setBankAccountError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [passwordChangedAt, setPasswordChangedAt] = useState(null)
  // Where to go once unsaved changes are saved or discarded: a path, or { tab } for a tab switch.
  const [leaveTarget, setLeaveTarget] = useState(null)
  // Values as last loaded from (or saved to) the server; edits are compared against these.
  const [savedSnapshot, setSavedSnapshot] = useState(null)
  const [profileValues, setProfileValues] = useState(profileInitialValues)
  const [expertiseInput, setExpertiseInput] = useState('')
  const [expertiseOpen, setExpertiseOpen] = useState(false)
  const [emailVerified, setEmailVerified] = useState(false)
  const [profileHeader, setProfileHeader] = useState({ full_name: '', designation: '', email: '', profile_image: '' })
  const [profileUpload, setProfileUpload] = useState({ file: null, previewUrl: '', fileName: '', error: '' })
  const [workspaceAccess, setWorkspaceAccess] = useState({})
  const [accountSettingsValues, setAccountSettingsValues] = useState(accountSettingsInitialValues)
  const [loginHistory, setLoginHistory] = useState([])
  const [loginHistoryPage, setLoginHistoryPage] = useState(1)
  const [invoiceValues, setInvoiceValues] = useState(invoiceInitialValues)
  const [settingsState, setSettingsState] = useState(() => (
    isLoggedIn()
      ? { loading: true, error: '' }
      : { loading: false, error: 'Please sign in to view settings.' }
  ))
  const [aiUsage, setAIUsage] = useState(null)
  const [resourceUsage, setResourceUsage] = useState({ briefcase: null, clientCount: null, userCount: null })
  const [invoiceFiles, setInvoiceFiles] = useState({ chamber_logo: null, e_signature: null })
  const [secureInvoicePreviews, setSecureInvoicePreviews] = useState({ chamber_logo: '', e_signature: '' })
  const [invoiceUploadState, setInvoiceUploadState] = useState({
    chamber_logo: { status: 'idle', previewUrl: '', fileName: '', error: '' },
    e_signature: { status: 'idle', previewUrl: '', fileName: '', error: '' },
  })
  const [brokenInvoicePreviews, setBrokenInvoicePreviews] = useState({})
  const invoiceFileInputRefs = useRef({})
  const profileFileInputRef = useRef(null)
  const paymentNoteRef = useRef(null)

  // Invoice artwork is intentionally served by an authenticated API endpoint.
  // Turn it into an in-memory object URL so it can still be previewed by an
  // <img>, which cannot attach our bearer token itself.
  useEffect(() => {
    let active = true
    const objectUrls = []

    const loadSecurePreviews = async () => {
      const next = { chamber_logo: '', e_signature: '' }
      await Promise.all(['chamber_logo', 'e_signature'].map(async (name) => {
        const url = resolveInvoiceFileUrl(invoiceValues[name])
        if (!url) return
        try {
          const response = await fetch(url, {
            headers: { Authorization: `Bearer ${isLoggedIn()}` },
          })
          if (!response.ok) return
          const objectUrl = URL.createObjectURL(await response.blob())
          objectUrls.push(objectUrl)
          next[name] = objectUrl
        } catch {
          // A missing optional asset should leave its upload placeholder intact.
        }
      }))
      if (active) setSecureInvoicePreviews(next)
    }

    loadSecurePreviews()
    return () => {
      active = false
      objectUrls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [invoiceValues.chamber_logo, invoiceValues.e_signature])

  const [passwordValues, setPasswordValues] = useState({ current_password: '', new_password: '', confirm_password: '' })
  const [visiblePasswords, setVisiblePasswords] = useState({ current_password: false, new_password: false, confirm_password: false })
  const backendSubscription = workspaceAccess.subscription || workspaceAccess.workspace?.subscription || {}
  const isTrialSubscription = String(backendSubscription.subscription_status || '').toLowerCase() === 'trial_active'
  const trialDaysRemaining = Number(backendSubscription.trial_days_remaining)
  const isLawFirmWorkspace = String(workspaceAccess.account_type || '').startsWith('law_firm') || workspaceAccess.account_type === 'enterprise'
  // Individual lawyers run a practice (chamber); firms and enterprises get firm wording.
  const practiceWord = isLawFirmWorkspace ? 'Law Firm' : 'Practice'
  const roleName = roleDisplayName(workspaceAccess.role_key, { workspaceType: isLawFirmWorkspace ? 'law_firm' : 'individual' })
  const usageLimitRows = [
    ...(isLawFirmWorkspace ? [['users', 'Users', backendSubscription.user_limit]] : []),
    ['storage', 'Storage', backendSubscription.storage_limit],
    ['cases', 'Cases', backendSubscription.case_limit ?? backendSubscription.active_case_limit ?? 'Unlimited'],
    // ['clients', 'Clients', backendSubscription.client_limit ?? 'Unlimited'],
    ['aiTokens', 'AI Tokens', backendSubscription.ai_token_limit],
  ].filter(([key, , limit]) => key === 'aiTokens' || (limit !== undefined && limit !== null && limit !== ''))
  const usageIconMap = {
    aiTokens: Bot,
    cases: BriefcaseBusiness,
    // clients: Users,
    storage: Database,
    users: Users,
  }
  const loginHistoryPageSize = 5
  const loginHistoryPageCount = Math.max(1, Math.ceil(loginHistory.length / loginHistoryPageSize))
  const visibleLoginHistory = loginHistory.slice((loginHistoryPage - 1) * loginHistoryPageSize, loginHistoryPage * loginHistoryPageSize)

  const switchTab = (tab) => {
    setActiveTab(tab)
    setFieldErrors({})
    if (requestedTab) {
      navigate('/settings', { replace: true })
    }
  }
  const tabButtonProps = (tab) => ({
    'aria-selected': activeSettingsTab === tab,
    className: activeSettingsTab === tab ? 'is-active' : '',
    onClick: () => {
      if (tab === activeSettingsTab) return
      if (isDirty) {
        setLeaveTarget({ tab })
        setFlow('leave')
        return
      }
      switchTab(tab)
    },
    role: 'tab',
    type: 'button',
  })
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  const invoiceDefaultsOf = (values) => ({ currency: values.currency, default_tax: values.default_tax, payment_due_days: values.payment_due_days })
  // Unsaved edits on one tab. Switching tabs with edits asks first, so only the
  // open tab can hold any, and Save covers exactly that tab.
  const tabHasChanges = (tab) => {
    if (!savedSnapshot) return false
    if (tab === 'profile') return !same(profileValues, savedSnapshot.profile) || Boolean(profileUpload.file)
    if (tab === 'invoice') return !same(invoiceValues, savedSnapshot.invoice) || Object.values(invoiceFiles).some(Boolean)
    if (tab === 'preferences') return !same(accountSettingsValues, savedSnapshot.account) || !same(invoiceDefaultsOf(invoiceValues), invoiceDefaultsOf(savedSnapshot.invoice))
    if (tab === 'security') return !same(accountSettingsValues, savedSnapshot.account) || Object.values(passwordValues).some((value) => value !== '')
    return false
  }
  const savableTabs = ['profile', 'invoice', 'preferences', 'security']
  const isSavableTab = savableTabs.includes(activeSettingsTab)
  const isDirty = tabHasChanges(activeSettingsTab)
  const discardChanges = () => {
    if (!savedSnapshot) return
    setProfileValues(savedSnapshot.profile)
    setInvoiceValues(savedSnapshot.invoice)
    setAccountSettingsValues(savedSnapshot.account)
    setPasswordValues({ current_password: '', new_password: '', confirm_password: '' })
    setProfileUpload((current) => {
      if (current.previewUrl.startsWith('blob:')) URL.revokeObjectURL(current.previewUrl)
      return { file: null, previewUrl: '', fileName: '', error: '' }
    })
    if (profileFileInputRef.current) profileFileInputRef.current.value = ''
    setInvoiceFiles({ chamber_logo: null, e_signature: null })
    setInvoiceUploadState({
      chamber_logo: { status: 'idle', previewUrl: '', fileName: '', error: '' },
      e_signature: { status: 'idle', previewUrl: '', fileName: '', error: '' },
    })
    setExpertiseInput('')
    setFieldErrors({})
    setBankAccountError('')
  }
  const goToLeaveTarget = () => {
    const target = leaveTarget ?? returnTarget
    setLeaveTarget(null)
    setFlow('idle')
    if (typeof target === 'object' && target?.tab) switchTab(target.tab)
    else navigate(target)
  }
  const discardAndLeave = () => {
    discardChanges()
    goToLeaveTarget()
  }
  // Back, Cancel and any other link: ask before dropping edits.
  const requestLeave = (event, target) => {
    if (!isDirty) return
    event.preventDefault()
    setLeaveTarget(target)
    setFlow('leave')
  }
  const hasCompleteBankAccount = () => (invoiceValues.bank_accounts || []).some((account) => (
    String(account.bank_name || '').trim()
    && String(account.account_holder_name || '').trim()
    && (String(account.iban_number || '').trim() || String(account.account_number || '').trim())
  ))
  const clearFieldError = (key) => setFieldErrors((current) => {
    if (!current[key]) return current
    const next = { ...current }
    delete next[key]
    return next
  })
  const fieldErrorProps = (key) => ({
    'aria-invalid': Boolean(fieldErrors[key]),
    'aria-describedby': fieldErrors[key] ? `settings-error-${key}` : undefined,
  })
  const renderFieldError = (key) => fieldErrors[key]
    ? <small className="billing-field-error settings-field-error" id={`settings-error-${key}`} role="alert">{fieldErrors[key]}</small>
    : null
  // Checks the fields of the tab being saved (both tabs for "save all").
  // Shows each problem under its field and returns false so nothing is sent.
  const validateBeforeSave = (scope = 'active') => {
    const errors = {
      ...(scope === 'all' || activeSettingsTab === 'profile' ? validateProfile(profileValues) : {}),
      ...(scope === 'all' || activeSettingsTab === 'invoice' ? validateInvoice(invoiceValues) : {}),
      ...(scope === 'all' || activeSettingsTab === 'security' ? validatePasswordChange(passwordValues) : {}),
    }
    setFieldErrors(errors)
    const [firstKey] = Object.keys(errors)
    if (!firstKey) return true
    window.requestAnimationFrame(() => {
      const field = document.querySelector(`[name="${firstKey}"]`)
      field?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      field?.focus({ preventScroll: true })
    })
    return false
  }
  const handleSave = (event, scope = 'active') => {
    event?.preventDefault()
    if (!isDirty) return
    if (!validateBeforeSave(scope)) return
    if ((scope === 'all' || activeSettingsTab === 'invoice') && !hasCompleteBankAccount()) {
      const message = 'Enter at least one bank name, account holder, and IBAN or account number before saving invoice settings.'
      setBankAccountError(message)
      setSettingsState((current) => ({ ...current, error: message }))
      window.requestAnimationFrame(() => document.querySelector('.invoice-bank-settings')?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
      return
    }
    setBankAccountError('')
    setSettingsState((current) => ({ ...current, error: '' }))
    setFlowError('')
    processAction(scope)
  }
  const processAction = async (scope = 'active') => {
    setFlow('saving')
    setFlowError('')

    try {
      if (scope === 'all') {
        const userData = await saveProfile()
        window.localStorage.setItem('user_data', JSON.stringify({ ...JSON.parse(window.localStorage.getItem('user_data') || '{}'), user: userData }))
        window.dispatchEvent(new Event('legal-world-profile-change'))
        setProfileHeader({ full_name: emptyValue(userData.full_name), designation: emptyValue(userData.designation), email: emptyValue(userData.email), profile_image: getProfileImageValue(userData) })
        setDatePreferences(await accountRequest('/account/settings/', { method: 'PATCH', body: JSON.stringify(accountSettingsValues) }))
        if (passwordValues.new_password.trim()) {
          await accountRequest('/account/password/change/', { method: 'POST', body: JSON.stringify(passwordValues) })
          setPasswordValues({ current_password: '', new_password: '', confirm_password: '' })
        }
        const allInvoiceData = new FormData()
        Object.entries(invoiceValues).forEach(([name, value]) => { if (!['chamber_logo', 'e_signature'].includes(name)) allInvoiceData.append(name, name === 'bank_accounts' ? JSON.stringify(value ?? []) : value ?? '') })
        Object.entries(invoiceFiles).forEach(([name, file]) => { if (file) allInvoiceData.append(name, file) })
        const savedInvoiceSettings = await accountRequest('/billing-invoice/invoice-settings/', { method: 'PATCH', body: allInvoiceData, isMultipart: true })
        setInvoiceValues((current) => ({ ...current, ...savedInvoiceSettings }))
        setInvoiceFiles({ chamber_logo: null, e_signature: null })
      } else if (activeSettingsTab === 'profile') {
        const userData = await saveProfile()
        window.localStorage.setItem('user_data', JSON.stringify({
          ...JSON.parse(window.localStorage.getItem('user_data') || '{}'),
          user: userData,
        }))
        window.dispatchEvent(new Event('legal-world-profile-change'))
        setProfileHeader({ full_name: emptyValue(userData.full_name), designation: emptyValue(userData.designation), email: emptyValue(userData.email), profile_image: getProfileImageValue(userData) })

      } else if (activeSettingsTab === 'preferences') {
        const savedPreferences = await accountRequest('/account/settings/', { method: 'PATCH', body: JSON.stringify(accountSettingsValues) })
        setDatePreferences(savedPreferences)
        await accountRequest('/billing-invoice/invoice-settings/', {
          method: 'PATCH',
          body: JSON.stringify({ currency: invoiceValues.currency, default_tax: invoiceValues.default_tax, payment_due_days: invoiceValues.payment_due_days }),
        })
      } else if (scope === 'all' || activeSettingsTab === 'invoice') {
        const formData = new FormData()
        Object.entries(invoiceValues).forEach(([name, value]) => { if (!['chamber_logo', 'e_signature'].includes(name)) formData.append(name, name === 'bank_accounts' ? JSON.stringify(value ?? []) : value ?? '') })
        Object.entries(invoiceFiles).forEach(([name, file]) => { if (file) formData.append(name, file) })
        const savedInvoiceSettings = await accountRequest('/billing-invoice/invoice-settings/', { method: 'PATCH', body: formData, isMultipart: true })
        setInvoiceValues((current) => ({ ...current, ...savedInvoiceSettings }))
        setInvoiceFiles({ chamber_logo: null, e_signature: null })
      } else if (scope === 'all' || activeSettingsTab === 'security') {
        await accountRequest('/account/settings/', {
          method: 'PATCH',
          body: JSON.stringify(accountSettingsValues),
        })
        if (passwordValues.new_password.trim()) {
          await accountRequest('/account/password/change/', {
            method: 'POST',
            body: JSON.stringify(passwordValues),
          })
          setPasswordValues({ current_password: '', new_password: '', confirm_password: '' })
        }
      }

      await loadSettings()
      setFlow('success')
      return true
    } catch (error) {
      setFlowError(error.message || 'Unable to save account settings. Please try again.')
      setFlow('error')
      return false
    }
  }
  const saveAndLeave = async () => {
    if (!validateBeforeSave()) {
      setFlow('idle')
      return
    }
    setFlow('saving')
    const saved = await processAction()
    if (saved) goToLeaveTarget()
  }
  const toggleCourt = (court) => setProfileValues((current) => {
    const courts = current.practising_courts || []
    return { ...current, practising_courts: courts.includes(court) ? courts.filter((item) => item !== court) : [...courts, court] }
  })
  const renderProfileField = ([name, label]) => {
    const options = profileSelectOptions[name]
    const value = profileValues[name] ?? ''
    return (
      <label key={name}>
        <span>{label}</span>
        {options ? (
          <select {...fieldErrorProps(name)} name={name} onChange={updateProfileValue(name)} value={value}>
            <option value="">Select {label.toLowerCase()}</option>
            {value && !options.includes(value) && <option value={value}>{value} (please choose from the list)</option>}
            {options.map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
        ) : (
          <input {...fieldErrorProps(name)} inputMode={['cnic', 'phone'].includes(name) ? 'numeric' : undefined} name={name} onChange={updateProfileValue(name)} placeholder={profilePlaceholders[name]} aria-required={name === 'full_name' ? true : undefined} value={value} />
        )}
        {renderFieldError(name)}
      </label>
    )
  }
  const updateProfileValue = (name) => (event) => {
    clearFieldError(name)
    if (name === 'cnic') {
      setProfileValues((current) => ({ ...current, cnic: formatCnicInput(event.target.value) }))
      return
    }
    setProfileValues((current) => ({ ...current, [name]: event.target.value }))
  }
  const addExpertise = (value = expertiseInput) => {
    const name = String(value || '').trim().replace(/\s+/g, ' ')
    if (!name) return
    setProfileValues((current) => {
      const items = normalizeExpertise(current.areas_of_expertise)
      if (items.some((item) => item.toLowerCase() === name.toLowerCase())) return current
      return { ...current, areas_of_expertise: [...items, name] }
    })
    setExpertiseInput('')
  }
  const removeExpertise = (value) => setProfileValues((current) => ({
    ...current,
    areas_of_expertise: normalizeExpertise(current.areas_of_expertise).filter((item) => item !== value),
  }))
  const chooseProfileImage = (file) => {
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setProfileUpload((current) => ({ ...current, file: null, fileName: '', error: 'Choose a JPG, PNG, or WebP image.' }))
      return
    }
    setProfileUpload((current) => {
      if (current.previewUrl.startsWith('blob:')) URL.revokeObjectURL(current.previewUrl)
      return { file, previewUrl: URL.createObjectURL(file), fileName: file.name, error: '' }
    })
  }
  const saveProfile = async () => {
    const payload = {
      ...profileValues,
      areas_of_expertise: normalizeExpertise(profileValues.areas_of_expertise),
      practising_courts: profileValues.practising_courts || [],
    }
    // Use JSON for ordinary profile updates so arrays are preserved exactly.
    // Multipart is only needed when a new profile image is included.
    if (!profileUpload.file) {
      return accountRequest('/account/me/', { method: 'PATCH', body: JSON.stringify(payload) })
    }

    const formData = new FormData()
    Object.entries(payload).forEach(([name, value]) => {
      if (name === 'practising_courts') {
        if (value.length) value.forEach((item, index) => formData.append(`${name}[${index}]`, item))
        else formData.append(`${name}[0]`, '')
      } else if (name === 'areas_of_expertise') {
        const expertise = normalizeExpertise(value)
        // Indexed multipart keys are parsed as a DRF list. Send an explicit
        // empty item when all tags were removed so the saved list is cleared.
        if (expertise.length) expertise.forEach((item, index) => formData.append(`${name}[${index}]`, item))
        else formData.append(`${name}[0]`, '')
      } else formData.append(name, value ?? '')
    })
    if (profileUpload.file) formData.append('profile_image_file', profileUpload.file)
    const userData = await accountRequest('/account/me/', { method: 'PATCH', body: formData, isMultipart: true })
    setProfileUpload((current) => {
      if (current.previewUrl.startsWith('blob:')) URL.revokeObjectURL(current.previewUrl)
      return { file: null, previewUrl: '', fileName: '', error: '' }
    })
    if (profileFileInputRef.current) profileFileInputRef.current.value = ''
    return userData
  }
  const updatePasswordValue = (name) => (event) => {
    clearFieldError(name)
    setPasswordValues((current) => ({ ...current, [name]: event.target.value }))
  }
  const updateAccountSettingValue = (name) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value
    setAccountSettingsValues((current) => ({ ...current, [name]: value }))
  }
  const togglePasswordVisibility = (name) => {
    setVisiblePasswords((current) => ({ ...current, [name]: !current[name] }))
  }
  const setInvoiceUploadStatus = (name, values) => {
    setInvoiceUploadState((current) => ({ ...current, [name]: { ...current[name], ...values } }))
  }
  const uploadInvoiceFile = async (name, file) => {
    if (!file) return

    setBrokenInvoicePreviews((current) => ({ ...current, [name]: false }))

    if (!file.type.startsWith('image/')) {
      setInvoiceUploadStatus(name, { status: 'error', error: 'Please select an image file.' })
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      setInvoiceUploadStatus(name, { status: 'error', error: 'Please choose a file smaller than 2MB.' })
      return
    }

    const previousPreviewUrl = invoiceUploadState[name].previewUrl
    if (previousPreviewUrl) URL.revokeObjectURL(previousPreviewUrl)
    const previewUrl = URL.createObjectURL(file)
    setInvoiceFiles((current) => ({ ...current, [name]: file }))
    setInvoiceUploadStatus(name, { status: 'uploading', previewUrl, fileName: file.name, error: '' })

    try {
      const formData = new FormData()
      formData.append(name, file)
      const savedInvoiceSettings = await accountRequest('/billing-invoice/invoice-settings/', { method: 'PATCH', body: formData, isMultipart: true })
      setInvoiceValues((current) => ({ ...current, ...savedInvoiceSettings }))
      setInvoiceFiles((current) => ({ ...current, [name]: null }))
      setInvoiceUploadStatus(name, { status: 'uploaded', previewUrl: '', fileName: file.name, error: '' })
      URL.revokeObjectURL(previewUrl)
    } catch (error) {
      setInvoiceUploadStatus(name, { status: 'error', previewUrl, fileName: file.name, error: error.message || 'Upload failed. Please try again.' })
    }
  }
  const deleteInvoiceFile = async (name, label) => {
    if (!window.confirm(`Delete this ${label}? This cannot be undone.`)) return

    setInvoiceUploadStatus(name, { status: 'deleting', error: '' })
    try {
      const savedInvoiceSettings = await accountRequest('/billing-invoice/invoice-settings/', {
        method: 'PATCH',
        body: JSON.stringify({ [name]: null }),
      })
      const previewUrl = invoiceUploadState[name].previewUrl
      if (previewUrl) URL.revokeObjectURL(previewUrl)
      setInvoiceValues((current) => ({ ...current, ...savedInvoiceSettings, [name]: '' }))
      setBrokenInvoicePreviews((current) => ({ ...current, [name]: false }))
      setInvoiceFiles((current) => ({ ...current, [name]: null }))
      setInvoiceUploadStatus(name, { status: 'idle', previewUrl: '', fileName: '', error: '' })
      if (invoiceFileInputRefs.current[name]) invoiceFileInputRefs.current[name].value = ''
    } catch (error) {
      setInvoiceUploadStatus(name, { status: 'error', error: error.message || 'Unable to delete this file.' })
    }
  }
  const openInvoiceFilePicker = (name) => {
    const input = invoiceFileInputRefs.current[name]
    if (!input) return
    input.value = ''
    input.click()
  }
  const resizePaymentNote = (element = paymentNoteRef.current) => {
    if (!element) return
    element.style.height = 'auto'
    element.style.height = `${element.scrollHeight}px`
  }
  const signOutCurrentSession = async () => {
    try {
      await accountRequest('/account/logout/', { method: 'POST' })
    } catch {
      // Clear the local session even if the server is unavailable.
    }
    clearAccountSession()
    navigate('/login')
  }

  const loadSettings = async () => {
    setSettingsState({ loading: true, error: '' })
    try {
      const [userData, accountData, invoiceData, historyData] = await Promise.all([
        accountRequest('/account/me/'),
        accountRequest('/account/settings/'),
        accountRequest('/billing-invoice/invoice-settings/'),
        accountRequest('/account/login-history/'),
      ])
      const profile = {
        ...mapApiValues(profileFields.map(([name]) => name), userData),
        areas_of_expertise: normalizeExpertise(userData?.areas_of_expertise),
        practising_courts: Array.isArray(userData?.practising_courts) ? userData.practising_courts : [],
      }
      profile.province = normalizeProvince(profile.province)
      const account = { ...accountSettingsInitialValues, ...Object.fromEntries(Object.keys(accountSettingsInitialValues).filter((name) => accountData?.[name] !== undefined && accountData?.[name] !== null).map((name) => [name, accountData[name]])) }
      setProfileValues(profile)
      setEmailVerified(Boolean(userData?.is_verified))
      setProfileHeader({ full_name: profile.full_name, designation: profile.designation, email: emptyValue(userData.email), profile_image: getProfileImageValue(userData) })
      setPasswordChangedAt(userData?.password_changed_at || null)
      setWorkspaceAccess(userData?.workspace || {})
      setAccountSettingsValues(account)
      setDatePreferences(accountData)
      setLoginHistory(Array.isArray(historyData) ? historyData : historyData.results || [])
      setLoginHistoryPage(1)
      const savedInvoiceValues = mapApiValues(Object.keys(invoiceInitialValues), invoiceData)
      const bankAccounts = Array.isArray(invoiceData.bank_accounts) && invoiceData.bank_accounts.length > 0
        ? invoiceData.bank_accounts.map((account) => ({
          ...Object.fromEntries(bankFields.map(([name]) => [name, emptyValue(account?.[name])])),
          id: account?.id,
          is_default: Boolean(account?.is_default),
        }))
        : [createBankAccount()]
      const invoice = {
        ...invoiceInitialValues,
        ...savedInvoiceValues,
        currency: String(savedInvoiceValues.currency || '').trim() || 'PKR',
        default_tax: savedInvoiceValues.default_tax ?? '0.00',
        payment_due_days: savedInvoiceValues.payment_due_days ?? '7',
        payment_note: String(savedInvoiceValues.payment_note || '').trim() || defaultPaymentNote,
        bank_accounts: bankAccounts,
      }
      setInvoiceValues(invoice)
      setSavedSnapshot({ profile, account, invoice })
      setSettingsState({ loading: false, error: '' })
    } catch (error) {
      setSettingsState({ loading: false, error: error.message || 'Unable to load account settings.' })
    }
  }

  useEffect(() => {
    if (!isLoggedIn()) {
      return
    }
    loadSettings()
    fetchWorkspaceAIUsage()
      .then(setAIUsage)
      .catch(() => setAIUsage(null))
  }, [])

  // Warn before the tab is closed or reloaded, and before any in-app link
  // (sidebar, top bar, header back link) leaves the page with unsaved edits.
  useEffect(() => {
    if (!isDirty) return undefined
    const onBeforeUnload = (event) => {
      event.preventDefault()
      event.returnValue = ''
    }
    const onLinkClick = (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = event.target.closest?.('a[href]')
      if (!link || link.target === '_blank' || link.hasAttribute('download')) return
      const url = new URL(link.href, window.location.href)
      if (url.origin !== window.location.origin) return
      const target = `${url.pathname}${url.search}${url.hash}`
      if (target === `${window.location.pathname}${window.location.search}${window.location.hash}`) return
      event.preventDefault()
      event.stopPropagation()
      setLeaveTarget(target)
      setFlow('leave')
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    document.addEventListener('click', onLinkClick, true)
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload)
      document.removeEventListener('click', onLinkClick, true)
    }
  }, [isDirty])

  useEffect(() => {
    if (!isLoggedIn()) return

    let active = true
    const loadResourceUsage = async () => {
      const [briefcaseResult, clientsResult, membersResult] = await Promise.allSettled([
        fetchBriefcaseSummary(),
        fetchClients({ page_size: 1 }),
        isLawFirmWorkspace ? fetchLawFirmTeamMembers() : Promise.resolve(null),
      ])
      if (!active) return

      setResourceUsage({
        briefcase: briefcaseResult.status === 'fulfilled' ? briefcaseResult.value : null,
        // clientCount: clientsResult.status === 'fulfilled' ? clientsResult.value?.count ?? null : null,
        userCount: membersResult.status === 'fulfilled' && Array.isArray(membersResult.value) ? membersResult.value.filter((member) => member?.is_active !== false).length : null,
      })
    }

    loadResourceUsage()
    return () => { active = false }
  }, [isLawFirmWorkspace])

  return (
    <section className="settings-page add-case-page add-case-page--clean add-case-entry-page" aria-label="Settings workspace" ref={pageRef}>
      <PageHeader
        backLabel={location.state?.returnLabel || 'Back to Dashboard'}
        backTo={returnTarget}
        eyebrow="Settings"
        title="Settings"
        description="Manage your profile, invoices, and account security."
        action={isSavableTab ? <button className="primary-button local-action-flow" disabled={settingsState.loading || !isDirty} onClick={handleSave} title={!settingsState.loading && !isDirty ? 'No changes to save' : undefined} type="button"><Save size={17} />Save Changes</button> : null}
      />

      {settingsState.error && <div className="settings-error" role="alert">{settingsState.error}</div>}
      {settingsState.loading && <div className="settings-loading" role="status">Loading settings...</div>}

      <section className="settings-navigation-card" aria-label="Account settings navigation">
        <div className="settings-profile-strip">
          <div className="settings-avatar">{resolveFileUrl(profileUpload.previewUrl || profileHeader.profile_image) ? <img alt="" src={resolveFileUrl(profileUpload.previewUrl || profileHeader.profile_image)} /> : <UserRound size={28} />}</div>
          <div><strong>{profileHeader.full_name || 'Your account'}</strong><span>{profileHeader.designation || roleName}</span></div>
        </div>
        <div className="settings-tabs" role="tablist" aria-label="Settings sections">
          <button {...tabButtonProps('profile')}><UserRound size={18} />Profile</button>
          <button {...tabButtonProps('invoice')}><Receipt size={18} />Invoices</button>
          <button {...tabButtonProps('security')}><ShieldCheck size={18} />Security</button>
          <button {...tabButtonProps('notifications')}><Bell size={18} />Notifications</button>
          <button {...tabButtonProps('preferences')}><SlidersHorizontal size={18} />Preferences</button>
          <button {...tabButtonProps('privacy')}><LockKeyhole size={18} />Privacy & account</button>
          {/* <button {...tabButtonProps('access')}>Workspace Access</button> */}
          <button {...tabButtonProps('usage')}><CreditCard size={18} />Plan & usage</button>
        </div>
      </section>

      {activeSettingsTab === 'profile' && (
        <form aria-label="Profile settings form" className="settings-grid profile-settings-redesign" onSubmit={handleSave}>
          <ContentCard title="Profile settings" description="Manage the personal and professional details on your lawyer account." className="profile-settings-photo-card">
            <div className="profile-picture-control">
              <div className="profile-picture-preview">
                {resolveFileUrl(profileUpload.previewUrl || profileHeader.profile_image)
                  ? <img alt="Profile preview" src={resolveFileUrl(profileUpload.previewUrl || profileHeader.profile_image)} />
                  : <UserRound aria-hidden="true" size={40} />}
              </div>
              <div>
                <strong>Profile photo</strong>
                <span>JPG, PNG or WebP · Up to 2 MB</span>
                {profileUpload.error && <small className="billing-field-error" role="alert">{profileUpload.error}</small>}
                <input
                  accept="image/jpeg,image/png,image/webp"
                  aria-label="Choose profile picture"
                  onChange={(event) => chooseProfileImage(event.target.files?.[0] ?? null)}
                  ref={profileFileInputRef}
                  type="file"
                />
                <button className="secondary-button" onClick={() => profileFileInputRef.current?.click()} type="button"><Camera size={16} />{profileHeader.profile_image || profileUpload.file ? 'Change photo' : 'Upload photo'}</button>
              </div>
            </div>
          </ContentCard>
          <ContentCard title="Professional details" description="Your professional information shown on your Legal World account.">
            <div className="settings-form-grid">
              {profileFields.filter(([name]) => professionalFieldNames.includes(name)).map(renderProfileField)}
            </div>
            <fieldset className="practising-courts-field">
              <legend>Practising courts</legend>
              <div className="practising-courts-options">
                {PRACTISING_COURTS.map((court) => (
                  <label key={court}><input checked={(profileValues.practising_courts || []).includes(court)} onChange={() => toggleCourt(court)} type="checkbox" />{court}</label>
                ))}
              </div>
              {renderFieldError('practising_courts')}
            </fieldset>
            <div className="expertise-field">
              <span>Areas of expertise</span>
              <div className="expertise-chips" aria-label="Selected areas of expertise">
                {normalizeExpertise(profileValues.areas_of_expertise).map((item) => <span key={item}>{item}<button aria-label={`Remove ${item}`} onClick={() => removeExpertise(item)} type="button"><X size={15} /></button></span>)}
              </div>
              <div className="expertise-select">
                <button aria-expanded={expertiseOpen} className="expertise-select-trigger" onClick={() => setExpertiseOpen((current) => !current)} type="button">Choose practice areas <span>{expertiseOpen ? '⌃' : '⌄'}</span></button>
                {expertiseOpen && <div className="expertise-select-menu">
                  <label className="expertise-search"><span>Search or enter a practice area</span><input autoFocus onChange={(event) => setExpertiseInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addExpertise(); setExpertiseOpen(false) } }} placeholder="e.g. Family Law" value={expertiseInput} /></label>
                  <div className="expertise-options">{expertiseSuggestions.filter((item) => item.toLowerCase().includes(expertiseInput.trim().toLowerCase())).map((item) => { const selected = normalizeExpertise(profileValues.areas_of_expertise).some((value) => value.toLowerCase() === item.toLowerCase()); return <label key={item}><input checked={selected} onChange={() => selected ? removeExpertise(item) : addExpertise(item)} type="checkbox" />{item}</label> })}</div>
                  {expertiseInput.trim() && !expertiseSuggestions.some((item) => item.toLowerCase() === expertiseInput.trim().toLowerCase()) && <button className="expertise-custom-add" onClick={() => { addExpertise(); setExpertiseOpen(false) }} type="button"><Plus size={16} />Add “{expertiseInput.trim()}”</button>}
                </div>}
              </div>
              <small>Choose multiple practice areas or add your own.</small>
            </div>
          </ContentCard>
          <EmailChangeCard email={profileHeader.email} onChanged={(email) => { setProfileHeader((current) => ({ ...current, email })); setEmailVerified(true) }} verified={emailVerified} />
          <ContentCard title="Contact details" description="Keep your professional contact details up to date.">
            <div className="settings-form-grid">
              {profileFields.filter(([name]) => !professionalFieldNames.includes(name)).map(renderProfileField)}
            </div>
          </ContentCard>
        </form>
      )}

      {activeSettingsTab === 'invoice' && (
        <form aria-label="Invoice settings form" className="settings-grid invoice-settings-grid" onSubmit={handleSave}>
          <div className="invoice-settings-assets">
            <ContentCard title="Invoice Branding" description="Logo and signature used on invoices.">
              <div className="invoice-upload-grid">
                {[
                  ['chamber_logo', `${practiceWord} Logo`, 'JPG or PNG. Max size 2MB.'],
                  ['e_signature', 'E-Signature', 'PNG recommended. Transparent background.'],
                ].map(([name, label, hint]) => {
                  const upload = invoiceUploadState[name]
                  const savedUrl = resolveInvoiceFileUrl(invoiceValues[name])
                  const previewUrl = upload.previewUrl || secureInvoicePreviews[name]
                  const hasFile = Boolean(upload.previewUrl || savedUrl)
                  const previewIsBroken = Boolean(brokenInvoicePreviews[name])
                  const isWorking = upload.status === 'uploading' || upload.status === 'deleting'

                  return (
                    <div className={`settings-upload settings-upload-card ${hasFile ? 'has-file' : ''}`} key={name}>
                      <input
                        accept="image/png,image/jpeg"
                        aria-label={`Choose ${label}`}
                        name={name}
                        onChange={(event) => uploadInvoiceFile(name, event.target.files?.[0] ?? null)}
                        ref={(element) => { invoiceFileInputRefs.current[name] = element }}
                        type="file"
                      />
                      {hasFile && !previewIsBroken ? (
                        <a aria-label={`Open ${label} preview in a new tab`} className="settings-upload-preview-link" href={previewUrl} rel="noreferrer" target="_blank">
                          <img alt="" className="settings-upload-preview" onError={() => setBrokenInvoicePreviews((current) => ({ ...current, [name]: true }))} src={previewUrl} />
                        </a>
                      ) : (
                        <span className="settings-upload-placeholder"><Upload size={24} /></span>
                      )}
                      <div className="settings-upload-copy">
                        <strong>{label}</strong>
                        <span>{hint}</span>
                        {upload.status === 'uploading' && <small className="settings-upload-status is-pending"><Loader2 size={14} />Uploading…</small>}
                        {upload.status === 'deleting' && <small className="settings-upload-status is-pending"><Loader2 size={14} />Deleting…</small>}
                        {upload.status === 'uploaded' && <small className="settings-upload-status is-success"><CheckCircle2 size={14} />Uploaded successfully</small>}
                        {savedUrl && upload.status === 'idle' && <small className="settings-upload-status is-success"><CheckCircle2 size={14} />Uploaded</small>}
                        {upload.status === 'error' && <small className="settings-upload-status is-error" role="alert">{upload.error}</small>}
                      </div>
                      <div className="settings-upload-actions">
                        <button className="local-action-flow" disabled={isWorking} onClick={() => openInvoiceFilePicker(name)} type="button">{hasFile ? 'Change' : 'Upload'}</button>
                        {hasFile && <button className="is-danger local-action-flow" disabled={isWorking} onClick={() => deleteInvoiceFile(name, label.toLowerCase())} type="button"><Trash2 size={14} />Delete</button>}
                      </div>
                    </div>
                  )
                })}
              </div>
              <label className="settings-toggle"><input checked={Boolean(invoiceValues.auto_apply_signature)} name="auto_apply_signature" onChange={(event) => setInvoiceValues((current) => ({ ...current, auto_apply_signature: event.target.checked }))} type="checkbox" />Auto-apply signature to invoice</label>
            </ContentCard>
          </div>

          <div className="invoice-bank-settings">
            <ContentCard action={<button className="secondary-button bank-account-add" onClick={() => setInvoiceValues((current) => ({ ...current, bank_accounts: [...(current.bank_accounts || []), createBankAccount()] }))} type="button"><Plus size={16} /> Add account</button>} title="Bank Information" description="Add at least one complete payment account before saving invoice settings.">
              {bankAccountError && <p className="bank-account-validation" role="alert"><AlertTriangle size={15} />{bankAccountError}</p>}
              <div className="bank-account-list">
                {(invoiceValues.bank_accounts || [createBankAccount()]).map((account, accountIndex) => (
                  <section className={`bank-account-card ${accountIndex === 0 ? 'is-primary' : ''}`} key={`bank-account-${accountIndex}`}>
                    <header><div><span className="bank-account-number">{String(accountIndex + 1).padStart(2, '0')}</span><div><strong>{accountIndex === 0 ? 'Primary payment account' : `Payment account ${accountIndex + 1}`}</strong><small>{accountIndex === 0 ? 'Shown first wherever bank details are displayed.' : 'Available for payment instructions on invoices.'}</small></div></div>{(invoiceValues.bank_accounts || []).length > 1 && <button aria-label={`Remove bank account ${accountIndex + 1}`} className="icon-button invoice-service-delete" onClick={() => setInvoiceValues((current) => ({ ...current, bank_accounts: current.bank_accounts.filter((_, index) => index !== accountIndex) }))} type="button"><Trash2 size={16} /></button>}</header>
                    <div className="bank-account-fields">
                      {bankFields.map(([name, label]) => (
                        <label key={name}>
                          <span>{label}</span>
                          <input aria-describedby={fieldErrors[`${name}-${accountIndex}`] ? `settings-error-${name}-${accountIndex}` : undefined} aria-invalid={Boolean(bankAccountError || fieldErrors[`${name}-${accountIndex}`])} name={`${name}-${accountIndex}`} onChange={(event) => { setBankAccountError(''); clearFieldError(`${name}-${accountIndex}`); setInvoiceValues((current) => ({ ...current, bank_accounts: current.bank_accounts.map((currentAccount, index) => index === accountIndex ? { ...currentAccount, [name]: event.target.value } : currentAccount) })) }} placeholder={name === 'iban_number' ? 'PK36SCBL0000001123456702' : undefined} value={account[name] ?? ''} />
                          {renderFieldError(`${name}-${accountIndex}`)}
                        </label>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            </ContentCard>
          </div>

          <ContentCard title={`${practiceWord} Information`} description={isLawFirmWorkspace ? 'Firm details shown on the invoice header.' : 'Your practice (chamber) details shown on the invoice header.'}>
            <div className="settings-form-grid">
              <label><span>{practiceWord} Name</span><input name="chamber_name" onChange={(event) => setInvoiceValues((current) => ({ ...current, chamber_name: event.target.value }))} value={invoiceValues.chamber_name ?? ""} /></label>
              <label><span>{practiceWord} Email</span><input {...fieldErrorProps('chamber_email')} name="chamber_email" onChange={(event) => { clearFieldError('chamber_email'); setInvoiceValues((current) => ({ ...current, chamber_email: event.target.value })) }} type="email" value={invoiceValues.chamber_email ?? ""} />{renderFieldError('chamber_email')}</label>
              <label><span>{practiceWord} Phone</span><input {...fieldErrorProps('chamber_phone')} name="chamber_phone" onChange={(event) => { clearFieldError('chamber_phone'); setInvoiceValues((current) => ({ ...current, chamber_phone: event.target.value })) }} placeholder="051-1234567" type="tel" value={invoiceValues.chamber_phone ?? ""} />{renderFieldError('chamber_phone')}</label>
              <label className="settings-wide"><span>{practiceWord} Address</span><textarea name="chamber_address" onChange={(event) => setInvoiceValues((current) => ({ ...current, chamber_address: event.target.value }))} value={invoiceValues.chamber_address ?? ""} /></label>
            </div>
          </ContentCard>

          <ContentCard title="Payment Note" description="Default values for new invoices.">
            <div className="settings-form-grid compact">
              {/* <label><span>Currency</span><input name="currency" onChange={(event) => setInvoiceValues((current) => ({ ...current, currency: event.target.value }))} value={invoiceValues.currency ?? ""} /></label>
              <label><span>Tax (%)</span><input min="0" name="default_tax" onChange={(event) => setInvoiceValues((current) => ({ ...current, default_tax: event.target.value }))} step="0.01" type="number" value={invoiceValues.default_tax ?? '0.00'} /></label>
              <label><span>Payment Due Days</span><input min="1" name="payment_due_days" onChange={(event) => setInvoiceValues((current) => ({ ...current, payment_due_days: event.target.value }))} type="number" value={invoiceValues.payment_due_days ?? '7'} /></label> */}
              {/* {isLawFirmWorkspace && <label><span>Invoice Access</span><input name="invoice_access" onChange={(event) => setInvoiceValues((current) => ({ ...current, invoice_access: event.target.value }))} value={invoiceValues.invoice_access ?? ""} /></label>} */}
              <textarea name="payment_note" onChange={(event) => { setInvoiceValues((current) => ({ ...current, payment_note: event.target.value })); resizePaymentNote(event.currentTarget) }} ref={(element) => { paymentNoteRef.current = element; resizePaymentNote(element) }} value={invoiceValues.payment_note ?? ''} />
            </div>
          </ContentCard>

        </form>
      )}

      {activeSettingsTab === 'notifications' && <NotificationSettings />}

      {activeSettingsTab === 'privacy' && <PrivacySettings />}

      {activeSettingsTab === 'preferences' && (
        <form aria-label="Preferences form" className="settings-grid preferences-settings-grid" onSubmit={handleSave}>
          <ContentCard title="Date, time and language" description="How dates and times are shown across Legal World.">
            <div className="settings-form-grid">
              <label>
                <span>Time zone</span>
                <select name="timezone" onChange={updateAccountSettingValue('timezone')} value={accountSettingsValues.timezone}>
                  {TIME_ZONE_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label>
                <span>Date format</span>
                <select name="date_format" onChange={updateAccountSettingValue('date_format')} value={accountSettingsValues.date_format}>
                  {DATE_FORMAT_OPTIONS.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
              <label>
                <span>Time format</span>
                <select disabled value="12-hour"><option value="12-hour">12-hour (5:35 PM)</option></select>
                <small>Only 12-hour time is available.</small>
              </label>
              <label>
                <span>Language</span>
                <select disabled value="en"><option value="en">English</option></select>
                <small>Legal World is available in English only.</small>
              </label>
            </div>
            <p className="preferences-example"><Calendar size={16} />Example: {formatDateTime(preferenceExampleDate, '', { preferences: accountSettingsValues, withZone: true })}</p>
          </ContentCard>

          {preferenceGroups.map(({ title, description, icon: Icon, fields }) => (
            <ContentCard description={description} key={title} title={<span className="preferences-card-title"><Icon size={18} />{title}</span>}>
              <div className="settings-form-grid">
                {fields.map(([name, label, options]) => (
                  <label key={name}>
                    <span>{label}</span>
                    <select name={name} onChange={updateAccountSettingValue(name)} value={accountSettingsValues[name] ?? ''}>
                      {options.map((value) => <option key={value} value={value}>{value}</option>)}
                    </select>
                  </label>
                ))}
              </div>
            </ContentCard>
          ))}

          <ContentCard title={<span className="preferences-card-title"><Receipt size={18} />Invoice defaults</span>} description="Used when you create a new invoice. You can change them on each invoice.">
            <div className="settings-form-grid">
              <label>
                <span>Currency</span>
                <select name="currency" onChange={(event) => setInvoiceValues((current) => ({ ...current, currency: event.target.value }))} value={invoiceValues.currency || 'PKR'}>
                  {invoiceCurrencyOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label><span>Default tax (%)</span><input min="0" max="100" name="default_tax" onChange={(event) => setInvoiceValues((current) => ({ ...current, default_tax: event.target.value }))} step="0.01" type="number" value={invoiceValues.default_tax ?? '0.00'} /></label>
              <label><span>Payment due (days)</span><input min="1" name="payment_due_days" onChange={(event) => setInvoiceValues((current) => ({ ...current, payment_due_days: event.target.value }))} type="number" value={invoiceValues.payment_due_days ?? '7'} /></label>
            </div>
          </ContentCard>
        </form>
      )}

      {activeSettingsTab === 'security' && (
        <form aria-label="Security settings form" className="security-settings-page" onSubmit={handleSave}>
          <section className="security-profile-banner">
            <span className="security-profile-avatar"><UserRound size={31} /></span>
            <div className="security-account-name"><strong>{profileHeader.full_name || 'Your account'}</strong><em>{profileHeader.designation || roleName}</em><small>{profileHeader.email || 'Legal World account'}</small></div>
            <div className="security-profile-stat"><History size={20} /><span><small>Last sign-in</small><strong>{settingsState.loading ? <i className="loading-skeleton loading-skeleton-inline" aria-label="Loading last sign-in" /> : loginHistory[0] ? formatDateTime(loginHistory[0].created_at, loginHistory[0].created_at_display, { withZone: true }) : 'No recent sign-in'}</strong><b>This browser</b></span></div>
            <div className="security-profile-stat"><KeyRound size={20} /><span><small>Password last updated</small><strong>{passwordChangedAt ? formatDateTime(passwordChangedAt, '', { withZone: true }) : 'Not changed yet'}</strong><small>Keep your password secure</small></span></div>
          </section>
          <section className="security-redesign-grid">
          <div className="security-left-column">
          <ContentCard title="Password Management" description="Use a unique password to keep your account protected.">
            <div className="settings-form-grid">
              <label><span>Current Password</span><div className="settings-password"><input autoComplete="current-password" {...fieldErrorProps('current_password')} name="current_password" onChange={updatePasswordValue('current_password')} type={visiblePasswords.current_password ? 'text' : 'password'} value={passwordValues.current_password} /><button aria-label={visiblePasswords.current_password ? 'Hide current password' : 'Show current password'} className="settings-password-toggle" onClick={() => togglePasswordVisibility('current_password')} type="button">{visiblePasswords.current_password ? <EyeOff size={16} /> : <Eye size={16} />}</button></div>{renderFieldError('current_password')}</label>
              <label><span>New Password</span><div className="settings-password"><input autoComplete="new-password" {...fieldErrorProps('new_password')} name="new_password" onChange={updatePasswordValue('new_password')} placeholder="At least 8 characters" type={visiblePasswords.new_password ? 'text' : 'password'} value={passwordValues.new_password} /><button aria-label={visiblePasswords.new_password ? 'Hide new password' : 'Show new password'} className="settings-password-toggle" onClick={() => togglePasswordVisibility('new_password')} type="button">{visiblePasswords.new_password ? <EyeOff size={16} /> : <Eye size={16} />}</button></div>{renderFieldError('new_password')}</label>
              <label><span>Confirm New Password</span><div className="settings-password"><input autoComplete="new-password" {...fieldErrorProps('confirm_password')} name="confirm_password" onChange={updatePasswordValue('confirm_password')} placeholder="Re-enter your new password" type={visiblePasswords.confirm_password ? 'text' : 'password'} value={passwordValues.confirm_password} /><button aria-label={visiblePasswords.confirm_password ? 'Hide confirm password' : 'Show confirm password'} className="settings-password-toggle" onClick={() => togglePasswordVisibility('confirm_password')} type="button">{visiblePasswords.confirm_password ? <EyeOff size={16} /> : <Eye size={16} />}</button></div>{fieldErrors.confirm_password ? renderFieldError('confirm_password') : passwordValues.confirm_password && passwordValues.confirm_password !== passwordValues.new_password ? <small className="billing-field-error settings-field-error" id="settings-error-confirm-live" role="status">{PASSWORD_MISMATCH}</small> : passwordValues.confirm_password ? <small className="settings-field-ok" role="status">Passwords match.</small> : null}</label>
            </div>
            <div aria-live="polite" className="security-password-rules"><strong>Password must contain:</strong>{passwordRuleStatus(passwordValues.new_password).map((rule) => <span className={rule.met ? 'is-met' : 'is-unmet'} key={rule.key}><span aria-hidden="true">{rule.met ? '✓' : '✗'}</span> {rule.label}<span className="visually-hidden">{rule.met ? ' (met)' : ' (not met)'}</span></span>)}</div>
          </ContentCard>

          <ContentCard title="Two-Factor Authentication" description="Require a verification code in addition to your password.">
            <label className="security-toggle-row">
              <span className="security-setting-icon"><KeyRound size={19} /></span>
              <span><strong>Two-factor authentication</strong><small>Add an extra layer of security at sign-in.</small></span>
              <span className="security-switch">
                <input aria-label="Enable two-factor authentication" checked={Boolean(accountSettingsValues.mfa_enabled)} name="mfa_enabled" onChange={updateAccountSettingValue('mfa_enabled')} type="checkbox" />
                <span aria-hidden="true" className="security-switch-track" />
              </span>
            </label>
          </ContentCard>

          </div>

          <ContentCard title="Login History" description="Recent successful sign-ins for this account.">
            <div className="security-history-list">
              {loginHistory.length ? visibleLoginHistory.map((entry) => (
                <div className="security-activity-row" key={entry.id}>
                  <span className="security-setting-icon"><History size={19} /></span>
                  <div><strong>{entry.method || 'Email'} sign-in</strong><small>{entry.location || entry.ip_address || 'Location unavailable'} · {formatDateTime(entry.created_at, entry.created_at_display, { withZone: true })}</small></div>
                  <span className="security-status">{entry.status || 'Successful'}</span>
                </div>
              )) : <div className="security-history-empty">No sign-in activity has been recorded yet.</div>}
            </div>
            {loginHistory.length > loginHistoryPageSize && (
              <nav aria-label="Login history pages" className="security-history-pagination">
                <small>Showing {(loginHistoryPage - 1) * loginHistoryPageSize + 1}–{Math.min(loginHistoryPage * loginHistoryPageSize, loginHistory.length)} of {loginHistory.length}</small>
                <span>
                  <button disabled={loginHistoryPage === 1} onClick={() => setLoginHistoryPage((page) => page - 1)} type="button">Previous</button>
                  <span>Page {loginHistoryPage} of {loginHistoryPageCount}</span>
                  <button disabled={loginHistoryPage === loginHistoryPageCount} onClick={() => setLoginHistoryPage((page) => page + 1)} type="button">Next</button>
                </span>
              </nav>
            )}
          </ContentCard>
          </section>
        </form>
      )}

      {activeSettingsTab === 'access' && (
        <section className="settings-grid access-settings-grid" aria-label="Workspace access settings">
          <ContentCard title="Workspace Type" description="Controls which modules and data are available.">
            <div className="workspace-access-summary">
              <div><span>Account Type</span><strong>{emptyValue(workspaceAccess.account_type)}</strong></div>
              <div><span>Tenant ID</span><strong>{emptyValue(workspaceAccess.tenant_id)}</strong></div>
              <div><span>Workspace</span><strong>{emptyValue(workspaceAccess.workspace_name)}</strong></div>
              <div><span>Role</span><strong>{roleName}</strong></div>
            </div>
          </ContentCard>

          <ContentCard title="Data Isolation" description="Every record must belong to one tenant.">
            <div className="settings-defaults">
              <div><ShieldCheck size={18} /><span>Cases</span><strong>tenant_id required</strong></div>
              <div><ShieldCheck size={18} /><span>Clients</span><strong>tenant_id required</strong></div>
              <div><ShieldCheck size={18} /><span>Documents</span><strong>tenant_id required</strong></div>
              <div><ShieldCheck size={18} /><span>AI Chats</span><strong>tenant_id required</strong></div>
            </div>
          </ContentCard>

          <ContentCard title="Firm-Only Features" description="Hidden for Individual Lawyer accounts.">
            <div className="workspace-route-list">
              {[...firmOnlyRoutes].map((route) => (
                <div key={route}>
                  <span>/{route}</span>
                  <strong>{workspaceAccess.account_type ? (String(workspaceAccess.account_type).startsWith('law_firm') || workspaceAccess.account_type === 'enterprise' ? 'Available' : 'Hidden') : '—'}</strong>
                </div>
              ))}
            </div>
          </ContentCard>

          <ContentCard title="Security Rule" description="Frontend visibility is not enough.">
            <div className="settings-defaults">
              <div><LockKeyhole size={18} /><span>Backend</span><strong>must filter tenant_id</strong></div>
              <div><BadgeCheck size={18} /><span>Permissions</span><strong>must check user role</strong></div>
              <div><Files size={18} /><span>Files</span><strong>tenant storage path</strong></div>
            </div>
          </ContentCard>
        </section>
      )}

      {activeSettingsTab === 'usage' && (
        <section className="settings-grid usage-settings-grid" aria-label="Plan and usage settings">
          <ContentCard title="Current Plan" description="Subscription limits for this workspace.">
            <div className="workspace-access-summary">
              <div><span>Current Plan</span><strong>{formatSubscriptionIdentifier(backendSubscription.plan_type)}</strong></div>
              <div><span>User Type</span><strong>{formatSubscriptionIdentifier(backendSubscription.workspace_type || workspaceAccess.workspace_type || backendSubscription.account_type)}</strong></div>
              <div><span>Billing Type</span><strong>{formatBillingCycle(backendSubscription.billing_cycle)}</strong></div>
              <div><span>Subscription Status</span><strong>{formatSubscriptionStatus(backendSubscription.subscription_status)}</strong></div>
              {isTrialSubscription ? (
                <>
                  <div><span>Trial Days Remaining</span><strong>{Number.isFinite(trialDaysRemaining) ? `${trialDaysRemaining} ${trialDaysRemaining === 1 ? 'Day' : 'Days'} Remaining` : '—'}</strong></div>
                  <div><span>Trial Ends On</span><strong>{backendSubscription.trial_end ? formatDate(backendSubscription.trial_end, '—') : '—'}</strong></div>
                </>
              ) : (
                <div><span>Next Billing Date</span><strong>{backendSubscription.renewal_date ? formatDate(backendSubscription.renewal_date, '—') : '—'}</strong></div>
              )}
              <div><span>Package Price</span><strong>{formatPackagePrice(backendSubscription.selected_price, backendSubscription.billing_cycle)}</strong></div>
            </div>
            <Link className="primary-button settings-card-action" to="/settings/upgrade"><BadgeCheck size={16} />Upgrade Plan</Link>
          </ContentCard>

          <ContentCard title="Usage Limits" description={isLawFirmWorkspace ? 'Storage, users, AI tokens, and cases.' : 'Storage, AI tokens, and cases.'}>
            <div className="usage-limit-grid">
              {usageLimitRows.map(([key, label, limit]) => {
                const Icon = usageIconMap[key] ?? Database
                const summary = aiUsage?.summary
                const isAIUsage = key === 'aiTokens'
                const briefcase = resourceUsage.briefcase
                const usedValue = key === 'users'
                  ? resourceUsage.userCount
                  : key === 'cases'
                    // Total, archived included: the same number as Case Management's "Total Cases" card.
                    ? briefcase?.cases_count
                    : key === 'clients'
                      ? resourceUsage.clientCount
                      : null
                const storageUsed = key === 'storage'
                  ? (typeof briefcase?.storage_used === 'number' ? briefcase.storage_used / GIGABYTE_IN_BYTES : storageLabelToGigabytes(briefcase?.storage_used_label))
                  : null
                const storageLimit = key === 'storage'
                  ? (typeof briefcase?.storage_limit_bytes === 'number' ? briefcase.storage_limit_bytes / GIGABYTE_IN_BYTES : storageLabelToGigabytes(limit) ?? toFiniteNumber(limit))
                  : null
                const numericUsed = key === 'storage' ? storageUsed : usedValue
                const numericLimit = key === 'storage' ? storageLimit : toFiniteNumber(limit)
                const explicitStoragePercent = key === 'storage'
                  ? toFiniteNumber(briefcase?.storage_usage_percent ?? briefcase?.storage_percent ?? briefcase?.usage_percent)
                  : null
                const percentage = isAIUsage && typeof summary?.usage_percent === 'number'
                  ? `${Math.min(Math.round(summary.usage_percent), 100)}% used`
                  : explicitStoragePercent !== null
                    ? formatPercentUsed(explicitStoragePercent)
                    : percentLabel(numericUsed, numericLimit)
                const usedLabel = isAIUsage && typeof summary?.used_tokens === 'number'
                  ? formatTokens(summary.used_tokens)
                  : key === 'storage'
                    ? briefcase?.storage_used_label ?? '—'
                    : typeof usedValue === 'number'
                      ? usedValue.toLocaleString('en-PK')
                      : '—'
                const limitLabel = isAIUsage ? (summary?.allocated_tokens_label || limit || '—') : limit
                const remainingValue = isAIUsage && summary?.remaining_tokens_label
                  ? `${summary.remaining_tokens_label} remaining`
                  : key === 'storage'
                    ? briefcase?.storage_remaining_label || (typeof storageUsed === 'number' && typeof storageLimit === 'number' ? `${Math.max(storageLimit - storageUsed, 0).toLocaleString('en-PK', { maximumFractionDigits: 2 })} GB remaining` : '—')
                    : key === 'cases' && typeof briefcase?.cases_count === 'number'
                      ? `${(briefcase.active_cases ?? 0).toLocaleString('en-PK')} active · ${(briefcase.archived_cases ?? 0).toLocaleString('en-PK')} archived · all cases, including archived`
                    : typeof numericUsed === 'number' && typeof numericLimit === 'number'
                      ? `${Math.max(numericLimit - numericUsed, 0).toLocaleString('en-PK')} remaining`
                      : limit === 'Unlimited' ? 'No usage restriction' : '—'
                const remainingLabel = [remainingValue, percentage].filter(Boolean).join(' · ')

                return (
                <article key={key}>
                  <Icon size={20} />
                  <div>
                    <strong>{label}</strong>
                    <span>{usedLabel}</span>
                  </div>
                  <small>{limitLabel}</small>
                  <b>{remainingLabel}</b>
                </article>
                )
              })}
            </div>
          </ContentCard>

          {/* <ContentCard title="Included Features" description="Features available in this package.">
            <div className="settings-defaults">
              {[].map((feature) => (
                <div key={feature}><BadgeCheck size={18} /><span>{feature}</span><strong>Included</strong></div>
              ))}
            </div>
          </ContentCard>

          <ContentCard title="Limit Enforcement" description="What happens when a limit is reached.">
            <div className="settings-defaults" />
          </ContentCard>

          <ContentCard title="Upgrade Path" description="Keep usage simple for non-technical users.">
            <div className="settings-defaults" />
          </ContentCard> */}
          <div className="settings-billing-wide"><BillingSettings /></div>
        </section>
      )}

      <footer className="client-sticky-footer">
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, returnTarget)} to={returnTarget}><ArrowLeft size={15} />Back</Link>
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, returnTarget)} to={returnTarget}>Cancel</Link>
        {isSavableTab && <span className="settings-dirty-hint" role="status">{isDirty ? 'You have unsaved changes.' : 'No unsaved changes.'}</span>}
        {isSavableTab && <button className="primary-button local-action-flow" disabled={!isDirty} onClick={handleSave} title={isDirty ? undefined : 'No changes to save'} type="button"><Save size={16} />Save Changes</button>}
      </footer>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation"><section className="action-modal" aria-label="Settings action status" aria-modal="true" role="dialog">
          {(flow === 'confirm' || flow === 'confirm-all') && <><div className="action-modal-heading"><span className="action-modal-icon"><CircleHelp size={21} /></span><div><strong>Save Changes?</strong><p>Please confirm the settings information before saving changes.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="primary-button local-action-flow" onClick={() => processAction(flow === 'confirm-all' ? 'all' : 'active')} type="button">Save Changes</button></div></>}
          {flow === 'saving' && <div className="action-modal-heading"><span className="action-modal-icon is-loading"><Loader2 size={21} /></span><div><strong>Saving Changes...</strong><p>Please wait while Legal World saves the settings.</p></div><div className="action-loading-bar"><span /></div></div>}
          {flow === 'success' && <><div className="action-modal-heading"><span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span><div><strong>Settings Saved Successfully</strong><p>Your Legal World settings have been updated.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><Link className="primary-button local-action-flow" to={returnTarget}>{returnLabel}</Link></div></>}
          {flow === 'error' && <><div className="action-modal-heading"><span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span><div><strong>Settings Not Saved</strong><p>{flowError}</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="primary-button local-action-flow" onClick={() => processAction()} type="button">Try Again</button></div></>}
          {flow === 'leave' && <><div className="action-modal-heading"><span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span><div><strong>Discard unsaved changes?</strong><p>You changed settings on this tab that are not saved yet. Discard them, or save them first.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => { setLeaveTarget(null); setFlow('idle') }} type="button">Keep Editing</button><button className="secondary-button local-action-flow" onClick={discardAndLeave} type="button">Discard Changes</button><button className="primary-button local-action-flow" onClick={saveAndLeave} type="button">Save & Continue</button></div></>}
        </section></div>
      )}
    </section>
  )
}

export default SettingsPage
