import { BriefcaseBusiness, KeyRound, ListTodo, Loader2, ShieldCheck, TrendingUp, UserPlus, Users, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import { ActionMenu, Badge, Tabs, Toolbar, ViewToggle } from '../../components/UI'
import { fetchHearings, fetchHearingCases } from '../../services/hearingService'
import { deactivateLawFirmTeamMember, fetchLawFirmTeamMembers, updateLawFirmTeamMember } from '../../services/lawFirmService'
import { fetchTasks } from '../../services/taskReminderService'
import { formatPakistanDateTime } from '../../utils/pakistanTime'

const tabs = ['All', 'Lawyers', 'Staff', 'Limited', 'Inactive']
const valueOf = (value) => String(value ?? '').trim()
const memberName = (member) => member.name || member.full_name || member.email || `Member ${member.id}`
const roleOf = (member) => member.role_name || member.role || member.role_key || 'Unassigned'
const statusOf = (member) => member.status || (!member.is_active ? 'Inactive' : member.is_approved === false ? 'Review' : 'Active')
const roleGroup = (member) => {
  const role = `${member.role_key || ''} ${roleOf(member)}`.toLowerCase()
  if (/lawyer|advocate|attorney|counsel|associate|partner/.test(role)) return 'Lawyers'
  return 'Staff'
}
const accessOf = (member) => {
  if (member.access_level || member.access_name) return member.access_level || member.access_name
  const permissions = Array.isArray(member.permissions) ? member.permissions : []
  return permissions.length ? `${permissions.length} permissions` : 'Role based'
}
const isLimited = (member) => {
  const access = `${member.access_level || ''} ${member.access_name || ''} ${member.status || ''}`.toLowerCase()
  return /limited|restricted|billing only/.test(access)
}

function Team() {
  const navigate = useNavigate()
  const [viewMode, setViewMode] = useState('list')
  const [members, setMembers] = useState([])
  const [loading, setLoading] = useState(true)
  const [busyMemberId, setBusyMemberId] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [activeTab, setActiveTab] = useState(0)
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState({ Role: '', Department: '', Status: '' })
  const [profileMember, setProfileMember] = useState(null)
  const [assignedWorkMember, setAssignedWorkMember] = useState(null)
  const [assignedWork, setAssignedWork] = useState({ tasks: [], hearings: [], cases: [] })
  const [assignedWorkLoading, setAssignedWorkLoading] = useState(false)
  const [assignedWorkError, setAssignedWorkError] = useState('')
  const [pendingStatusChange, setPendingStatusChange] = useState(null)

  useEffect(() => {
    let mounted = true
    fetchLawFirmTeamMembers()
      .then((data) => { if (mounted) setMembers(Array.isArray(data) ? data : []) })
      .catch((err) => { if (mounted) setError(err.message || 'Unable to load team members.') })
      .finally(() => { if (mounted) setLoading(false) })
    return () => { mounted = false }
  }, [])

  const roles = useMemo(() => [...new Set(members.map(roleOf).filter((value) => value !== 'Unassigned'))].sort(), [members])
  const departments = useMemo(() => [...new Set(members.map((member) => valueOf(member.department)).filter(Boolean))].sort(), [members])
  const statuses = useMemo(() => [...new Set(members.map(statusOf))].sort(), [members])
  const visibleMembers = useMemo(() => {
    const query = search.trim().toLowerCase()
    return members.filter((member) => {
      const status = statusOf(member)
      const tab = tabs[activeTab]
      if (tab === 'Lawyers' && roleGroup(member) !== 'Lawyers') return false
      if (tab === 'Staff' && roleGroup(member) !== 'Staff') return false
      if (tab === 'Limited' && !isLimited(member)) return false
      if (tab === 'Inactive' && member.is_active !== false && status.toLowerCase() !== 'inactive') return false
      if (filters.Role && roleOf(member) !== filters.Role) return false
      if (filters.Department && valueOf(member.department) !== filters.Department) return false
      if (filters.Status && status !== filters.Status) return false
      if (!query) return true
      return [memberName(member), member.email, roleOf(member), member.department, member.designation, member.phone, status]
        .some((value) => valueOf(value).toLowerCase().includes(query))
    })
  }, [members, activeTab, filters, search])

  const activeMemberCount = members.filter((member) => member.is_active === true).length
  const limitedMemberCount = members.filter(isLimited).length
  const assignedCaseCount = members.reduce((total, member) => total + (typeof member.cases === 'number' ? member.cases : 0), 0)
  const pendingTaskCount = members.reduce((total, member) => total + (typeof member.tasks === 'number' ? member.tasks : 0), 0)
  const stats = [
    ['Members', members.length, 'Across firm', '—', 'blue', Users],
    ['Active', activeMemberCount, `${limitedMemberCount} limited`, '—', 'teal', ShieldCheck],
    ['Assigned Cases', assignedCaseCount, 'Open workload', '—', 'purple', BriefcaseBusiness],
    ['Pending Tasks', pendingTaskCount, 'Across team', '—', 'orange', ListTodo],
  ]

  const handleMemberAction = async (action, member) => {
    setNotice('')
    setError('')
    if (action === 'View Profile') { setProfileMember(member); return }
    if (action === 'View Assigned Work') { openAssignedWork(member); return }
    if (action === 'Edit Member') { navigate(`/team/new?member=${encodeURIComponent(member.id)}`); return }
    if (action === 'Assign Work') { navigate(`/team/assign-work?member=${encodeURIComponent(member.id)}`); return }
    if (action === 'Manage Role Permissions') { navigate('/team/permissions'); return }
    if (action === 'Deactivate' || action === 'Reactivate') setPendingStatusChange({ member, activate: action === 'Reactivate' })
  }

  const openAssignedWork = async (member) => {
    setAssignedWorkMember(member)
    setAssignedWork({ tasks: [], hearings: [], cases: [] })
    setAssignedWorkError('')
    setAssignedWorkLoading(true)
    const results = await Promise.allSettled([
      fetchTasks({ member: member.id }),
      fetchHearings({ member: member.id }),
      fetchHearingCases({ member: member.id }),
    ])
    setAssignedWork({
      tasks: results[0].status === 'fulfilled' ? results[0].value : [],
      hearings: results[1].status === 'fulfilled' ? results[1].value : [],
      cases: results[2].status === 'fulfilled' ? results[2].value : [],
    })
    if (results.some((result) => result.status === 'rejected')) {
      setAssignedWorkError('Some assigned work could not be loaded. Please refresh and try again.')
    }
    setAssignedWorkLoading(false)
  }

  const confirmStatusChange = async () => {
    const { member, activate } = pendingStatusChange
    setBusyMemberId(member.id)
    setError('')
    setNotice('')
    try {
      if (activate) await updateLawFirmTeamMember(member.id, { is_active: true })
      else await deactivateLawFirmTeamMember(member.id)
      setMembers((current) => current.map((item) => String(item.id) === String(member.id)
        ? { ...item, is_active: activate, status: activate ? (item.is_approved === false ? 'Review' : 'Active') : 'Inactive' }
        : item))
      setNotice(activate ? `${memberName(member)} has been reactivated.` : `${memberName(member)} has been deactivated.`)
      setPendingStatusChange(null)
    } catch (err) {
      setError(err.message || `Unable to ${activate ? 'reactivate' : 'deactivate'} this team member.`)
    } finally {
      setBusyMemberId(null)
    }
  }

  const renderMemberActions = (member) => (
    <ActionMenu
      itemRoutes={{
        'View Profile': '/team',
        'View Assigned Work': '/team',
        'Edit Member': `/team/new?member=${encodeURIComponent(member.id)}`,
        'Assign Work': `/team/assign-work?member=${encodeURIComponent(member.id)}`,
        'Manage Role Permissions': '/team/permissions',
        [member.is_active === false ? 'Reactivate' : 'Deactivate']: '/team',
      }}
      items={[
        'View Profile', 'View Assigned Work', 'Edit Member', 'Assign Work', 'Manage Role Permissions',
        member.is_active === false ? 'Reactivate' : 'Deactivate',
      ]}
      onAction={(action) => handleMemberAction(action, member)}
    />
  )

  const renderMember = (member) => {
    const name = memberName(member)
    const role = roleOf(member)
    const department = member.department || '—'
    const cases = member.cases ?? '—'
    const tasks = member.tasks ?? '—'
    const access = accessOf(member)
    const status = statusOf(member)
    const initials = name.split(/\s+/).filter(Boolean).map((part) => part[0]).join('').slice(0, 2).toUpperCase()
    return { name, role, department, cases, tasks, access, status, initials }
  }

  return (
    <section className="team-page" aria-label="Team and Users workspace">
      <PageHeader
        backLabel="Back to Dashboard"
        backTo="/dashboard"
        eyebrow="Team & Users"
        title="Team & Users"
        description="Manage lawyers, staff, roles, permissions, and workload."
        action={<div className="toolbar-actions"><Link className="secondary-button" to="/team/permissions"><KeyRound size={17} />Permissions</Link><Link className="secondary-button" to="/team/assign-work"><BriefcaseBusiness size={17} />Assign Work</Link><Link className="primary-button" to="/team/new"><UserPlus size={17} />Add Member</Link></div>}
      />

      <section className="cases-stat-grid" aria-label="Team summary">
        {stats.map(([label, value, detail, trend, tone, Icon]) => <article className={`cases-stat cases-stat-${tone}`} key={label}><div className="cases-stat-icon"><Icon aria-hidden="true" size={25} /></div><span className="cases-stat-trend"><TrendingUp aria-hidden="true" size={14} />{trend}</span><p>{label}</p><strong>{value}</strong><small>{detail}</small><Icon aria-hidden="true" className="cases-stat-watermark" size={92} strokeWidth={1.1} /></article>)}
      </section>

      <ContentCard title="Team Directory" description="Search members, roles, access, and workload.">
        {notice && <div className="form-alert form-alert-success" role="status">{notice}</div>}
        {error && <div className="form-alert" role="alert">{error}</div>}
        <Tabs active={activeTab} onChange={setActiveTab} tabs={tabs} />
        <Toolbar
          placeholder="Search member, role, department..."
          searchValue={search}
          onSearchChange={setSearch}
          filterValues={filters}
          onFilterChange={(label, value) => setFilters((current) => ({ ...current, [label]: value }))}
          filters={[
            { label: 'Role', options: roles },
            { label: 'Department', options: departments },
            { label: 'Status', options: statuses },
          ]}
          actions={<ViewToggle onChange={setViewMode} value={viewMode} />}
        />
        <p className="team-results-count" aria-live="polite">Showing {visibleMembers.length} of {members.length} members</p>
        {viewMode === 'list' ? (
          <div className="data-table team-table" aria-label="Team directory table">
            <div className="data-row data-head"><span>Member</span><span>Role</span><span>Department</span><span>Cases</span><span>Tasks</span><span>Access</span><span>Status</span><span>Action</span></div>
            {loading ? <div className="data-row"><span>Loading team members...</span></div> : visibleMembers.length === 0 ? <div className="data-row"><span>{error ? 'Could not load team members.' : 'No team members match these filters.'}</span></div> : visibleMembers.map((member) => {
              const row = renderMember(member)
              return <div className="data-row" key={member.id}><strong className="client-cell"><span className="avatar">{row.initials}</span>{row.name}</strong><span>{row.role}</span><span>{row.department}</span><span>{row.cases}</span><span>{row.tasks}</span><Badge tone="info">{row.access}</Badge><Badge tone={row.status === 'Active' ? 'success' : row.status === 'Inactive' ? 'warning' : 'info'}>{row.status}</Badge>{renderMemberActions(member)}</div>
            })}
          </div>
        ) : (
          <div className="module-grid-view" aria-label="Team directory grid">
            {loading ? <div className="data-table"><div className="data-row"><span>Loading team members...</span></div></div> : visibleMembers.length === 0 ? <div className="data-table"><div className="data-row"><span>{error ? 'Could not load team members.' : 'No team members match these filters.'}</span></div></div> : visibleMembers.map((member) => {
              const row = renderMember(member)
              return <article className="module-grid-card" key={member.id}><div className="module-grid-card-head"><strong className="client-cell"><span className="avatar">{row.initials}</span>{row.name}</strong>{renderMemberActions(member)}</div><div className="module-grid-card-meta"><span><b>Role</b>{row.role}</span><span><b>Department</b>{row.department}</span><span><b>Cases</b>{row.cases}</span><span><b>Tasks</b>{row.tasks}</span><span><b>Access</b><Badge tone="info">{row.access}</Badge></span><span><b>Status</b><Badge tone={row.status === 'Active' ? 'success' : row.status === 'Inactive' ? 'warning' : 'info'}>{row.status}</Badge></span></div></article>
            })}
          </div>
        )}
      </ContentCard>

      <section className="team-lower-grid">
        <ContentCard title="Role Summary" description="Permissions are configured by role."><div className="team-mini-list"><div><span>Lawyers</span><strong>Based on assigned role permissions</strong></div><div><span>Staff</span><strong>Based on assigned role permissions</strong></div><div><span>Permissions</span><strong>Manage access on the Permissions page</strong></div></div></ContentCard>
        <ContentCard title="Workload" description="Quick view before assigning."><div className="team-mini-list">{members.length === 0 ? <div><span>No workload data yet.</span></div> : members.map((member) => <div key={member.id}><span>{memberName(member)}</span><strong>{member.cases ?? '—'} cases / {member.tasks ?? '—'} tasks</strong></div>)}</div></ContentCard>
      </section>

      {profileMember && <div className="action-modal-backdrop" onClick={(event) => event.target === event.currentTarget && setProfileMember(null)} role="presentation"><section className="action-modal team-profile-modal" aria-label={`${memberName(profileMember)} profile`} aria-modal="true" role="dialog"><div className="action-modal-heading"><span className="action-modal-icon"><Users size={21} /></span><div><strong>{memberName(profileMember)}</strong><p>Team member profile</p></div><button aria-label="Close profile" className="icon-button" onClick={() => setProfileMember(null)} type="button"><X size={18} /></button></div><dl className="team-profile-details"><div><dt>Email</dt><dd>{profileMember.email || '—'}</dd></div><div><dt>Phone</dt><dd>{profileMember.phone || '—'}</dd></div><div><dt>Role</dt><dd>{roleOf(profileMember)}</dd></div><div><dt>Designation</dt><dd>{profileMember.designation || '—'}</dd></div><div><dt>Department</dt><dd>{profileMember.department || '—'}</dd></div><div><dt>Reporting manager</dt><dd>{profileMember.reporting_manager_name || '—'}</dd></div><div><dt>Status</dt><dd>{statusOf(profileMember)}</dd></div><div><dt>Access</dt><dd>{accessOf(profileMember)}</dd></div></dl><div className="action-modal-actions"><button className="secondary-button" onClick={() => setProfileMember(null)} type="button">Close</button><button className="primary-button" onClick={() => { const id = profileMember.id; setProfileMember(null); navigate(`/team/new?member=${encodeURIComponent(id)}`) }} type="button">Edit Member</button></div></section></div>}

      {assignedWorkMember && <div className="action-modal-backdrop" onClick={(event) => event.target === event.currentTarget && setAssignedWorkMember(null)} role="presentation"><section className="action-modal team-assigned-work-modal" aria-label={`Work assigned to ${memberName(assignedWorkMember)}`} aria-modal="true" role="dialog"><div className="action-modal-heading"><span className="action-modal-icon"><BriefcaseBusiness size={21} /></span><div><strong>Assigned Work</strong><p>{memberName(assignedWorkMember)} · {roleOf(assignedWorkMember)}</p></div><button aria-label="Close assigned work" className="icon-button" onClick={() => setAssignedWorkMember(null)} type="button"><X size={18} /></button></div>{assignedWorkLoading ? <p className="cases-table-placeholder">Loading this member’s assignments…</p> : <>{assignedWorkError && <p className="form-alert" role="alert">{assignedWorkError}</p>}<div className="team-assigned-work-sections">{[
        ['Tasks & Reminders', assignedWork.tasks, (item) => item.title || item.name || 'Untitled task', (item) => item.due_date || item.due || item.status || '—', (item) => `/calendar/new?task=${encodeURIComponent(item.id)}&mode=view`],
        ['Hearings', assignedWork.hearings, (item) => item.case_title || item.name || item.matter || 'Untitled hearing', (item) => (item.hearing_datetime ? formatPakistanDateTime(item.hearing_datetime) : item.time || item.status || '—'), (item) => `/court-deadlines/${encodeURIComponent(item.id)}`],
        ['Cases', assignedWork.cases, (item) => item.name || item.case_title || `Case ${item.id}`, (item) => item.status || item.matter_status || '—', (item) => `/cases/edit/${encodeURIComponent(item.id)}`],
      ].map(([title, records, getTitle, getDetail, getLink]) => <section className="team-assigned-work-group" key={title}><h3>{title}<span>{records.length}</span></h3>{records.length ? records.map((item) => <Link className="team-assigned-work-item" key={item.id} onClick={() => setAssignedWorkMember(null)} to={getLink(item)}><strong>{getTitle(item)}</strong><small>{getDetail(item)}</small></Link>) : <p>No {title.toLowerCase()} assigned.</p>}</section>)}</div></>}<div className="action-modal-actions"><button className="secondary-button" onClick={() => setAssignedWorkMember(null)} type="button">Close</button></div></section></div>}

      {pendingStatusChange && <div className="action-modal-backdrop" onClick={(event) => event.target === event.currentTarget && setPendingStatusChange(null)} role="presentation"><section className="action-modal" aria-label="Confirm team member status change" aria-modal="true" role="dialog"><div className="action-modal-heading"><span className="action-modal-icon"><ShieldCheck size={21} /></span><div><strong>{pendingStatusChange.activate ? 'Reactivate member?' : 'Deactivate member?'}</strong><p>{pendingStatusChange.activate ? `${memberName(pendingStatusChange.member)} will regain access to the firm account.` : `${memberName(pendingStatusChange.member)} will lose access to the firm account. Their record will be retained.`}</p></div></div><div className="action-modal-actions"><button className="secondary-button" disabled={busyMemberId !== null} onClick={() => setPendingStatusChange(null)} type="button">Cancel</button><button className="primary-button" disabled={busyMemberId !== null} onClick={confirmStatusChange} type="button">{busyMemberId !== null ? <><Loader2 size={16} />Saving...</> : pendingStatusChange.activate ? 'Reactivate' : 'Deactivate'}</button></div></section></div>}
    </section>
  )
}

export default Team
