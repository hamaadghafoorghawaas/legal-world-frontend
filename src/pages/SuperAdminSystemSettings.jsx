import { useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  CheckCircle2,
  CircleHelp,
  Database,
  Download,
  Globe2,
  HardDrive,
  BarChart3,
  Loader2,
  LockKeyhole,
  RefreshCw,
  Save,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import ContentCard from '../components/ContentCard'
import PageHeader from '../components/PageHeader'
import { Badge, Toolbar } from '../components/UI'

const settingStats = [
  ['System Rules', '64', 'Active platform defaults', '12%', 'blue', Settings],
  ['Security Policies', '18', 'Authentication and access', '8%', 'teal', LockKeyhole],
  ['Integrations', '9', 'Connected services', '5%', 'purple', Globe2],
  ['Pending Changes', '3', 'Need admin review', '7%', 'orange', AlertTriangle],
]

const settingUsage = [
  ['Default Tenant Mode', 'Multi-tenant', 'Workspace isolation enabled', Database],
  ['AI Defaults', 'Controlled', 'Model and token rules', Bot],
  ['Storage Defaults', 'Plan based', 'Limits by subscription', HardDrive],
  ['Security Baseline', '2FA required', 'Admin protection', ShieldCheck],
]

const settingRows = [
  ['SET-701', 'Tenant Isolation', 'Security', 'Enabled', 'Platform default', 'Active'],
  ['SET-702', 'Default Jurisdiction', 'Workspace', 'Pakistan', 'Signup default', 'Active'],
  ['SET-703', 'AI Token Reset', 'AI Defaults', 'Monthly', 'Billing cycle reset', 'Active'],
  ['SET-704', 'Storage Limit Rule', 'Storage', 'Plan based', 'Block when full', 'Active'],
  ['SET-705', 'Payment Reminder Timing', 'Billing', '3 days before due', 'Customer notices', 'Review'],
]

const integrationRows = [
  ['Email Delivery', 'SMTP', 'Connected', 'Operational'],
  ['SMS Gateway', 'Notifications', 'Connected', 'Review'],
  ['Payment Verification', 'Billing', 'Manual + Gateway', 'Operational'],
  ['AI Provider', 'Ask Lex AI', 'Connected', 'Operational'],
]

const settingActions = [
  ['View Setting', SlidersHorizontal],
  ['Update Setting', Save],
  ['Reset Default', RefreshCw],
  ['Review Security', ShieldCheck],
  ['Export Setting', Download],
]

const settingControls = [
  ['Save Settings', 'Apply reviewed platform settings safely.', Save],
  ['Reset Defaults', 'Restore selected system settings to defaults.', RefreshCw],
  ['Review Security Policies', 'Check authentication, role, and access rules.', ShieldCheck],
  ['Analytics Settings', 'Manage GA4, Search Console, Clarity, and conversion IDs.', BarChart3],
  ['Export Settings', 'Download platform configuration for audit.', Download],
]

function getTone(value) {
  if (value === 'Active' || value === 'Operational' || value === 'Connected') return 'success'
  if (value === 'Review') return 'info'
  if (value === 'Pending') return 'danger'
  return 'warning'
}

function SuperAdminSystemSettings() {
  const [flow, setFlow] = useState('idle')
  const [selectedAction, setSelectedAction] = useState('')
  const [selectedSetting, setSelectedSetting] = useState('')

  function openFlow(action, setting = 'SET-701') {
    setSelectedAction(action)
    setSelectedSetting(setting)
    setFlow('confirm')
  }

  function processAction() {
    setFlow('saving')
    window.setTimeout(() => setFlow('success'), 650)
  }

  return (
    <section className="super-admin-system-settings-page super-admin-page" aria-label="Super Admin System Settings">
      <PageHeader
        backLabel="Back to Super Admin"
        backTo="/super-admin"
        eyebrow="Platform Configuration"
        title="System Settings"
        description="Manage global defaults, tenant rules, billing settings, AI and storage limits, security policies, integrations, and system controls."
        action={<button className="primary-button local-action-flow" onClick={() => openFlow('Save Settings', 'Platform Settings')} type="button"><Save size={17} />Save Settings</button>}
      />

      <section className="cases-stat-grid" aria-label="System settings summary">
        {settingStats.map(([label, value, detail, trend, tone, Icon]) => (
          <article className={`cases-stat cases-stat-${tone}`} key={label}>
            <div className="cases-stat-icon"><Icon size={25} /></div>
            <span className="cases-stat-trend">+ {trend}</span>
            <p>{label}</p>
            <strong>{value}</strong>
            <small>{detail}</small>
            <Icon className="cases-stat-watermark" size={92} strokeWidth={1.1} />
          </article>
        ))}
      </section>

      <section className="super-admin-usage-grid" aria-label="System setting defaults">
        {settingUsage.map(([label, value, detail, Icon]) => (
          <article className="super-admin-usage-card" key={label}>
            <span><Icon size={18} /></span>
            <div>
              <p>{label}</p>
              <strong>{value}</strong>
              <small>{detail}</small>
            </div>
          </article>
        ))}
      </section>

      <ContentCard title="Platform Settings" description="Global rules, category, value, purpose, and current status.">
        <Toolbar
          placeholder="Search setting, category, value, status..."
          filters={[
            { label: 'Category', options: ['Security', 'Workspace', 'AI Defaults', 'Storage', 'Billing'] },
            { label: 'Status', options: ['Active', 'Review', 'Pending'] },
            { label: 'Rule Type', options: ['Platform default', 'Signup default', 'Billing cycle reset', 'Block when full'] },
          ]}
          actions={<button className="secondary-button local-action-flow" onClick={() => openFlow('Export Settings', 'All Settings')} type="button"><Download size={16} />Export Settings</button>}
        />
        <div className="data-table super-admin-system-settings-table" aria-label="System settings table">
          <div className="data-row data-head"><span>ID</span><span>Setting</span><span>Category</span><span>Value</span><span>Purpose</span><span>Status</span><span>Action</span></div>
          {settingRows.map(([id, setting, category, value, purpose, status]) => (
            <div className="data-row" key={id}>
              <strong>{id}</strong>
              <span>{setting}</span>
              <span>{category}</span>
              <span>{value}</span>
              <span>{purpose}</span>
              <Badge tone={getTone(status)}>{status}</Badge>
              <div className="super-admin-row-actions">
                {settingActions.map(([action, Icon]) => (
                  <button aria-label={`${action} ${id}`} key={action} onClick={() => openFlow(action, id)} type="button">
                    <Icon size={15} />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </ContentCard>

      <section className="super-admin-grid">
        <ContentCard title="Integration Status" description="Connected services and operational state.">
          <div className="data-table super-admin-integration-status-table" aria-label="Integration status table">
            <div className="data-row data-head"><span>Service</span><span>Area</span><span>Connection</span><span>Status</span></div>
            {integrationRows.map(([service, area, connection, status]) => (
              <div className="data-row" key={service}>
                <strong>{service}</strong>
                <span>{area}</span>
                <span>{connection}</span>
                <Badge tone={getTone(status)}>{status}</Badge>
              </div>
            ))}
          </div>
        </ContentCard>

        <ContentCard title="System Controls" description="Common configuration and safety actions.">
          <div className="super-admin-role-grid">
            {settingControls.map(([title, detail, Icon]) => (
              title === 'Analytics Settings' ? (
                <Link key={title} to="/super-admin/analytics-settings">
                  <Icon size={18} />
                  <span><strong>{title}</strong><small>{detail}</small></span>
                </Link>
              ) : (
              <button className="local-action-flow" key={title} onClick={() => openFlow(title, 'Platform Settings')} type="button">
                <Icon size={18} />
                <span><strong>{title}</strong><small>{detail}</small></span>
              </button>
              )
            ))}
          </div>
        </ContentCard>
      </section>

      <div className="client-sticky-footer">
        <Link className="secondary-button" to="/super-admin"><ArrowLeft size={16} />Back</Link>
        <button className="secondary-button local-action-flow" onClick={() => openFlow('Export Settings', 'All Settings')} type="button"><Download size={16} />Export Settings</button>
        <button className="primary-button local-action-flow" onClick={() => openFlow('Save Settings', 'Platform Settings')} type="button"><Save size={16} />Save Settings</button>
      </div>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="System settings action" aria-modal="true" role="dialog">
            {flow === 'confirm' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon"><CircleHelp size={21} /></span>
                  <div>
                    <strong>{selectedAction}?</strong>
                    <p>Please confirm this system settings action for {selectedSetting}.</p>
                  </div>
                </div>
                {(selectedAction === 'Save Settings' || selectedAction === 'Reset Defaults' || selectedAction === 'Review Security Policies') && (
                  <div className="action-warning-box"><AlertTriangle size={17} />This action may affect platform defaults, tenant behavior, or security policies.</div>
                )}
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Cancel</button>
                  <button className="primary-button local-action-flow" onClick={processAction} type="button">Continue</button>
                </div>
              </>
            )}
            {flow === 'saving' && (
              <div className="action-modal-heading">
                <span className="action-modal-icon is-loading"><Loader2 size={21} /></span>
                <div><strong>Processing...</strong><p>Please wait while Legal World updates this system setting.</p></div>
                <div className="action-loading-bar"><span /></div>
              </div>
            )}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span>
                  <div><strong>Action Completed Successfully</strong><p>The selected system settings action has been completed and logged.</p></div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Back to Settings</button>
                  <button className="primary-button local-action-flow" onClick={() => setFlow('idle')} type="button">View Setting</button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </section>
  )
}

export default SuperAdminSystemSettings
