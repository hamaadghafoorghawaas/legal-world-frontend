import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, ArrowLeft, BadgeCheck, BellRing, Bot, BriefcaseBusiness, CalendarDays, CheckCircle2, CircleHelp, Database, Eye, EyeOff, Files, Loader2, LockKeyhole, Save, ShieldCheck, Upload, UserRound, Users } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import ContentCard from '../components/ContentCard'
import PageHeader from '../components/PageHeader'
import { baseUrl, baseUrlNoApi, isLoggedIn } from '../@utils/constants'
import { firmOnlyRoutes } from '../data/workspaceAccess'

const profileFields = [
  ['full_name', 'Full Name', ''],
  ['designation', 'Designation', ''],
  ['area_of_expertise', 'Area of Expertise', ''],
  ['cnic', 'CNIC', ''],
  ['province', 'Province', ''],
  ['city', 'City', ''],
  ['phone', 'Phone', ''],
]

const bankFields = [
  ['bank_name', 'Bank Name', ''],
  ['account_holder_name', 'Account Holder Name', ''],
  ['iban_number', 'IBAN Number', ''],
  ['account_number', 'Account Number', ''],
]

const moduleDefaults = [
  [BriefcaseBusiness, 'Cases', 'case_default_status', 'Default Status'],
  [CalendarDays, 'Hearings', 'hearing_reminder_days', 'Reminder'],
  [BellRing, 'Tasks', 'task_default_priority', 'Default Priority'],
  [Files, 'Documents', 'document_indexing', 'AI Indexing'],
  [Bot, 'Ask Lex AI', 'ai_default_mode', 'Default Mode'],
  [ShieldCheck, 'Audit', 'audit_sensitive_actions', 'Sensitive Logs'],
]

const securityDefaults = [
  ['default_jurisdiction', 'Default Jurisdiction'],
  ['date_format', 'Date Format'],
  ['timezone', 'Timezone'],
  ['notification_channel', 'Notifications'],
]

const profileInitialValues = Object.fromEntries(profileFields.map(([name]) => [name, '']))
const accountSettingsInitialValues = {
  ...Object.fromEntries([...moduleDefaults.map(([, , name]) => [name, '']), ...securityDefaults.map(([name]) => [name, ''])]),
  mfa_enabled: false,
}
const invoiceInitialValues = Object.fromEntries([...bankFields.map(([name]) => [name, '']), ['chamber_name', ''], ['chamber_email', ''], ['chamber_phone', ''], ['chamber_address', ''], ['invoice_prefix', ''], ['currency', ''], ['default_tax', ''], ['payment_due_days', ''], ['invoice_access', ''], ['payment_note', ''], ['chamber_logo', ''], ['e_signature', ''], ['auto_apply_signature', false]])

function emptyValue(value) {
  return value === null || value === undefined ? '' : value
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
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const requestedTab = searchParams.get('tab')
  const [activeTab, setActiveTab] = useState('profile')
  const activeSettingsTab = requestedTab === 'usage' ? 'usage' : activeTab
  const [flow, setFlow] = useState('idle')
  const [flowError, setFlowError] = useState('')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [profileValues, setProfileValues] = useState(profileInitialValues)
  const [profileHeader, setProfileHeader] = useState({ full_name: '', designation: '' })
  const [workspaceAccess, setWorkspaceAccess] = useState({})
  const [accountSettingsValues, setAccountSettingsValues] = useState(accountSettingsInitialValues)
  const [invoiceValues, setInvoiceValues] = useState(invoiceInitialValues)
  const [settingsState, setSettingsState] = useState({ loading: true, error: '' })
  const [invoiceFiles, setInvoiceFiles] = useState({ chamber_logo: null, e_signature: null })
  const [passwordValues, setPasswordValues] = useState({ current_password: '', new_password: '', confirm_password: '' })
  const [visiblePasswords, setVisiblePasswords] = useState({ current_password: false, new_password: false, confirm_password: false })
  const backendSubscription = workspaceAccess.subscription || workspaceAccess.workspace?.subscription || {}
  const usageLimitRows = [
    ['users', 'Users', backendSubscription.user_limit],
    ['storage', 'Storage', backendSubscription.storage_limit],
    ['aiTokens', 'AI Tokens', backendSubscription.ai_token_limit],
  ].filter(([, , limit]) => limit !== undefined && limit !== null && limit !== '')
  const usageIconMap = {
    aiTokens: Bot,
    cases: BriefcaseBusiness,
    storage: Database,
    users: Users,
  }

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
  const requestLeave = (event, target) => {
    if (!hasUnsavedChanges()) return
    event.preventDefault()
    setLeaveTarget(target)
    setFlow('leave')
  }
  const handleSave = (event, scope = 'active') => {
    event?.preventDefault()
    setFlowError('')
    setFlow(scope === 'all' ? 'confirm-all' : 'confirm')
  }
  const processAction = async (scope = 'active') => {
    setFlow('saving')
    setFlowError('')

    try {
      if (scope === 'all') {
        const userData = await accountRequest('/account/me/', { method: 'PATCH', body: JSON.stringify(profileValues) })
        window.localStorage.setItem('user_data', JSON.stringify({ ...JSON.parse(window.localStorage.getItem('user_data') || '{}'), user: userData }))
        setProfileHeader({ full_name: emptyValue(userData.full_name), designation: emptyValue(userData.designation) })
        if (passwordValues.new_password.trim()) {
          await accountRequest('/account/password/change/', { method: 'POST', body: JSON.stringify(passwordValues) })
          setPasswordValues({ current_password: '', new_password: '', confirm_password: '' })
        }
        await accountRequest('/account/settings/', { method: 'PATCH', body: JSON.stringify(accountSettingsValues) })
        const allInvoiceData = new FormData()
        Object.entries(invoiceValues).forEach(([name, value]) => { if (!['chamber_logo', 'e_signature'].includes(name)) allInvoiceData.append(name, value ?? '') })
        Object.entries(invoiceFiles).forEach(([name, file]) => { if (file) allInvoiceData.append(name, file) })
        const savedInvoiceSettings = await accountRequest('/billing-invoice/invoice-settings/', { method: 'PATCH', body: allInvoiceData, isMultipart: true })
        setInvoiceValues((current) => ({ ...current, ...savedInvoiceSettings }))
        setInvoiceFiles({ chamber_logo: null, e_signature: null })
      } else if (activeSettingsTab === 'profile') {
        const userData = await accountRequest('/account/me/', {
          method: 'PATCH',
          body: JSON.stringify(profileValues),
        })
        window.localStorage.setItem('user_data', JSON.stringify({
          ...JSON.parse(window.localStorage.getItem('user_data') || '{}'),
          user: userData,
        }))
        setProfileHeader({ full_name: emptyValue(userData.full_name), designation: emptyValue(userData.designation) })

        if (passwordValues.new_password.trim()) {
          await accountRequest('/account/password/change/', {
            method: 'POST',
            body: JSON.stringify(passwordValues),
          })
          setPasswordValues({ current_password: '', new_password: '', confirm_password: '' })
        }
      } else if (scope === 'all' || activeSettingsTab === 'invoice') {
        const formData = new FormData()
        Object.entries(invoiceValues).forEach(([name, value]) => { if (!['chamber_logo', 'e_signature'].includes(name)) formData.append(name, value ?? '') })
        Object.entries(invoiceFiles).forEach(([name, file]) => { if (file) formData.append(name, file) })
        const savedInvoiceSettings = await accountRequest('/billing-invoice/invoice-settings/', { method: 'PATCH', body: formData, isMultipart: true })
        setInvoiceValues((current) => ({ ...current, ...savedInvoiceSettings }))
        setInvoiceFiles({ chamber_logo: null, e_signature: null })
      } else if (scope === 'all' || activeSettingsTab === 'system') {
        await accountRequest('/account/settings/', {
          method: 'PATCH',
          body: JSON.stringify(accountSettingsValues),
        })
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

  const loadSettings = async () => {
    setSettingsState({ loading: true, error: '' })
    try {
      const [userData, accountData, invoiceData] = await Promise.all([
        accountRequest('/account/me/'),
        accountRequest('/account/settings/'),
        accountRequest('/billing-invoice/invoice-settings/'),
      ])
      const profile = mapApiValues(profileFields.map(([name]) => name), userData)
      setProfileValues(profile)
      setProfileHeader({ full_name: profile.full_name, designation: profile.designation })
      setWorkspaceAccess(userData?.workspace || {})
      setAccountSettingsValues(mapApiValues(Object.keys(accountSettingsInitialValues), accountData))
      setInvoiceValues({ ...invoiceInitialValues, ...mapApiValues(Object.keys(invoiceInitialValues), invoiceData) })
      setSettingsState({ loading: false, error: '' })
    } catch (error) {
      setSettingsState({ loading: false, error: error.message || 'Unable to load account settings.' })
    }
  }

  useEffect(() => {
    if (!isLoggedIn()) {
      setSettingsState({ loading: false, error: 'Please sign in to view settings.' })
      return
    }
    loadSettings()
  }, [])

  return (
    <section className="settings-page add-case-page add-case-page--clean add-case-entry-page" aria-label="Settings workspace" ref={pageRef}>
      <PageHeader
        backLabel="Back to Dashboard"
        backTo="/dashboard"
        eyebrow="Settings"
        title="Settings"
        description="Manage profile, invoices, and shared defaults used across Legal World."
        action={<button className="primary-button local-action-flow" onClick={(event) => handleSave(event, 'all')} type="button"><Save size={17} />Save Changes</button>}
      />

      <div className="settings-profile-strip">
        <div className="settings-avatar"><UserRound size={28} /></div>
        <div>
          <strong>{profileHeader.full_name}</strong>
          <span>{profileHeader.designation}</span>
        </div>
      </div>

      {settingsState.error && <div className="settings-error" role="alert">{settingsState.error}</div>}
      {settingsState.loading && <div className="settings-loading" role="status">Loading settings...</div>}

      <div className="settings-tabs" role="tablist" aria-label="Settings sections">
        <button {...tabButtonProps('profile')}>Profile Settings</button>
        <button {...tabButtonProps('invoice')}>Invoice Settings</button>
        {/* <button {...tabButtonProps('system')}>System Defaults</button>
        <button {...tabButtonProps('access')}>Workspace Access</button> */}
        <button {...tabButtonProps('usage')}>Plan & Usage</button>
      </div>

      {activeSettingsTab === 'profile' && (
        <form aria-label="Profile settings form" className="settings-grid" onSubmit={handleSave}>
          <ContentCard title="Profile Information" description="Your personal lawyer profile.">
            <div className="settings-form-grid">
              {profileFields.map(([name, label]) => (
                <label key={name}>
                  <span>{label}</span>
                  <input name={name} onChange={updateProfileValue(name)} value={profileValues[name] ?? ''} />
                </label>
              ))}
            </div>
          </ContentCard>

          <ContentCard title="Password" description="Keep account access secure.">
            <div className="settings-form-grid">
              <label><span>Current Password</span><div className="settings-password"><input name="current_password" onChange={updatePasswordValue('current_password')} type={visiblePasswords.current_password ? 'text' : 'password'} value={passwordValues.current_password} /><button aria-label={visiblePasswords.current_password ? 'Hide current password' : 'Show current password'} className="settings-password-toggle" onClick={() => togglePasswordVisibility('current_password')} type="button">{visiblePasswords.current_password ? <EyeOff size={16} /> : <Eye size={16} />}</button></div></label>
              <label><span>New Password</span><div className="settings-password"><input name="new_password" onChange={updatePasswordValue('new_password')} type={visiblePasswords.new_password ? 'text' : 'password'} placeholder="New password" value={passwordValues.new_password} /><button aria-label={visiblePasswords.new_password ? 'Hide new password' : 'Show new password'} className="settings-password-toggle" onClick={() => togglePasswordVisibility('new_password')} type="button">{visiblePasswords.new_password ? <EyeOff size={16} /> : <Eye size={16} />}</button></div></label>
              <label><span>Confirm Password</span><div className="settings-password"><input name="confirm_password" onChange={updatePasswordValue('confirm_password')} type={visiblePasswords.confirm_password ? 'text' : 'password'} placeholder="Confirm password" value={passwordValues.confirm_password} /><button aria-label={visiblePasswords.confirm_password ? 'Hide confirm password' : 'Show confirm password'} className="settings-password-toggle" onClick={() => togglePasswordVisibility('confirm_password')} type="button">{visiblePasswords.confirm_password ? <EyeOff size={16} /> : <Eye size={16} />}</button></div></label>
            </div>
          </ContentCard>

          {/* <div className="settings-footer">
            <button className="primary-button" type="submit"><Save size={16} />Submit</button>
          </div> */}
        </form>
      )}

      {activeSettingsTab === 'invoice' && (
        <form aria-label="Invoice settings form" className="settings-grid invoice-settings-grid" onSubmit={handleSave}>
          <div className="invoice-settings-assets">
            <ContentCard title="Invoice Branding" description="Logo and signature used on invoices.">
              <div className="invoice-upload-grid">
                <label className="settings-upload">
                  <Upload size={24} />
                  <strong>Upload law firm logo</strong>
                  <span>JPG, PNG. Max size 2MB.</span>
                  <input name="chamber_logo" onChange={(event) => { const file = event.target.files?.[0] ?? null; setInvoiceFiles((current) => ({ ...current, chamber_logo: file })) }} type="file" />
                  {(invoiceFiles.chamber_logo || invoiceValues.chamber_logo) && (
                    <div className="settings-uploaded-file-details">
                      <span className="settings-upload-file">{invoiceFiles.chamber_logo?.name || 'Uploaded logo'}</span>
                      {invoiceValues.chamber_logo && (
                        <a className="settings-upload-view" href={resolveInvoiceFileUrl(invoiceValues.chamber_logo)} target="_blank" rel="noreferrer">View uploaded logo</a>
                      )}
                    </div>
                  )}
                </label>
              <label className="settings-upload signature-upload">
                <Upload size={24} />
                <strong>Upload e-signature</strong>
                <span>PNG recommended. Transparent background.</span>
                <input name="e_signature" onChange={(event) => { const file = event.target.files?.[0] ?? null; setInvoiceFiles((current) => ({ ...current, e_signature: file })) }} type="file" />
                {(invoiceFiles.e_signature || invoiceValues.e_signature) && (
                  <div className="settings-uploaded-file-details">
                    <span className="settings-upload-file">{invoiceFiles.e_signature?.name || 'Uploaded signature'}</span>
                    {invoiceValues.e_signature && (
                      <a className="settings-upload-view" href={resolveInvoiceFileUrl(invoiceValues.e_signature)} target="_blank" rel="noreferrer">View uploaded signature</a>
                    )}
                  </div>
                )}
              </label>
              </div>
              <label className="settings-toggle"><input checked={Boolean(invoiceValues.auto_apply_signature)} name="auto_apply_signature" onChange={(event) => setInvoiceValues((current) => ({ ...current, auto_apply_signature: event.target.checked }))} type="checkbox" />Auto-apply signature to invoice</label>
            </ContentCard>
          </div>

          <div className="settings-side-stack">
            <ContentCard title="Bank Information" description="Payment account shown on invoices.">
              <div className="settings-form-grid compact">
                {bankFields.map(([name, label, value]) => (
                  <label key={name}>
                    <span>{label}</span>
                    <input name={name} onChange={(event) => setInvoiceValues((current) => ({ ...current, [name]: event.target.value }))} value={invoiceValues[name] ?? ""} />
                  </label>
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

          <ContentCard title="Invoice Defaults" description="Default values for new invoices.">
            <div className="settings-form-grid compact">
              <label><span>Invoice Prefix</span><input name="invoice_prefix" onChange={(event) => setInvoiceValues((current) => ({ ...current, invoice_prefix: event.target.value }))} value={invoiceValues.invoice_prefix ?? ""} /></label>
              <label><span>Currency</span><input name="currency" onChange={(event) => setInvoiceValues((current) => ({ ...current, currency: event.target.value }))} value={invoiceValues.currency ?? ""} /></label>
              <label><span>Default Tax</span><input name="default_tax" onChange={(event) => setInvoiceValues((current) => ({ ...current, default_tax: event.target.value }))} value={invoiceValues.default_tax ?? ""} /></label>
              <label><span>Payment Due Days</span><input name="payment_due_days" onChange={(event) => setInvoiceValues((current) => ({ ...current, payment_due_days: event.target.value }))} value={invoiceValues.payment_due_days ?? ""} /></label>
              <label><span>Invoice Access</span><input name="invoice_access" onChange={(event) => setInvoiceValues((current) => ({ ...current, invoice_access: event.target.value }))} value={invoiceValues.invoice_access ?? ""} /></label>
              <label><span>Payment Note</span><input name="payment_note" onChange={(event) => setInvoiceValues((current) => ({ ...current, payment_note: event.target.value }))} value={invoiceValues.payment_note ?? ""} /></label>
            </div>
          </ContentCard>

          <div className="settings-footer">
            <button className="primary-button" type="submit"><Save size={16} />Submit</button>
          </div>
        </form>
      )}

      {activeSettingsTab === 'system' && (
        <form aria-label="System defaults form" className="settings-grid system-settings-grid" onSubmit={handleSave}>
          <ContentCard title="Module Defaults" description="Small defaults used when new work is created.">
            <div className="module-default-grid">
              {moduleDefaults.map(([Icon, module, name, label]) => (
                <label key={name} className="module-default-card">
                  <Icon size={18} />
                  <span>{module}</span>
                  <strong>{label}</strong>
                  <input name={name} onChange={updateAccountSettingValue(name)} value={accountSettingsValues[name] ?? ''} />
                </label>
              ))}
            </div>
          </ContentCard>

          <ContentCard title="Firm Defaults" description="Shared firm settings.">
            <div className="settings-form-grid compact">
              {securityDefaults.map(([name, label]) => (
                <label key={name}>
                  <span>{label}</span>
                  <input name={name} onChange={updateAccountSettingValue(name)} value={accountSettingsValues[name] ?? ''} />
                </label>
              ))}
            </div>
          </ContentCard>

          <ContentCard title="Security" description="Simple access control defaults.">
            <div className="settings-defaults">
              <label className="settings-toggle">
                <input
                  checked={Boolean(accountSettingsValues.mfa_enabled)}
                  name="mfa_enabled"
                  onChange={updateAccountSettingValue('mfa_enabled')}
                  type="checkbox"
                />
                <span><LockKeyhole size={18} />Two-Step Login</span>
              </label>
            </div>
            <Link className="secondary-button settings-card-action" to="/audit-trail"><ShieldCheck size={16} />Open Audit Trail</Link>
          </ContentCard>


          <div className="settings-footer">
            <button className="primary-button" type="submit"><Save size={16} />Submit</button>
          </div>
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
              <div><span>Current Plan</span><strong>{emptyValue(backendSubscription.plan_type)}</strong></div>
              <div><span>User Type</span><strong>{emptyValue(backendSubscription.account_type)}</strong></div>
              <div><span>Billing Type</span><strong>{emptyValue(backendSubscription.billing_cycle)}</strong></div>
              <div><span>Subscription Status</span><strong>{emptyValue(backendSubscription.subscription_status)}</strong></div>
              <div><span>Renewal Date</span><strong>{emptyValue(backendSubscription.renewal_date)}</strong></div>
              <div><span>Package Price</span><strong>{emptyValue(backendSubscription.selected_price)}</strong></div>
            </div>
            <Link className="primary-button settings-card-action" to="/settings/upgrade"><BadgeCheck size={16} />Upgrade Plan</Link>
          </ContentCard>

          <ContentCard title="Usage Limits" description="Storage, seats, AI tokens, and cases.">
            <div className="usage-limit-grid">
              {usageLimitRows.map(([key, label, limit]) => {
                const Icon = usageIconMap[key] ?? Database

                return (
                <article key={key}>
                  <Icon size={20} />
                  <div>
                    <strong>{label}</strong>
                    <span>—</span>
                  </div>
                  <small>{limit}</small>
                  <b>—</b>
                </article>
                )
              })}
            </div>
          </ContentCard>

          <ContentCard title="Included Features" description="Features available in this package.">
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
          </ContentCard>
        </section>
      )}

      <footer className="client-sticky-footer">
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/dashboard')} to="/dashboard"><ArrowLeft size={15} />Back</Link>
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/dashboard')} to="/dashboard">Cancel</Link>
        <button className="primary-button local-action-flow" onClick={(event) => handleSave(event, 'all')} type="button"><Save size={16} />Save Changes</button>
      </footer>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation"><section className="action-modal" aria-label="Settings action status" aria-modal="true" role="dialog">
          {(flow === 'confirm' || flow === 'confirm-all') && <><div className="action-modal-heading"><span className="action-modal-icon"><CircleHelp size={21} /></span><div><strong>Save Changes?</strong><p>Please confirm the settings information before saving changes.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="primary-button local-action-flow" onClick={() => processAction(flow === 'confirm-all' ? 'all' : 'active')} type="button">Save Changes</button></div></>}
          {flow === 'saving' && <div className="action-modal-heading"><span className="action-modal-icon is-loading"><Loader2 size={21} /></span><div><strong>Saving Changes...</strong><p>Please wait while Legal World saves the settings.</p></div><div className="action-loading-bar"><span /></div></div>}
          {flow === 'success' && <><div className="action-modal-heading"><span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span><div><strong>Settings Saved Successfully</strong><p>Your Legal World settings have been updated.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><Link className="primary-button local-action-flow" to="/dashboard">Go to Dashboard</Link></div></>}
          {flow === 'error' && <><div className="action-modal-heading"><span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span><div><strong>Settings Not Saved</strong><p>{flowError}</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="primary-button local-action-flow" onClick={processAction} type="button">Try Again</button></div></>}
          {flow === 'leave' && <><div className="action-modal-heading"><span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span><div><strong>Unsaved Settings</strong><p>You have unsaved settings changes.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="secondary-button local-action-flow" onClick={() => navigate(leaveTarget ?? '/dashboard')} type="button">Leave Without Saving</button><button className="primary-button local-action-flow" onClick={saveAndLeave} type="button">Save & Leave</button></div></>}
        </section></div>
      )}
    </section>
  )
}

export default SettingsPage
