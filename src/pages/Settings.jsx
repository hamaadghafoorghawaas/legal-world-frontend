import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, ArrowLeft, BadgeCheck, BellRing, Bot, BriefcaseBusiness, CalendarDays, CheckCircle2, CircleHelp, Database, Eye, Files, Landmark, Loader2, LockKeyhole, Save, ShieldCheck, Upload, UserRound, Users } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import ContentCard from '../components/ContentCard'
import PageHeader from '../components/PageHeader'
import { baseUrl, isLoggedIn } from '../@utils/constants'
import { firmOnlyRoutes, getCurrentWorkspace, getSubscriptionDetails, getUsageLimitRows, isFirmWorkspace } from '../data/workspaceAccess'

const profileFields = [
  ['full_name', 'Full Name', 'Hamaad'],
  ['designation', 'Designation', 'Lawyer'],
  ['area_of_expertise', 'Area of Expertise', 'Constitutional, Civil, Corporate'],
  ['cnic', 'CNIC', '42101-1234567-1'],
  ['province', 'Province', 'ICT'],
  ['city', 'City', 'Islamabad'],
  ['phone', 'Phone', '03000564161'],
]

const bankFields = [
  ['bank_name', 'Bank Name', 'HBL'],
  ['account_holder_name', 'Account Holder Name', 'Hamaad Ghafoor Ghawas'],
  ['iban_number', 'IBAN Number', 'HABBIN 123456897'],
  ['account_number', 'Account Number', 'HAB01893645'],
]

const moduleDefaults = [
  [BriefcaseBusiness, 'Cases', 'case_default_status', 'Default Status', 'Draft'],
  [CalendarDays, 'Hearings', 'hearing_reminder_days', 'Reminder', '1 day before'],
  [BellRing, 'Tasks', 'task_default_priority', 'Default Priority', 'Normal'],
  [Files, 'Documents', 'document_indexing', 'AI Indexing', 'On upload'],
  [Bot, 'Ask Lex AI', 'ai_default_mode', 'Default Mode', 'Research and drafting'],
  [ShieldCheck, 'Audit', 'audit_sensitive_actions', 'Sensitive Logs', 'Enabled'],
]

const securityDefaults = [
  ['default_jurisdiction', 'Default Jurisdiction', 'Pakistan'],
  ['date_format', 'Date Format', 'DD MMM YYYY'],
  ['timezone', 'Timezone', 'Asia/Karachi'],
  ['notification_channel', 'Notifications', 'Email and in-app'],
]

const profileInitialValues = Object.fromEntries(profileFields.map(([name, , value]) => [name, value]))
const accountSettingsInitialValues = {
  ...Object.fromEntries([...moduleDefaults.map(([, , name, , value]) => [name, value]), ...securityDefaults.map(([name, , value]) => [name, value])]),
  mfa_enabled: false,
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
      'Content-Type': 'application/json',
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
  const [accountSettingsValues, setAccountSettingsValues] = useState(accountSettingsInitialValues)
  const [passwordValues, setPasswordValues] = useState({ current_password: '', new_password: '', confirm_password: '' })
  const currentWorkspace = getCurrentWorkspace()
  const subscriptionDetails = getSubscriptionDetails(currentWorkspace)
  const usageLimitRows = getUsageLimitRows(currentWorkspace)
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
  const handleSave = (event) => {
    event?.preventDefault()
    setFlowError('')
    setFlow('confirm')
  }
  const processAction = async () => {
    setFlow('saving')
    setFlowError('')

    try {
      if (activeSettingsTab === 'profile') {
        const userData = await accountRequest('/account/me/', {
          method: 'PATCH',
          body: JSON.stringify(profileValues),
        })
        window.localStorage.setItem('user_data', JSON.stringify({
          ...JSON.parse(window.localStorage.getItem('user_data') || '{}'),
          user: userData,
        }))

        if (passwordValues.current_password || passwordValues.new_password || passwordValues.confirm_password) {
          await accountRequest('/account/password/change/', {
            method: 'POST',
            body: JSON.stringify(passwordValues),
          })
          setPasswordValues({ current_password: '', new_password: '', confirm_password: '' })
        }
      } else if (activeSettingsTab === 'system') {
        await accountRequest('/account/settings/', {
          method: 'PATCH',
          body: JSON.stringify(accountSettingsValues),
        })
      }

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

  useEffect(() => {
    if (!isLoggedIn()) return

    accountRequest('/account/me/')
      .then((data) => {
        setProfileValues((current) => ({
          ...current,
          full_name: data.full_name || data.name || current.full_name,
          designation: data.designation || current.designation,
          area_of_expertise: data.area_of_expertise || current.area_of_expertise,
          cnic: data.cnic || current.cnic,
          province: data.province || current.province,
          city: data.city || current.city,
          phone: data.phone || current.phone,
        }))
      })
      .catch(() => {})

    accountRequest('/account/settings/')
      .then((data) => {
        setAccountSettingsValues((current) => ({ ...current, ...data }))
      })
      .catch(() => {})
  }, [])

  return (
    <section className="settings-page add-case-page add-case-page--clean add-case-entry-page" aria-label="Settings workspace" ref={pageRef}>
      <PageHeader
        backLabel="Back to Dashboard"
        backTo="/dashboard"
        eyebrow="Settings"
        title="Settings"
        description="Manage profile, invoices, and shared defaults used across Legal World."
        action={<button className="primary-button local-action-flow" onClick={handleSave} type="button"><Save size={17} />Save Changes</button>}
      />

      <div className="settings-profile-strip">
        <div className="settings-avatar"><UserRound size={28} /></div>
        <div>
          <strong>Hamaad</strong>
          <span>Lawyer</span>
        </div>
      </div>

      <div className="settings-tabs" role="tablist" aria-label="Settings sections">
        <button {...tabButtonProps('profile')}>Profile Settings</button>
        <button {...tabButtonProps('invoice')}>Invoice Settings</button>
        <button {...tabButtonProps('system')}>System Defaults</button>
        <button {...tabButtonProps('access')}>Workspace Access</button>
        <button {...tabButtonProps('usage')}>Plan & Usage</button>
      </div>

      {activeSettingsTab === 'profile' && (
        <form aria-label="Profile settings form" className="settings-grid" onSubmit={handleSave}>
          <ContentCard title="Profile Information" description="Your personal lawyer profile.">
            <div className="settings-form-grid">
              {profileFields.map(([name, label, value]) => (
                <label key={name}>
                  <span>{label}</span>
                  <input name={name} onChange={updateProfileValue(name)} value={profileValues[name] ?? value} />
                </label>
              ))}
            </div>
          </ContentCard>

          <ContentCard title="Password" description="Keep account access secure.">
            <div className="settings-form-grid">
              <label><span>Current Password</span><div className="settings-password"><input name="current_password" onChange={updatePasswordValue('current_password')} type="password" value={passwordValues.current_password} /><Eye size={16} /></div></label>
              <label><span>New Password</span><div className="settings-password"><input name="new_password" onChange={updatePasswordValue('new_password')} type="password" placeholder="New password" value={passwordValues.new_password} /><Eye size={16} /></div></label>
              <label><span>Confirm Password</span><div className="settings-password"><input name="confirm_password" onChange={updatePasswordValue('confirm_password')} type="password" placeholder="Confirm password" value={passwordValues.confirm_password} /><Eye size={16} /></div></label>
            </div>
          </ContentCard>

          <div className="settings-footer">
            <button className="primary-button" type="submit"><Save size={16} />Submit</button>
          </div>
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
                  <input name="chamber_logo" type="file" />
                </label>
              <label className="settings-upload signature-upload">
                <Upload size={24} />
                <strong>Upload e-signature</strong>
                <span>PNG recommended. Transparent background.</span>
                <input name="e_signature" type="file" />
              </label>
              </div>
              <label className="settings-toggle"><input name="auto_apply_signature" type="checkbox" defaultChecked />Auto-apply signature to invoice</label>
            </ContentCard>
          </div>

          <div className="settings-side-stack">
            <ContentCard title="Bank Information" description="Payment account shown on invoices.">
              <div className="settings-form-grid compact">
                {bankFields.map(([name, label, value]) => (
                  <label key={name}>
                    <span>{label}</span>
                    <input name={name} defaultValue={value} />
                  </label>
                ))}
              </div>
            </ContentCard>
          </div>

          <ContentCard title="Law Firm Information" description="Firm details shown on invoice header.">
            <div className="settings-form-grid">
              <label><span>Law Firm Name</span><input name="chamber_name" defaultValue="Qalam Learning" /></label>
              <label><span>Law Firm Email</span><input name="chamber_email" defaultValue="info@qalamlearning.com" /></label>
              <label><span>Law Firm Phone</span><input name="chamber_phone" defaultValue="03000564161" /></label>
              <label className="settings-wide"><span>Law Firm Address</span><textarea name="chamber_address" defaultValue="IK Tower E-11/3 Markaz, Islamabad" /></label>
            </div>
          </ContentCard>

          <ContentCard title="Invoice Defaults" description="Default values for new invoices.">
            <div className="settings-form-grid compact">
              <label><span>Invoice Prefix</span><input name="invoice_prefix" defaultValue="LW" /></label>
              <label><span>Currency</span><input name="currency" defaultValue="PKR" /></label>
              <label><span>Default Tax</span><input name="default_tax" defaultValue="Optional" /></label>
              <label><span>Payment Due Days</span><input name="payment_due_days" defaultValue="15" /></label>
              <label><span>Invoice Access</span><input name="invoice_access" defaultValue="Owner only" /></label>
              <label><span>Payment Note</span><input name="payment_note" defaultValue="Mention invoice number in payment reference." /></label>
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
              {moduleDefaults.map(([Icon, module, name, label, value]) => (
                <label key={name} className="module-default-card">
                  <Icon size={18} />
                  <span>{module}</span>
                  <strong>{label}</strong>
                  <input name={name} onChange={updateAccountSettingValue(name)} value={accountSettingsValues[name] ?? value} />
                </label>
              ))}
            </div>
          </ContentCard>

          <ContentCard title="Firm Defaults" description="Shared firm settings.">
            <div className="settings-form-grid compact">
              {securityDefaults.map(([name, label, value]) => (
                <label key={name}>
                  <span>{label}</span>
                  <input name={name} onChange={updateAccountSettingValue(name)} value={accountSettingsValues[name] ?? value} />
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
              <div><ShieldCheck size={18} /><span>Role Permissions</span><strong>Team module</strong></div>
              <div><BadgeCheck size={18} /><span>Audit Trail</span><strong>Enabled</strong></div>
            </div>
            <Link className="secondary-button settings-card-action" to="/audit-trail"><ShieldCheck size={16} />Open Audit Trail</Link>
          </ContentCard>

          <ContentCard title="Data Connection" description="Keep existing backend field mapping.">
            <div className="settings-defaults">
              <div><Landmark size={18} /><span>Root</span><strong>/settings</strong></div>
              <div><Files size={18} /><span>Uploads</span><strong>Existing storage</strong></div>
              <div><BriefcaseBusiness size={18} /><span>Cases Link</span><strong>case_id</strong></div>
            </div>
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
              <div><span>Account Type</span><strong>{isFirmWorkspace() ? 'Law Firm' : 'Individual Lawyer'}</strong></div>
              <div><span>Tenant ID</span><strong>{currentWorkspace.tenantId}</strong></div>
              <div><span>Workspace</span><strong>{currentWorkspace.workspaceName}</strong></div>
              <div><span>Role</span><strong>{currentWorkspace.role}</strong></div>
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
                  <strong>{isFirmWorkspace() ? 'Available' : 'Hidden'}</strong>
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
              <div><span>Current Plan</span><strong>{subscriptionDetails.currentPlan}</strong></div>
              <div><span>User Type</span><strong>{subscriptionDetails.userType}</strong></div>
              <div><span>Billing Type</span><strong>{subscriptionDetails.billingType}</strong></div>
              <div><span>Subscription Status</span><strong>{subscriptionDetails.status}</strong></div>
              <div><span>Renewal Date</span><strong>{subscriptionDetails.renewalDate}</strong></div>
              <div><span>Package Price</span><strong>{subscriptionDetails.priceLabel}</strong></div>
            </div>
            <Link className="primary-button settings-card-action" to="/settings/upgrade"><BadgeCheck size={16} />Upgrade Plan</Link>
          </ContentCard>

          <ContentCard title="Usage Limits" description="Storage, seats, AI tokens, and cases.">
            <div className="usage-limit-grid">
              {usageLimitRows.map(({ key, label, used, limit, percent }) => {
                const Icon = usageIconMap[key] ?? Database

                return (
                <article key={key}>
                  <Icon size={20} />
                  <div>
                    <strong>{label}</strong>
                    <span>{used}</span>
                  </div>
                  <small>{limit}</small>
                  <b>{percent}</b>
                </article>
                )
              })}
            </div>
          </ContentCard>

          <ContentCard title="Included Features" description="Features available in this package.">
            <div className="settings-defaults">
              {subscriptionDetails.features.map((feature) => (
                <div key={feature}><BadgeCheck size={18} /><span>{feature}</span><strong>Included</strong></div>
              ))}
            </div>
          </ContentCard>

          <ContentCard title="Limit Enforcement" description="What happens when a limit is reached.">
            <div className="settings-defaults">
              <div><Files size={18} /><span>Document Upload</span><strong>blocked if storage is full</strong></div>
              <div><Users size={18} /><span>Add Member</span><strong>blocked if seats are full</strong></div>
              <div><Bot size={18} /><span>Ask Lex AI</span><strong>blocked if tokens finish</strong></div>
            </div>
          </ContentCard>

          <ContentCard title="Upgrade Path" description="Keep usage simple for non-technical users.">
            <div className="settings-defaults">
              <div><BadgeCheck size={18} /><span>Individual Pro</span><strong>more storage and AI tokens</strong></div>
              <div><ShieldCheck size={18} /><span>Firm Growth</span><strong>more users and storage</strong></div>
              <div><Landmark size={18} /><span>Enterprise</span><strong>custom limits</strong></div>
            </div>
          </ContentCard>
        </section>
      )}

      <footer className="client-sticky-footer">
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/dashboard')} to="/dashboard"><ArrowLeft size={15} />Back</Link>
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/dashboard')} to="/dashboard">Cancel</Link>
        <button className="primary-button local-action-flow" onClick={handleSave} type="button"><Save size={16} />Save Changes</button>
      </footer>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation"><section className="action-modal" aria-label="Settings action status" aria-modal="true" role="dialog">
          {flow === 'confirm' && <><div className="action-modal-heading"><span className="action-modal-icon"><CircleHelp size={21} /></span><div><strong>Save Changes?</strong><p>Please confirm the settings information before saving changes.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="primary-button local-action-flow" onClick={processAction} type="button">Save Changes</button></div></>}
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
