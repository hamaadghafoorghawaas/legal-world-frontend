import { useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CircleHelp,
  Download,
  Eye,
  FileClock,
  Fingerprint,
  KeyRound,
  Loader2,
  LockKeyhole,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCog,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import ContentCard from '../components/ContentCard'
import PageHeader from '../components/PageHeader'
import { Badge, Toolbar } from '../components/UI'

const auditStats = [
  ['Audit Events', '84,210', 'Last 30 days', '12%', 'blue', FileClock],
  ['Sensitive Actions', '1,284', 'Require traceability', '8%', 'purple', Fingerprint],
  ['Security Alerts', '17', 'Need review', '5%', 'orange', ShieldAlert],
  ['Failed Logins', '42', 'Blocked or reviewed', '7%', 'teal', LockKeyhole],
]

const auditUsage = [
  ['Admin Actions', '18,420 events', 'Platform changes', UserCog],
  ['Tenant Events', '52,800 events', 'Law firms and lawyers', FileClock],
  ['Permission Changes', '126 events', 'Access control', KeyRound],
  ['Security Reviews', '17 active', 'Risk queue', ShieldCheck],
]

const auditRows = [
  ['AUD-9001', 'Tokens added', 'Ahmad & Associates', 'Legal World Admin', 'AI Tokens', 'Success', '01 Jun 2026 10:42'],
  ['AUD-9002', 'Failed login', 'Unknown IP', 'System', 'Security', 'Review', '01 Jun 2026 10:28'],
  ['AUD-9003', 'Role changed', 'Support Admin', 'Super Admin', 'Permissions', 'Success', '01 Jun 2026 09:55'],
  ['AUD-9004', 'Invoice marked paid', 'LW-SAAS-2026-119', 'Billing Admin', 'Billing', 'Success', '31 May 2026 18:20'],
  ['AUD-9005', 'Upload blocked', 'Islamabad Legal Chamber', 'System', 'Storage', 'Warning', '31 May 2026 17:10'],
]

const securityRows = [
  ['Multiple failed login attempts', 'Unknown IP', 'Security', 'High', 'Review'],
  ['Permission export downloaded', 'Super Admin', 'Permissions', 'Medium', 'Logged'],
  ['Storage limit reduced', 'Billing Admin', 'Storage', 'Medium', 'Logged'],
  ['AI access blocked', 'Super Admin', 'AI Tokens', 'High', 'Review'],
]

const auditActions = [
  ['Open Log', Eye],
  ['Review Event', Search],
  ['Mark Reviewed', CheckCircle2],
  ['Recheck Security', RefreshCw],
  ['Export Log', Download],
]

const auditControls = [
  ['Review Security Alerts', 'Check high-risk login, access, and permission events.', ShieldAlert],
  ['Search Audit Trail', 'Find events by tenant, user, IP, module, or action.', Search],
  ['Export Audit Logs', 'Download filtered audit logs for compliance review.', Download],
  ['Mark Reviewed', 'Close reviewed audit items with trace history.', CheckCircle2],
]

function getTone(value) {
  if (value === 'Success' || value === 'Logged') return 'success'
  if (value === 'High') return 'danger'
  if (value === 'Review') return 'info'
  return 'warning'
}

function SuperAdminAuditLogs() {
  const [flow, setFlow] = useState('idle')
  const [selectedAction, setSelectedAction] = useState('')
  const [selectedLog, setSelectedLog] = useState('')

  function openFlow(action, log = 'AUD-9001') {
    setSelectedAction(action)
    setSelectedLog(log)
    setFlow('confirm')
  }

  function processAction() {
    setFlow('saving')
    window.setTimeout(() => setFlow('success'), 650)
  }

  return (
    <section className="super-admin-audit-logs-page super-admin-page" aria-label="Super Admin Audit Logs">
      <PageHeader
        backLabel="Back to Super Admin"
        backTo="/super-admin"
        eyebrow="Security Audit"
        title="Audit Logs"
        description="Review security activity, admin actions, tenant events, login attempts, sensitive changes, and exportable audit trails."
        action={<button className="primary-button local-action-flow" onClick={() => openFlow('Export Audit Logs', 'Filtered Logs')} type="button"><Download size={17} />Export Logs</button>}
      />

      <section className="cases-stat-grid" aria-label="Audit log summary">
        {auditStats.map(([label, value, detail, trend, tone, Icon]) => (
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

      <section className="super-admin-usage-grid" aria-label="Audit log categories">
        {auditUsage.map(([label, value, detail, Icon]) => (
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

      <ContentCard title="Audit Trail" description="Every sensitive platform action with actor, module, status, and timestamp.">
        <Toolbar
          placeholder="Search event, tenant, actor, module, status..."
          filters={[
            { label: 'Module', options: ['AI Tokens', 'Security', 'Permissions', 'Billing', 'Storage'] },
            { label: 'Actor', options: ['Legal World Admin', 'Super Admin', 'Billing Admin', 'System'] },
            { label: 'Status', options: ['Success', 'Review', 'Warning'] },
            { label: 'Date Range', options: ['Today', 'Last 7 days', 'Last 30 days'] },
          ]}
          actions={<button className="secondary-button local-action-flow" onClick={() => openFlow('Export Audit Logs', 'All Logs')} type="button"><Download size={16} />Export Logs</button>}
        />
        <div className="data-table super-admin-audit-log-table" aria-label="Audit log table">
          <div className="data-row data-head"><span>ID</span><span>Action</span><span>Target</span><span>Actor</span><span>Module</span><span>Status</span><span>Time</span><span>Action</span></div>
          {auditRows.map(([id, action, target, actor, module, status, time]) => (
            <div className="data-row" key={id}>
              <strong>{id}</strong>
              <span>{action}</span>
              <span>{target}</span>
              <span>{actor}</span>
              <span>{module}</span>
              <Badge tone={getTone(status)}>{status}</Badge>
              <span>{time}</span>
              <div className="super-admin-row-actions">
                {auditActions.map(([rowAction, Icon]) => (
                  <button aria-label={`${rowAction} ${id}`} key={rowAction} onClick={() => openFlow(rowAction, id)} type="button">
                    <Icon size={15} />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </ContentCard>

      <section className="super-admin-grid">
        <ContentCard title="Security Review Queue" description="High-risk events requiring review or confirmation.">
          <div className="data-table super-admin-security-review-table" aria-label="Security review table">
            <div className="data-row data-head"><span>Event</span><span>Target</span><span>Module</span><span>Risk</span><span>Status</span></div>
            {securityRows.map(([event, target, module, risk, status]) => (
              <div className="data-row" key={event}>
                <strong>{event}</strong>
                <span>{target}</span>
                <span>{module}</span>
                <Badge tone={getTone(risk)}>{risk}</Badge>
                <Badge tone={getTone(status)}>{status}</Badge>
              </div>
            ))}
          </div>
        </ContentCard>

        <ContentCard title="Audit Controls" description="Common compliance and audit actions.">
          <div className="super-admin-role-grid">
            {auditControls.map(([title, detail, Icon]) => (
              <button className="local-action-flow" key={title} onClick={() => openFlow(title, 'Audit Trail')} type="button">
                <Icon size={18} />
                <span><strong>{title}</strong><small>{detail}</small></span>
              </button>
            ))}
          </div>
        </ContentCard>
      </section>

      <div className="client-sticky-footer">
        <Link className="secondary-button" to="/super-admin"><ArrowLeft size={16} />Back</Link>
        <button className="secondary-button local-action-flow" onClick={() => openFlow('Review Security Alerts', 'Security Queue')} type="button"><ShieldAlert size={16} />Review Alerts</button>
        <button className="primary-button local-action-flow" onClick={() => openFlow('Export Audit Logs', 'Filtered Logs')} type="button"><Download size={16} />Export Logs</button>
      </div>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Audit log action" aria-modal="true" role="dialog">
            {flow === 'confirm' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon"><CircleHelp size={21} /></span>
                  <div>
                    <strong>{selectedAction}?</strong>
                    <p>Please confirm this audit log action for {selectedLog}.</p>
                  </div>
                </div>
                {(selectedAction === 'Mark Reviewed' || selectedAction === 'Export Audit Logs') && (
                  <div className="action-warning-box"><AlertTriangle size={17} />This action may affect compliance records or export sensitive audit data.</div>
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
                <div><strong>Processing...</strong><p>Please wait while Legal World updates this audit action.</p></div>
                <div className="action-loading-bar"><span /></div>
              </div>
            )}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span>
                  <div><strong>Action Completed Successfully</strong><p>The selected audit action has been completed and logged.</p></div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Back to Audit Logs</button>
                  <button className="primary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Open Log</button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </section>
  )
}

export default SuperAdminAuditLogs
