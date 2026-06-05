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
  LockKeyhole,
  Mail,
  Plus,
  ShieldCheck,
  UserCog,
  UserPlus,
  UserRound,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import ContentCard from '../components/ContentCard'
import PageHeader from '../components/PageHeader'
import { Badge, Toolbar } from '../components/UI'

const userStats = [
  ['All Users', '1,248', 'Across platform', 'blue', Users],
  ['Active Users', '1,106', 'Can sign in', 'teal', CheckCircle2],
  ['Suspended', '38', 'Blocked accounts', 'orange', LockKeyhole],
  ['Admin Staff', '9', 'Platform team', 'purple', ShieldCheck],
]

const users = [
  ['Adv. Ahmad Khan', 'ahmad@associates.pk', 'Law Firm Owner', 'Ahmad & Associates', 'Firm Growth', 'Active', 'Today'],
  ['Sara Malik', 'sara@associates.pk', 'Firm Member', 'Ahmad & Associates', 'Firm Growth', 'Active', 'Yesterday'],
  ['Hamaad', 'hamaad@example.com', 'Individual Lawyer', 'Hamaad Legal Practice', 'Individual Pro', 'Active', 'Today'],
  ['Omar Raza', 'omar@lawworld.pk', 'Super Admin Staff', 'Legal World Admin', 'Platform', 'Active', '2 days ago'],
  ['Bilal Noor', 'bilal@firm.pk', 'Firm Member', 'Lahore Tax Advisors', 'Firm Growth', 'Suspended', '12 May'],
  ['Hina Shah', 'hina@support.pk', 'Support Admin', 'Legal World Admin', 'Platform', 'Review', 'Today'],
]

const roleCards = [
  ['Super Admin', 'Full platform access', ShieldCheck],
  ['Support Admin', 'Tickets and customer help', UserCog],
  ['Billing Admin', 'Invoices, payments, refunds', Mail],
  ['Read Only Admin', 'View reports and logs', Eye],
]

const activityRows = [
  ['Login', 'Adv. Ahmad Khan', 'Today 09:42', 'Success'],
  ['Password reset', 'Bilal Noor', 'Today 09:10', 'Review'],
  ['Role changed', 'Hina Shah', 'Yesterday', 'Success'],
  ['User suspended', 'Bilal Noor', '12 May', 'Logged'],
]

const actions = [
  ['View Profile', Eye],
  ['Edit User', UserCog],
  ['Reset Password', KeyRound],
  ['Change Role', ShieldCheck],
  ['Suspend User', LockKeyhole],
  ['View Activity', Download],
]

function SuperAdminUsers() {
  const [flow, setFlow] = useState('idle')
  const [selectedAction, setSelectedAction] = useState('')
  const [selectedUser, setSelectedUser] = useState('')

  function openFlow(action, user = 'Adv. Ahmad Khan') {
    setSelectedAction(action)
    setSelectedUser(user)
    setFlow('confirm')
  }

  function processAction() {
    setFlow('saving')
    window.setTimeout(() => setFlow('success'), 650)
  }

  return (
    <section className="super-admin-users-page super-admin-page" aria-label="Super Admin Users">
      <PageHeader
        backLabel="Back to Super Admin"
        backTo="/super-admin"
        eyebrow="User Management"
        title="Users"
        description="Manage platform users, account access, roles, status, and activity."
        action={<button className="primary-button local-action-flow" onClick={() => openFlow('Add User', 'New User')} type="button"><UserPlus size={17} />Add User</button>}
      />

      <section className="cases-stat-grid" aria-label="User summary">
        {userStats.map(([label, value, detail, tone, Icon]) => (
          <article className={`cases-stat cases-stat-${tone}`} key={label}>
            <div className="cases-stat-icon"><Icon size={25} /></div>
            <p>{label}</p>
            <strong>{value}</strong>
            <small>{detail}</small>
            <Icon className="cases-stat-watermark" size={92} strokeWidth={1.1} />
          </article>
        ))}
      </section>

      <ContentCard title="All Users" description="Search and manage every account on Legal World.">
        <Toolbar
          placeholder="Search user, email, workspace, role..."
          filters={[
            { label: 'User Type', options: ['Individual Lawyer', 'Law Firm Owner', 'Firm Member', 'Super Admin Staff'] },
            { label: 'Role', options: ['Super Admin', 'Support Admin', 'Billing Admin', 'Managing Partner', 'Associate Lawyer'] },
            { label: 'Status', options: ['Active', 'Review', 'Suspended'] },
            { label: 'Plan', options: ['Individual Pro', 'Firm Growth', 'Enterprise', 'Platform'] },
          ]}
          actions={<button className="secondary-button local-action-flow" onClick={() => openFlow('Export Users', 'All Users')} type="button"><Download size={16} />Export</button>}
        />

        <div className="data-table super-admin-users-table" aria-label="Users table">
          <div className="data-row data-head"><span>User</span><span>Email</span><span>Type</span><span>Workspace</span><span>Plan</span><span>Status</span><span>Last Login</span><span>Action</span></div>
          {users.map(([name, email, type, workspace, plan, status, lastLogin]) => (
            <div className="data-row" key={email}>
              <strong><UserRound size={16} />{name}</strong>
              <span>{email}</span>
              <span>{type}</span>
              <span>{workspace}</span>
              <span>{plan}</span>
              <Badge tone={status === 'Active' ? 'success' : status === 'Suspended' ? 'danger' : 'warning'}>{status}</Badge>
              <span>{lastLogin}</span>
              <div className="super-admin-row-actions">
                {actions.map(([action, Icon]) => (
                  <button aria-label={`${action} ${name}`} key={action} onClick={() => openFlow(action, name)} type="button">
                    <Icon size={15} />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </ContentCard>

      <section className="super-admin-grid">
        <ContentCard title="Roles & Permissions" description="Control what admin staff can access.">
          <div className="super-admin-role-grid">
            {roleCards.map(([title, detail, Icon]) => (
              <button className="local-action-flow" key={title} onClick={() => openFlow('Change Role', title)} type="button">
                <Icon size={18} />
                <span><strong>{title}</strong><small>{detail}</small></span>
              </button>
            ))}
          </div>
        </ContentCard>

        <ContentCard title="Recent Activity" description="Security and account events.">
          <div className="data-table super-admin-activity-table" aria-label="Recent user activity">
            <div className="data-row data-head"><span>Action</span><span>User</span><span>Time</span><span>Status</span></div>
            {activityRows.map(([action, user, time, status]) => (
              <div className="data-row" key={`${action}-${user}`}>
                <strong>{action}</strong>
                <span>{user}</span>
                <span>{time}</span>
                <Badge tone={status === 'Review' ? 'warning' : 'success'}>{status}</Badge>
              </div>
            ))}
          </div>
        </ContentCard>
      </section>

      <div className="client-sticky-footer">
        <Link className="secondary-button" to="/super-admin"><ArrowLeft size={16} />Back</Link>
        <button className="secondary-button local-action-flow" onClick={() => openFlow('Export Users', 'All Users')} type="button"><Download size={16} />Export Users</button>
        <button className="primary-button local-action-flow" onClick={() => openFlow('Add User', 'New User')} type="button"><Plus size={16} />Add User</button>
      </div>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="User action" aria-modal="true" role="dialog">
            {flow === 'confirm' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon"><CircleHelp size={21} /></span>
                  <div>
                    <strong>{selectedAction}?</strong>
                    <p>Please confirm this user management action for {selectedUser}.</p>
                  </div>
                </div>
                {selectedAction === 'Suspend User' && (
                  <div className="action-warning-box"><AlertTriangle size={17} />Suspending a user blocks sign in and should be recorded in audit logs.</div>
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
                <div><strong>Processing...</strong><p>Please wait while Legal World updates this user action.</p></div>
                <div className="action-loading-bar"><span /></div>
              </div>
            )}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span>
                  <div><strong>Action Completed Successfully</strong><p>The selected user action has been completed and logged.</p></div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Back to Users</button>
                  <button className="primary-button local-action-flow" onClick={() => setFlow('idle')} type="button">View User Profile</button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </section>
  )
}

export default SuperAdminUsers
