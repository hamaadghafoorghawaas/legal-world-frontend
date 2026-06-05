import { useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CircleHelp,
  Download,
  Eye,
  KeyRound,
  Loader2,
  Plus,
  ShieldCheck,
  ShieldAlert,
  UserCog,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import ContentCard from '../components/ContentCard'
import PageHeader from '../components/PageHeader'
import { Badge, Toolbar } from '../components/UI'

const roleStats = [
  ['Admin Roles', '8', 'Platform access groups', '12%', 'blue', ShieldCheck],
  ['Permission Rules', '96', 'Module-level controls', '8%', 'teal', KeyRound],
  ['Privileged Users', '14', 'Sensitive access', '5%', 'purple', UserCog],
  ['Access Alerts', '4', 'Need review', '7%', 'orange', ShieldAlert],
]

const permissionUsage = [
  ['Super Admin', 'Full access', 'Platform owner role', ShieldCheck],
  ['Support Admin', 'Ticket access', 'Customer help role', Users],
  ['Billing Admin', 'Payments access', 'Finance role', KeyRound],
  ['Read Only Admin', 'View only', 'Audit and review role', Eye],
]

const roleRows = [
  ['Super Admin', 'Full platform access', '6 users', 'All modules', 'Active', 'High'],
  ['Support Admin', 'Tickets, feedback, notifications', '4 users', 'Support modules', 'Active', 'Medium'],
  ['Billing Admin', 'Billing, plans, payments', '2 users', 'Finance modules', 'Active', 'High'],
  ['Content Admin', 'Templates and announcements', '1 user', 'Content modules', 'Review', 'Medium'],
  ['Read Only Admin', 'View platform data only', '1 user', 'Reports and audit', 'Active', 'Low'],
]

const permissionRows = [
  ['User Management', 'Create, update, suspend, reset password', 'Super Admin', 'High'],
  ['Billing Controls', 'Invoices, refunds, payment verification', 'Billing Admin', 'High'],
  ['Support Queue', 'Assign, reply, escalate, resolve tickets', 'Support Admin', 'Medium'],
  ['AI Token Controls', 'Add, reset, block AI access', 'Super Admin', 'High'],
  ['Audit Logs', 'View security and admin activity', 'Read Only Admin', 'Medium'],
]

const roleActions = [
  ['View Role', Eye],
  ['Edit Role', UserCog],
  ['Assign Users', Users],
  ['Update Permissions', KeyRound],
  ['Review Access', ShieldAlert],
  ['Export Role', Download],
]

const permissionControls = [
  ['Create Role', 'Create a new platform admin role.', Plus],
  ['Assign Users', 'Add or remove users from admin roles.', Users],
  ['Review Sensitive Access', 'Check high-risk permissions and privileged users.', ShieldAlert],
  ['Export Permissions', 'Download role and permission matrix.', Download],
]

function getTone(value) {
  if (value === 'Active') return 'success'
  if (value === 'High') return 'danger'
  if (value === 'Review') return 'info'
  return 'warning'
}

function SuperAdminRolesPermissions() {
  const [flow, setFlow] = useState('idle')
  const [selectedAction, setSelectedAction] = useState('')
  const [selectedRole, setSelectedRole] = useState('')

  function openFlow(action, role = 'Super Admin') {
    setSelectedAction(action)
    setSelectedRole(role)
    setFlow('confirm')
  }

  function processAction() {
    setFlow('saving')
    window.setTimeout(() => setFlow('success'), 650)
  }

  return (
    <section className="super-admin-roles-page super-admin-page" aria-label="Super Admin Roles and Permissions">
      <PageHeader
        backLabel="Back to Super Admin"
        backTo="/super-admin"
        eyebrow="Access Control"
        title="Roles & Permissions"
        description="Manage platform admin roles, permission groups, module access, sensitive actions, and access review."
        action={<button className="primary-button local-action-flow" onClick={() => openFlow('Create Role', 'New Role')} type="button"><Plus size={17} />Create Role</button>}
      />

      <section className="cases-stat-grid" aria-label="Roles and permissions summary">
        {roleStats.map(([label, value, detail, trend, tone, Icon]) => (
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

      <section className="super-admin-usage-grid" aria-label="Admin role usage">
        {permissionUsage.map(([label, value, detail, Icon]) => (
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

      <ContentCard title="Admin Roles" description="Role purpose, assigned users, module access, status, and risk level.">
        <Toolbar
          placeholder="Search role, permission, module, user..."
          filters={[
            { label: 'Status', options: ['Active', 'Review', 'Suspended'] },
            { label: 'Risk', options: ['High', 'Medium', 'Low'] },
            { label: 'Module Access', options: ['All modules', 'Support modules', 'Finance modules', 'Content modules'] },
          ]}
          actions={<button className="secondary-button local-action-flow" onClick={() => openFlow('Export Permissions', 'All Roles')} type="button"><Download size={16} />Export Matrix</button>}
        />
        <div className="data-table super-admin-role-table" aria-label="Admin roles table">
          <div className="data-row data-head"><span>Role</span><span>Purpose</span><span>Users</span><span>Module Access</span><span>Status</span><span>Risk</span><span>Action</span></div>
          {roleRows.map(([role, purpose, users, moduleAccess, status, risk]) => (
            <div className="data-row" key={role}>
              <strong>{role}</strong>
              <span>{purpose}</span>
              <span>{users}</span>
              <span>{moduleAccess}</span>
              <Badge tone={getTone(status)}>{status}</Badge>
              <Badge tone={getTone(risk)}>{risk}</Badge>
              <div className="super-admin-row-actions">
                {roleActions.map(([action, Icon]) => (
                  <button aria-label={`${action} ${role}`} key={action} onClick={() => openFlow(action, role)} type="button">
                    <Icon size={15} />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </ContentCard>

      <section className="super-admin-grid">
        <ContentCard title="Permission Matrix" description="Sensitive actions mapped to allowed admin roles.">
          <div className="data-table super-admin-permission-table" aria-label="Permission matrix table">
            <div className="data-row data-head"><span>Permission Area</span><span>Allowed Actions</span><span>Role</span><span>Risk</span></div>
            {permissionRows.map(([area, actions, role, risk]) => (
              <div className="data-row" key={area}>
                <strong>{area}</strong>
                <span>{actions}</span>
                <span>{role}</span>
                <Badge tone={getTone(risk)}>{risk}</Badge>
              </div>
            ))}
          </div>
        </ContentCard>

        <ContentCard title="Permission Controls" description="Common access control actions.">
          <div className="super-admin-role-grid">
            {permissionControls.map(([title, detail, Icon]) => (
              <button className="local-action-flow" key={title} onClick={() => openFlow(title, 'Role Matrix')} type="button">
                <Icon size={18} />
                <span><strong>{title}</strong><small>{detail}</small></span>
              </button>
            ))}
          </div>
        </ContentCard>
      </section>

      <div className="client-sticky-footer">
        <Link className="secondary-button" to="/super-admin"><ArrowLeft size={16} />Back</Link>
        <button className="secondary-button local-action-flow" onClick={() => openFlow('Export Permissions', 'All Roles')} type="button"><Download size={16} />Export Matrix</button>
        <button className="primary-button local-action-flow" onClick={() => openFlow('Create Role', 'New Role')} type="button"><Plus size={16} />Create Role</button>
      </div>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Role permission action" aria-modal="true" role="dialog">
            {flow === 'confirm' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon"><CircleHelp size={21} /></span>
                  <div>
                    <strong>{selectedAction}?</strong>
                    <p>Please confirm this roles and permissions action for {selectedRole}.</p>
                  </div>
                </div>
                {(selectedAction === 'Update Permissions' || selectedAction === 'Review Sensitive Access') && (
                  <div className="action-warning-box"><AlertTriangle size={17} />This action may change platform admin access or sensitive permissions.</div>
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
                <div><strong>Processing...</strong><p>Please wait while Legal World updates this permissions action.</p></div>
                <div className="action-loading-bar"><span /></div>
              </div>
            )}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span>
                  <div><strong>Action Completed Successfully</strong><p>The selected roles and permissions action has been completed and logged.</p></div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Back to Roles</button>
                  <button className="primary-button local-action-flow" onClick={() => setFlow('idle')} type="button">View Role</button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </section>
  )
}

export default SuperAdminRolesPermissions
