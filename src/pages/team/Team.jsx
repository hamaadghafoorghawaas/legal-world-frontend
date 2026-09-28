import { BriefcaseBusiness, KeyRound, ListTodo, ShieldCheck, TrendingUp, UserPlus, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import { ActionMenu, Badge, Tabs, Toolbar, ViewToggle } from '../../components/UI'
import { deactivateLawFirmTeamMember, fetchLawFirmTeamMembers } from '../../services/lawFirmService'

function Team() {
  const navigate = useNavigate()
  const [viewMode, setViewMode] = useState('list')
  const [members, setMembers] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const memberCount = members.length
  const activeMemberCount = members.filter((member) => member.is_active === true).length
  const limitedMemberCount = 0
  const assignedCaseCount = members.reduce((total, member) => total + (typeof member.cases === 'number' ? member.cases : 0), 0)
  const pendingTaskCount = members.reduce((total, member) => total + (typeof member.tasks === 'number' ? member.tasks : 0), 0)
  const stats = [
    ['Members', memberCount, 'Across firm', '—', 'blue', Users],
    ['Active', activeMemberCount, '0 limited', '—', 'teal', ShieldCheck],
    ['Assigned Cases', assignedCaseCount, 'Open workload', '—', 'purple', BriefcaseBusiness],
    ['Pending Tasks', pendingTaskCount, 'Across team', '—', 'orange', ListTodo],
  ]

  useEffect(() => {
    let mounted = true
    setLoading(true)
    setError('')
    fetchLawFirmTeamMembers()
      .then((data) => {
        if (!mounted) return
        setMembers(Array.isArray(data) ? data : [])
      })
      .catch((err) => {
        if (mounted) setError(err.message || 'Unable to load team members.')
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })
    return () => {
      mounted = false
    }
  }, [])

  const handleMemberAction = async (action, member) => {
    if (action === 'View Profile' || action === 'Edit Member') {
      navigate(`/team/new?member=${member.id}`)
      return
    }
    if (action === 'Assign Work') {
      navigate(`/team/assign-work?member=${encodeURIComponent(member.id)}`)
      return
    }
    if (action !== 'Deactivate') return
    setNotice('')
    setError('')
    try {
      await deactivateLawFirmTeamMember(member.id)
      setMembers((current) => current.map((item) => item.id === member.id ? { ...item, is_active: false, status: 'Inactive' } : item))
      setNotice('Team member deactivated successfully.')
    } catch (err) {
      setError(err.message || 'Unable to deactivate team member.')
    }
  }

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
        {notice && <div className="form-alert form-alert-success">{notice}</div>}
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
            {loading ? (
              <div className="data-row"><span>Loading team members...</span></div>
            ) : error ? (
              <div className="data-row"><span>{error}</span></div>
            ) : !members.length ? (
              <div className="data-row"><span>No team members found.</span></div>
            ) : (
              members.map((member) => {
                const name = member.name ?? member.email ?? '—'
                const role = member.role_name ?? '—'
                const department = member.department ?? '—'
                const cases = member.cases ?? '—'
                const tasks = member.tasks ?? '—'
                const access = role
                const status = member.is_active ? 'Active' : 'Inactive'
                return (
                  <div className="data-row" key={member.id || name}>
                    <strong className="client-cell"><span className="avatar">{name.split(' ').map((p) => p[0]).join('')}</span>{name}</strong>
                    <span>{role}</span><span>{department}</span><span>{cases}</span><span>{tasks}</span>
                    <Badge tone={access === 'Full Access' ? 'success' : access === 'Billing Only' ? 'warning' : 'info'}>{access}</Badge>
                    <Badge tone={status === 'Active' ? 'success' : 'warning'}>{status}</Badge>
                    <ActionMenu itemRoutes={{ 'View Profile': `/team/new?member=${member.id}`, 'Edit Member': `/team/new?member=${member.id}`, 'Assign Work': '/team/assign-work' }} items={['View Profile', 'Edit Member', 'Assign Work', 'Permissions', 'Deactivate']} onAction={(action) => handleMemberAction(action, member)} />
                  </div>
                )
              })
            )}
          </div>
        ) : (
          <div className="module-grid-view" aria-label="Team directory grid">
            {loading ? (
              <div className="data-table"><div className="data-row"><span>Loading team members...</span></div></div>
            ) : error ? (
              <div className="data-table"><div className="data-row"><span>{error}</span></div></div>
            ) : !members.length ? (
              <div className="data-table"><div className="data-row"><span>No team members found.</span></div></div>
            ) : (
              members.map((member) => {
                const name = member.name ?? member.email ?? '—'
                const role = member.role_name ?? '—'
                const department = member.department ?? '—'
                const cases = member.cases ?? '—'
                const tasks = member.tasks ?? '—'
                const access = role
                const status = member.is_active ? 'Active' : 'Inactive'
                return (
                  <article className="module-grid-card" key={member.id || name}>
                    <div className="module-grid-card-head"><strong className="client-cell"><span className="avatar">{name.split(' ').map((p) => p[0]).join('')}</span>{name}</strong><ActionMenu itemRoutes={{ 'View Profile': `/team/new?member=${member.id}`, 'Edit Member': `/team/new?member=${member.id}` }} items={['View Profile', 'Edit Member', 'Assign Work', 'Permissions', 'Deactivate']} onAction={(action) => handleMemberAction(action, member)} /></div>
                    <div className="module-grid-card-meta">
                      <span><b>Role</b>{role}</span><span><b>Department</b>{department}</span><span><b>Cases</b>{cases}</span><span><b>Tasks</b>{tasks}</span>
                      <span><b>Access</b><Badge tone={access === 'Full Access' ? 'success' : access === 'Billing Only' ? 'warning' : 'info'}>{access}</Badge></span>
                      <span><b>Status</b><Badge tone={status === 'Active' ? 'success' : 'warning'}>{status}</Badge></span>
                    </div>
                  </article>
                )
              })
            )}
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
            {!members.length ? (
              <div><span>No workload data yet.</span></div>
            ) : members.map((member) => (
              <div key={member.id}><span>{member.name ?? member.email ?? '—'}</span><strong>{member.cases ?? '—'} cases / {member.tasks ?? '—'} tasks</strong></div>
            ))}
          </div>
        </ContentCard>
      </section>
    </section>
  )
}

export default Team
