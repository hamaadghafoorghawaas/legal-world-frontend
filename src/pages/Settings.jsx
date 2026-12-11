import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, ArrowLeft, BadgeCheck, Bell, Bot, BriefcaseBusiness, Camera, CheckCircle2, CircleHelp, CreditCard, Database, Eye, EyeOff, Files, History, KeyRound, Laptop, Loader2, LockKeyhole, Plus, Receipt, Save, ShieldCheck, Trash2, Upload, UserRound, Users, X } from 'lucide-react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import ContentCard from '../components/ContentCard'
import NotificationSettings from '../components/NotificationSettings'
import PageHeader from '../components/PageHeader'
import { baseUrl, baseUrlNoApi, isLoggedIn, resolveFileUrl } from '../@utils/constants'
import { formatTokens, firmOnlyRoutes } from '../data/workspaceAccess'
import { fetchWorkspaceAIUsage } from '../services/aiUsageService'
import { clearAccountSession } from '../data/workspaceAccess'
import { fetchBriefcaseSummary } from '../services/briefcaseService'
import { fetchClients } from '../services/clientService'
import { fetchLawFirmTeamMembers } from '../services/lawFirmService'

const profileFields = [
  ['full_name', 'Full Name', ''],
  ['designation', 'Professional Title', ''],
  ['cnic', 'CNIC', ''],
  ['province', 'Province', ''],
  ['city', 'City', ''],
  ['phone', 'Phone', ''],
]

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

const profileInitialValues = { ...Object.fromEntries(profileFields.map(([name]) => [name, ''])), areas_of_expertise: [] }
const accountSettingsInitialValues = {
  mfa_enabled: false,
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

function toGigabytes(value) {
  const number = toFiniteNumber(value)
  if (number === null) return null
  return number > 1024 ? number / GIGABYTE_IN_BYTES : number
}

function storageLabelToGigabytes(value) {
  const match = String(value || '').trim().match(/^([\d.]+)\s*(B|KB|MB|GB|TB)$/i)
  if (!match) return null
  const amount = Number(match[1])
  if (!Number.isFinite(amount)) return null
  const units = { b: 1 / GIGABYTE_IN_BYTES, kb: 1 / (1024 ** 2), mb: 1 / 1024, gb: 1, tb: 1024 }
  return amount * units[match[2].toLowerCase()]
}

function percentLabel(used, limit) {
  if (typeof used !== 'number' || typeof limit !== 'number' || limit <= 0) return ''
  return `${Math.min(Math.round((used / limit) * 100), 100)}% used`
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
  const activeSettingsTab = ['invoice', 'security', 'usage', 'notifications'].includes(requestedTab) ? requestedTab : activeTab
  const [flow, setFlow] = useState('idle')
  const [flowError, setFlowError] = useState('')
  const [bankAccountError, setBankAccountError] = useState('')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [profileValues, setProfileValues] = useState(profileInitialValues)
  const [expertiseInput, setExpertiseInput] = useState('')
  const [expertiseOpen, setExpertiseOpen] = useState(false)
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
  const [invoiceUploadState, setInvoiceUploadState] = useState({
    chamber_logo: { status: 'idle', previewUrl: '', fileName: '', error: '' },
    e_signature: { status: 'idle', previewUrl: '', fileName: '', error: '' },
  })
  const [brokenInvoicePreviews, setBrokenInvoicePreviews] = useState({})
  const invoiceFileInputRefs = useRef({})
  const profileFileInputRef = useRef(null)
  const paymentNoteRef = useRef(null)
  const [passwordValues, setPasswordValues] = useState({ current_password: '', new_password: '', confirm_password: '' })
  const [visiblePasswords, setVisiblePasswords] = useState({ current_password: false, new_password: false, confirm_password: false })
  const backendSubscription = workspaceAccess.subscription || workspaceAccess.workspace?.subscription || {}
  const isTrialSubscription = String(backendSubscription.subscription_status || '').toLowerCase() === 'trial_active'
  const trialDaysRemaining = Number(backendSubscription.trial_days_remaining)
  const isLawFirmWorkspace = String(workspaceAccess.account_type || '').startsWith('law_firm') || workspaceAccess.account_type === 'enterprise'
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

  const tabButtonProps = (tab) => ({
    'aria-selected': activeSettingsTab === tab,
    className: activeSettingsTab === tab ? 'is-active' : '',
    onClick: () => {
      setActiveTab(tab)
      if (requestedTab) {
        navigate('/settings', { replace: true })
      }
    },
    role: 'tab',
    type: 'button',
  })
  const hasUnsavedChanges = () => {
    const root = pageRef.current
    if (!root) return false
    return Array.from(root.querySelectorAll('input, textarea, select')).some((field) => {
      if (field.type === 'file') return field.files.length > 0
      if (field.type === 'checkbox' || field.type === 'radio') return field.checked !== field.defaultChecked
      return field.value !== field.defaultValue
    })
  }
  const requestLeave = () => {}
  const hasCompleteBankAccount = () => (invoiceValues.bank_accounts || []).some((account) => (
    String(account.bank_name || '').trim()
    && String(account.account_holder_name || '').trim()
    && (String(account.iban_number || '').trim() || String(account.account_number || '').trim())
  ))
  const handleSave = (event, scope = 'active') => {
    event?.preventDefault()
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
        await accountRequest('/account/settings/', { method: 'PATCH', body: JSON.stringify(accountSettingsValues) })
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
    setFlow('saving')
    const saved = await processAction()
    if (saved) {
      navigate(leaveTarget ?? '/dashboard')
    }
  }
  const updateProfileValue = (name) => (event) => {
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
    }
    // Use JSON for ordinary profile updates so arrays are preserved exactly.
    // Multipart is only needed when a new profile image is included.
    if (!profileUpload.file) {
      return accountRequest('/account/me/', { method: 'PATCH', body: JSON.stringify(payload) })
    }

    const formData = new FormData()
    Object.entries(payload).forEach(([name, value]) => {
      if (name === 'areas_of_expertise') {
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
      }
      setProfileValues(profile)
      setProfileHeader({ full_name: profile.full_name, designation: profile.designation, email: emptyValue(userData.email), profile_image: getProfileImageValue(userData) })
      setWorkspaceAccess(userData?.workspace || {})
      setAccountSettingsValues(mapApiValues(Object.keys(accountSettingsInitialValues), accountData))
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
      setInvoiceValues({
        ...invoiceInitialValues,
        ...savedInvoiceValues,
        currency: String(savedInvoiceValues.currency || '').trim() || 'PKR',
        default_tax: savedInvoiceValues.default_tax ?? '0.00',
        payment_due_days: savedInvoiceValues.payment_due_days ?? '7',
        payment_note: String(savedInvoiceValues.payment_note || '').trim() || defaultPaymentNote,
        bank_accounts: bankAccounts,
      })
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
        action={<button className="primary-button local-action-flow" onClick={handleSave} type="button"><Save size={17} />Save Changes</button>}
      />

      {settingsState.error && <div className="settings-error" role="alert">{settingsState.error}</div>}
      {settingsState.loading && <div className="settings-loading" role="status">Loading settings...</div>}

      <section className="settings-navigation-card" aria-label="Account settings navigation">
        <div className="settings-profile-strip">
          <div className="settings-avatar">{resolveFileUrl(profileUpload.previewUrl || profileHeader.profile_image) ? <img alt="" src={resolveFileUrl(profileUpload.previewUrl || profileHeader.profile_image)} /> : <UserRound size={28} />}</div>
          <div><strong>{profileHeader.full_name || 'Your account'}</strong><span>{profileHeader.designation || workspaceAccess.role_key || 'Lawyer'}</span></div>
        </div>
        <div className="settings-tabs" role="tablist" aria-label="Settings sections">
          <button {...tabButtonProps('profile')}><UserRound size={18} />Profile</button>
          <button {...tabButtonProps('invoice')}><Receipt size={18} />Invoices</button>
          <button {...tabButtonProps('security')}><ShieldCheck size={18} />Security</button>
          <button {...tabButtonProps('notifications')}><Bell size={18} />Notifications</button>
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
              {profileFields.filter(([name]) => ['full_name', 'designation'].includes(name)).map(([name, label]) => (
                <label key={name}>
                  <span>{label}</span>
                  <input name={name} onChange={updateProfileValue(name)} value={profileValues[name] ?? ''} />
                </label>
              ))}
            </div>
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
          <ContentCard title="Contact details" description="Keep your professional contact details up to date.">
            <div className="settings-form-grid">
              {profileFields.filter(([name]) => !['full_name', 'designation'].includes(name)).map(([name, label]) => (
                <label key={name}>
                  <span>{label}</span>
                  <input name={name} onChange={updateProfileValue(name)} value={profileValues[name] ?? ''} />
                </label>
              ))}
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
                  ['chamber_logo', 'Law Firm Logo', 'JPG or PNG. Max size 2MB.'],
                  ['e_signature', 'E-Signature', 'PNG recommended. Transparent background.'],
                ].map(([name, label, hint]) => {
                  const upload = invoiceUploadState[name]
                  const savedUrl = resolveInvoiceFileUrl(invoiceValues[name])
                  const previewUrl = upload.previewUrl || savedUrl
                  const hasFile = Boolean(previewUrl)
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
                          <input aria-invalid={Boolean(bankAccountError)} name={`${name}-${accountIndex}`} onChange={(event) => { setBankAccountError(''); setInvoiceValues((current) => ({ ...current, bank_accounts: current.bank_accounts.map((currentAccount, index) => index === accountIndex ? { ...currentAccount, [name]: event.target.value } : currentAccount) })) }} value={account[name] ?? ''} />
                        </label>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            </ContentCard>
          </div>

          <ContentCard title="Law Firm Information" description="Firm details shown on invoice header.">
            <div className="settings-form-grid">
              <label><span>Law Firm Name</span><input name="chamber_name" onChange={(event) => setInvoiceValues((current) => ({ ...current, chamber_name: event.target.value }))} value={invoiceValues.chamber_name ?? ""} /></label>
              <label><span>Law Firm Email</span><input name="chamber_email" onChange={(event) => setInvoiceValues((current) => ({ ...current, chamber_email: event.target.value }))} value={invoiceValues.chamber_email ?? ""} /></label>
              <label><span>Law Firm Phone</span><input name="chamber_phone" onChange={(event) => setInvoiceValues((current) => ({ ...current, chamber_phone: event.target.value }))} value={invoiceValues.chamber_phone ?? ""} /></label>
              <label className="settings-wide"><span>Law Firm Address</span><textarea name="chamber_address" onChange={(event) => setInvoiceValues((current) => ({ ...current, chamber_address: event.target.value }))} value={invoiceValues.chamber_address ?? ""} /></label>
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

      {activeSettingsTab === 'security' && (
        <form aria-label="Security settings form" className="security-settings-page" onSubmit={handleSave}>
          <section className="security-profile-banner">
            <span className="security-profile-avatar"><UserRound size={31} /></span>
            <div className="security-account-name"><strong>{profileHeader.full_name || 'Your account'}</strong><em>{profileHeader.designation || workspaceAccess.role_key || 'Lawyer'}</em><small>{profileHeader.email || 'Legal World account'}</small></div>
            <div className="security-profile-stat"><History size={20} /><span><small>Last sign-in</small><strong>{loginHistory[0]?.created_at_display || 'No recent sign-in'}</strong><b>This browser</b></span></div>
            <div className="security-profile-stat"><KeyRound size={20} /><span><small>Password last updated</small><strong>{workspaceAccess.password_changed_at || 'Not available'}</strong><small>Keep your password secure</small></span></div>
          </section>
          <section className="security-redesign-grid">
          <div className="security-left-column">
          <ContentCard title="Password Management" description="Use a unique password to keep your account protected.">
            <div className="settings-form-grid">
              <label><span>Current Password</span><div className="settings-password"><input autoComplete="current-password" name="current_password" onChange={updatePasswordValue('current_password')} type={visiblePasswords.current_password ? 'text' : 'password'} value={passwordValues.current_password} /><button aria-label={visiblePasswords.current_password ? 'Hide current password' : 'Show current password'} className="settings-password-toggle" onClick={() => togglePasswordVisibility('current_password')} type="button">{visiblePasswords.current_password ? <EyeOff size={16} /> : <Eye size={16} />}</button></div></label>
              <label><span>New Password</span><div className="settings-password"><input autoComplete="new-password" name="new_password" onChange={updatePasswordValue('new_password')} placeholder="At least 8 characters" type={visiblePasswords.new_password ? 'text' : 'password'} value={passwordValues.new_password} /><button aria-label={visiblePasswords.new_password ? 'Hide new password' : 'Show new password'} className="settings-password-toggle" onClick={() => togglePasswordVisibility('new_password')} type="button">{visiblePasswords.new_password ? <EyeOff size={16} /> : <Eye size={16} />}</button></div></label>
              <label><span>Confirm New Password</span><div className="settings-password"><input autoComplete="new-password" name="confirm_password" onChange={updatePasswordValue('confirm_password')} placeholder="Re-enter your new password" type={visiblePasswords.confirm_password ? 'text' : 'password'} value={passwordValues.confirm_password} /><button aria-label={visiblePasswords.confirm_password ? 'Hide confirm password' : 'Show confirm password'} className="settings-password-toggle" onClick={() => togglePasswordVisibility('confirm_password')} type="button">{visiblePasswords.confirm_password ? <EyeOff size={16} /> : <Eye size={16} />}</button></div></label>
            </div>
            <div className="security-password-rules"><strong>Password must contain:</strong><span>✓ At least 8 characters</span><span>✓ One uppercase letter</span><span>✓ One lowercase letter</span><span>✓ One number or special character</span></div>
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
                  <div><strong>{entry.method || 'Email'} sign-in</strong><small>{entry.location || entry.ip_address || 'Location unavailable'} · {entry.created_at_display || new Date(entry.created_at).toLocaleString()}</small></div>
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
              <div><span>Role</span><strong>{emptyValue(workspaceAccess.role_key)}</strong></div>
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
                  <div><span>Trial Ends On</span><strong>{emptyValue(backendSubscription.trial_end) || '—'}</strong></div>
                </>
              ) : (
                <div><span>Next Billing Date</span><strong>{emptyValue(backendSubscription.renewal_date) || '—'}</strong></div>
              )}
              <div><span>Package Price</span><strong>{formatPackagePrice(backendSubscription.selected_price, backendSubscription.billing_cycle)}</strong></div>
            </div>
            <Link className="primary-button settings-card-action" to="/settings/upgrade"><BadgeCheck size={16} />Upgrade Plan</Link>
          </ContentCard>

          <ContentCard title="Usage Limits" description="Storage, seats, AI tokens, and cases.">
            <div className="usage-limit-grid">
              {usageLimitRows.map(([key, label, limit]) => {
                const Icon = usageIconMap[key] ?? Database
                const summary = aiUsage?.summary
                const isAIUsage = key === 'aiTokens'
                const briefcase = resourceUsage.briefcase
                const usedValue = key === 'users'
                  ? resourceUsage.userCount
                  : key === 'cases'
                    ? briefcase?.active_cases ?? briefcase?.cases_count
                    : key === 'clients'
                      ? resourceUsage.clientCount
                      : null
                const storageUsed = key === 'storage'
                  ? toGigabytes(briefcase?.storage_used_gb ?? briefcase?.storage_used_bytes ?? briefcase?.storage_used) ?? storageLabelToGigabytes(briefcase?.storage_used_label)
                  : null
                const storageLimit = key === 'storage'
                  ? toGigabytes(briefcase?.storage_limit_gb ?? briefcase?.storage_limit_bytes) ?? storageLabelToGigabytes(briefcase?.storage_limit_label) ?? toFiniteNumber(limit)
                  : null
                const numericUsed = key === 'storage' ? storageUsed : usedValue
                const numericLimit = key === 'storage' ? storageLimit : toFiniteNumber(limit)
                const explicitStoragePercent = key === 'storage'
                  ? toFiniteNumber(briefcase?.storage_usage_percent ?? briefcase?.storage_percent ?? briefcase?.usage_percent)
                  : null
                const percentage = isAIUsage && typeof summary?.usage_percent === 'number'
                  ? `${Math.min(Math.round(summary.usage_percent), 100)}% used`
                  : explicitStoragePercent !== null
                    ? `${Math.min(Math.round(explicitStoragePercent), 100)}% used`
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
                    ? briefcase?.storage_remaining_label ?? (typeof storageUsed === 'number' && typeof storageLimit === 'number' ? `${Math.max(storageLimit - storageUsed, 0).toLocaleString('en-PK', { maximumFractionDigits: 2 })} GB remaining` : '—')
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
        </section>
      )}

      <footer className="client-sticky-footer">
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, returnTarget)} to={returnTarget}><ArrowLeft size={15} />Back</Link>
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, returnTarget)} to={returnTarget}>Cancel</Link>
        <button className="primary-button local-action-flow" onClick={handleSave} type="button"><Save size={16} />Save Changes</button>
      </footer>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation"><section className="action-modal" aria-label="Settings action status" aria-modal="true" role="dialog">
          {(flow === 'confirm' || flow === 'confirm-all') && <><div className="action-modal-heading"><span className="action-modal-icon"><CircleHelp size={21} /></span><div><strong>Save Changes?</strong><p>Please confirm the settings information before saving changes.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="primary-button local-action-flow" onClick={() => processAction(flow === 'confirm-all' ? 'all' : 'active')} type="button">Save Changes</button></div></>}
          {flow === 'saving' && <div className="action-modal-heading"><span className="action-modal-icon is-loading"><Loader2 size={21} /></span><div><strong>Saving Changes...</strong><p>Please wait while Legal World saves the settings.</p></div><div className="action-loading-bar"><span /></div></div>}
          {flow === 'success' && <><div className="action-modal-heading"><span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span><div><strong>Settings Saved Successfully</strong><p>Your Legal World settings have been updated.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><Link className="primary-button local-action-flow" to={returnTarget}>{returnLabel}</Link></div></>}
          {flow === 'error' && <><div className="action-modal-heading"><span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span><div><strong>Settings Not Saved</strong><p>{flowError}</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="primary-button local-action-flow" onClick={processAction} type="button">Try Again</button></div></>}
          {flow === 'leave' && <><div className="action-modal-heading"><span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span><div><strong>Unsaved Settings</strong><p>You have unsaved settings changes.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="secondary-button local-action-flow" onClick={() => navigate(leaveTarget ?? '/dashboard')} type="button">Leave Without Saving</button><button className="primary-button local-action-flow" onClick={saveAndLeave} type="button">Save & Leave</button></div></>}
        </section></div>
      )}
    </section>
  )
}

export default SettingsPage
