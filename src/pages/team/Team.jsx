import { BriefcaseBusiness, KeyRound, ListTodo, ShieldCheck, TrendingUp, UserPlus, Users } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import { ActionMenu, Badge, Tabs, Toolbar, ViewToggle } from '../../components/UI'

const members = [
  ['Sara Malik', 'Partner', 'Litigation', '18', '6', 'Full Access', 'Active'],
  ['Omar Raza', 'Senior Associate', 'Corporate', '12', '9', 'Standard', 'Active'],
  ['Hina Shah', 'Associate', 'Labor', '8', '7', 'Standard', 'Active'],
  ['Bilal Noor', 'Accounts', 'Finance', '0', '3', 'Billing Only', 'Limited'],
  ['Farah Ali', 'Paralegal', 'Documents', '6', '11', 'Limited', 'Active'],
]

const stats = [
  ['Members', '24', 'Across firm', '8%', 'blue', Users],
  ['Active', '21', '3 limited', '5%', 'teal', ShieldCheck],
  ['Assigned Cases', '68', 'Open workload', '12%', 'purple', BriefcaseBusiness],
  ['Pending Tasks', '37', 'Across team', '7%', 'orange', ListTodo],
]

function Team() {
  const [viewMode, setViewMode] = useState('list')

  return (
    <section className="team-page" aria-label="Team and Users workspace">
      <PageHeader
        backLabel="Back to Dashboard"
        backTo="/dashboard"
        eyebrow="Team & Users"
        title="Team & Users"
        description="Manage lawyers, staff, roles, permissions, and workload."
        action={
          <div className="toolbar-actions">
            <Link className="secondary-button" to="/team/permissions"><KeyRound size={17} />Permissions</Link>
            <Link className="secondary-button" to="/team/assign-work"><BriefcaseBusiness size={17} />Assign Work</Link>
            <Link className="primary-button" to="/team/new"><UserPlus size={17} />Add Member</Link>
          </div>
        }
      />

      <section className="cases-stat-grid" aria-label="Team summary">
        {stats.map(([label, value, detail, trend, tone, Icon]) => (
          <article className={`cases-stat cases-stat-${tone}`} key={label}>
            <div className="cases-stat-icon"><Icon aria-hidden="true" size={25} /></div>
            <span className="cases-stat-trend"><TrendingUp aria-hidden="true" size={14} />{trend}</span>
            <p>{label}</p>
            <strong>{value}</strong>
            <small>{detail}</small>
            <Icon aria-hidden="true" className="cases-stat-watermark" size={92} strokeWidth={1.1} />
          </article>
        ))}
      </section>

      <ContentCard title="Team Directory" description="Search members, roles, access, and workload.">
        <Tabs tabs={['All', 'Lawyers', 'Staff', 'Limited', 'Inactive']} />
        <Toolbar
          placeholder="Search member, role, department..."
          filters={[
            { label: 'Role', options: ['Partner', 'Senior Associate', 'Associate', 'Paralegal', 'Clerk', 'Accounts'] },
            { label: 'Access', options: ['Full Access', 'Standard', 'Limited', 'Billing Only'] },
            { label: 'Status', options: ['Active', 'Limited', 'Inactive'] },
          ]}
          actions={<ViewToggle onChange={setViewMode} value={viewMode} />}
        />
        {viewMode === 'list' ? (
          <div className="data-table team-table" aria-label="Team directory table">
            <div className="data-row data-head"><span>Member</span><span>Role</span><span>Department</span><span>Cases</span><span>Tasks</span><span>Access</span><span>Status</span><span>Action</span></div>
            {members.map(([name, role, department, cases, tasks, access, status]) => (
              <div className="data-row" key={name}>
                <strong className="client-cell"><span className="avatar">{name.split(' ').map((p) => p[0]).join('')}</span>{name}</strong>
                <span>{role}</span><span>{department}</span><span>{cases}</span><span>{tasks}</span>
                <Badge tone={access === 'Full Access' ? 'success' : access === 'Billing Only' ? 'warning' : 'info'}>{access}</Badge>
                <Badge tone={status === 'Active' ? 'success' : 'warning'}>{status}</Badge>
                <ActionMenu items={['View Profile', 'Edit Member', 'Assign Work', 'Permissions', 'Deactivate']} />
              </div>
            ))}
          </div>
        ) : (
          <div className="module-grid-view" aria-label="Team directory grid">
            {members.map(([name, role, department, cases, tasks, access, status]) => (
              <article className="module-grid-card" key={name}>
                <div className="module-grid-card-head"><strong className="client-cell"><span className="avatar">{name.split(' ').map((p) => p[0]).join('')}</span>{name}</strong><ActionMenu items={['View Profile', 'Edit Member', 'Assign Work', 'Permissions', 'Deactivate']} /></div>
                <div className="module-grid-card-meta">
                  <span><b>Role</b>{role}</span><span><b>Department</b>{department}</span><span><b>Cases</b>{cases}</span><span><b>Tasks</b>{tasks}</span>
                  <span><b>Access</b><Badge tone={access === 'Full Access' ? 'success' : access === 'Billing Only' ? 'warning' : 'info'}>{access}</Badge></span>
                  <span><b>Status</b><Badge tone={status === 'Active' ? 'success' : 'warning'}>{status}</Badge></span>
                </div>
              </article>
            ))}
          </div>
        )}
      </ContentCard>

      <section className="team-lower-grid">
        <ContentCard title="Role Summary" description="Simple access by role.">
          <div className="team-mini-list">
            <div><span>Partner</span><strong>Full firm access</strong></div>
            <div><span>Associate</span><strong>Assigned matters only</strong></div>
            <div><span>Accounts</span><strong>Billing and receipts</strong></div>
          </div>
        </ContentCard>
        <ContentCard title="Workload" description="Quick view before assigning.">
          <div className="team-mini-list">
            <div><span>Sara Malik</span><strong>18 cases / 6 tasks</strong></div>
            <div><span>Omar Raza</span><strong>12 cases / 9 tasks</strong></div>
            <div><span>Hina Shah</span><strong>8 cases / 7 tasks</strong></div>
          </div>
        </ContentCard>
      </section>
    </section>
  )
}

export default Team
