import { AlertTriangle, ArrowLeft, ArrowRight, BriefcaseBusiness, CalendarDays, CheckCircle2, ChevronDown, CircleHelp, ListTodo, Loader2, UserRound } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'
import { showSuccessToast } from '../../utils/appToast'
import { assignWork, fetchAssignWorkOptions, fetchLawFirmTeamMembers } from '../../services/lawFirmService'
import { taskDateRange } from '../../utils/pakistanTime'

const sections = [
  ['assign-member', 'Member', UserRound],
  ['assign-work', 'Work', BriefcaseBusiness],
  ['assign-review', 'Review', CheckCircle2],
]

const initialAssignWorkValues = {
  member: '', priority: 'Normal', type: '', work: '', dueDate: '', reminder: '1 day before', instructions: '',
}

const statusFromFields = (fields) => {
  const filledFields = fields.filter((value) => String(value ?? '').trim()).length
  if (filledFields === fields.length) return 'Completed'
  if (filledFields > 0) return 'In progress'
  return 'Not started'
}

function SectionCard({ id, index, title, status, icon: Icon, isOpen, onToggle, children }) {
  return (
    <section className={`case-card client-accordion add-case-ref-accordion ${isOpen ? 'is-open' : ''}`} id={id}>
      <button aria-expanded={isOpen} className="client-accordion-head" onClick={onToggle} type="button">
        <span className="case-card-title"><span><Icon size={18} /></span><div><h2>{index}. {title}</h2><p>{status}</p></div></span>
        <span className="add-case-section-actions"><small className={status === 'In progress' ? 'is-active' : ''}>{status}</small><ChevronDown size={18} /></span>
      </button>
      {isOpen && <div className="client-accordion-body">{children}</div>}
    </section>
  )
}

function AssignWork() {
  const formRef = useRef(null)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const requestedMember = searchParams.get('member') || ''
  const [members, setMembers] = useState([])
  const [values, setValues] = useState(initialAssignWorkValues)
  const { member, priority, type, work, dueDate, reminder, instructions } = values
  const [optionsByType, setOptionsByType] = useState({})
  const [loadingOptionsType, setLoadingOptionsType] = useState('')
  const [openSection, setOpenSection] = useState('assign-member')
  const [flow, setFlow] = useState('idle')
  const [error, setError] = useState('')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const options = optionsByType[type] || []
  const optionsLoading = loadingOptionsType === type
  const sectionStatuses = useMemo(() => {
    const requiresWorkSelection = ['Task', 'Hearing', 'Case'].includes(type)
    const statuses = {
      'assign-member': statusFromFields([member]),
      'assign-work': statusFromFields([
        type,
        ...(requiresWorkSelection ? [work] : []),
        dueDate,
        instructions,
      ]),
    }
    const assignmentStatuses = Object.values(statuses)
    statuses['assign-review'] = assignmentStatuses.every((status) => status === 'Completed')
      ? 'Completed'
      : assignmentStatuses.some((status) => status !== 'Not started')
        ? 'In progress'
        : 'Not started'
    return statuses
  }, [member, type, work, dueDate, instructions])
  useEffect(() => {
    let active = true
    fetchLawFirmTeamMembers().then((data) => { if (!active) return; const loaded = Array.isArray(data) ? data : []; setMembers(loaded); setValues((current) => ({ ...current, member: current.member || (loaded.some((item) => String(item.id) === String(requestedMember)) ? String(requestedMember) : '') })) }).catch(() => { if (active) setMembers([]) })
    return () => { active = false }
  }, [requestedMember])
  useEffect(() => {
    let active = true
    if (!['Task', 'Hearing', 'Case'].includes(type)) return () => { active = false }
    fetchAssignWorkOptions(type)
      .then((data) => { if (active) setOptionsByType((current) => ({ ...current, [type]: data })) })
      .catch(() => { if (active) setOptionsByType((current) => ({ ...current, [type]: [] })) })
      .finally(() => { if (active) setLoadingOptionsType((current) => current === type ? '' : current) })
    return () => { active = false }
  }, [type])
  const updateField = (field, value) => {
    setValues((current) => ({ ...current, [field]: value, ...(field === 'type' ? { work: '' } : {}) }))
    if (field === 'type') setLoadingOptionsType(['Task', 'Hearing', 'Case'].includes(value) ? value : '')
    setError('')
  }
  const dependentLabel = type === 'Task' ? 'Existing task / reminder' : type === 'Hearing' ? 'Existing hearing' : type === 'Case' ? 'Existing case' : 'Existing case / client'
  const dependentPlaceholder = type === 'Task' ? 'Select existing task / reminder' : type === 'Hearing' ? 'Select existing hearing' : type === 'Case' ? 'Select existing case' : 'Select existing matter'

  const toggleSection = (section) => setOpenSection((current) => (current === section ? '' : section))
  const jumpToSection = (section) => {
    setOpenSection(section)
    window.requestAnimationFrame(() => document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }
  const handleSubmit = (event) => {
    event.preventDefault()
    if (!formRef.current?.reportValidity()) {
      formRef.current?.querySelector(':invalid')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    processAction()
  }
  const hasUnsavedChanges = () => {
    const form = formRef.current
    if (!form) return false
    return Array.from(form.elements).some((field) => {
      if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)) return false
      return field.value !== field.defaultValue
    })
  }
  const requestLeave = () => {}
  const processAction = async () => {
    setFlow('saving'); setError('')
    try { await assignWork({ member_id: Number(member), priority, type, item_id: work ? Number(work) : null, due_date: dueDate || null, reminder, instructions }); showSuccessToast('Work assigned successfully.'); navigate('/team') }
    catch (requestError) { setError(requestError.message || 'Unable to assign work.'); setFlow('idle') }
  }
  const saveAndLeave = () => {
    setFlow('saving')
    window.setTimeout(() => navigate(leaveTarget ?? '/team'), 650)
  }

  return (
    <section className="add-case-page add-case-page--clean add-case-entry-page add-case-reference-page team-form-page" aria-label="Assign work workspace">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back local-action-flow" onClick={(event) => requestLeave(event, '/team')} to="/team"><ArrowLeft size={14} />Back to Team</Link>
          <h1>Assign Work</h1>
          <p>Assign an existing case, task/reminder, or hearing to a team member. This updates the selected record; it does not create another task.</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="AssignWork" />
        </div>
      </header>
      <nav className="add-case-progress team-small-progress" aria-label="Assign work progress">
        {sections.map(([id, title], index) => {
          const status = sectionStatuses[id]
          return <button className={[openSection === id ? 'is-active' : '', status === 'Completed' ? 'is-complete' : ''].filter(Boolean).join(' ')} key={id} onClick={() => jumpToSection(id)} type="button">
            <span>{status === 'Completed' ? <CheckCircle2 size={14} /> : index + 1}</span>
            <strong>{title}</strong>
            <small>{status}</small>
          </button>
        })}
      </nav>
      <section className="case-create-shell">
        <form aria-label="Assign work form" className="case-create-form client-short-form" id="assign-work-form" ref={formRef} onSubmit={handleSubmit}>
          {sections.map(([id, title, Icon], index) => (
            <SectionCard icon={Icon} id={id} index={index + 1} isOpen={openSection === id} key={id} onToggle={() => toggleSection(id)} status={sectionStatuses[id]} title={title}>
              {id === 'assign-member' && (
                <div className="form-grid case-form-grid">
                  <label><span>Member *</span><select name="member" onChange={(event) => updateField('member', event.target.value)} required value={member}><option value="" disabled>Select member</option>{members.map((item) => <option key={item.id} value={item.id}>{item.name ?? item.email}</option>)}</select></label>
                  <label><span>Priority</span><select value={priority} onChange={(event) => updateField('priority', event.target.value)}><option>Urgent</option><option>High</option><option>Normal</option><option>Low</option></select></label>
                </div>
              )}
              {id === 'assign-work' && (
                <div className="form-grid case-form-grid">
                  <label><span>Existing work type *</span><select name="type" onChange={(event) => updateField('type', event.target.value)} required value={type}><option value="" disabled>Select work type</option><option>Case</option><option>Task</option><option>Hearing</option><option>Document review</option><option>Billing follow-up</option></select></label>
                  <label><span>{dependentLabel}{['Task', 'Hearing', 'Case'].includes(type) ? ' *' : ''}</span><select name="work" disabled={!['Task', 'Hearing', 'Case'].includes(type)} onChange={(event) => updateField('work', event.target.value)} required={['Task', 'Hearing', 'Case'].includes(type)} value={work}><option value="" disabled>{optionsLoading ? 'Loading…' : options.length ? dependentPlaceholder : type ? 'No existing items found' : dependentPlaceholder}</option>{options.map((item) => <option key={item.id} value={item.id}>{item.name ?? item.title ?? item.case_title ?? item.matter}</option>)}</select></label>
                  <label><span>Due Date</span><input {...taskDateRange()} type="date" value={dueDate} onChange={(event) => updateField('dueDate', event.target.value)} /></label>
                  <label><span>Reminder</span><select value={reminder} onChange={(event) => updateField('reminder', event.target.value)}><option>Same day</option><option>1 day before</option><option>3 days before</option></select></label>
                  <label className="case-wide"><span>Instructions</span><textarea placeholder="Short instructions for the team member..." value={instructions} onChange={(event) => updateField('instructions', event.target.value)} /></label>
                </div>
              )}
              {id === 'assign-review' && (
                <div className="briefcase-simple-review">
                  <div><strong><ListTodo size={16} />Work</strong><span>{type ? (options.find((item) => String(item.id) === String(work))?.name ?? options.find((item) => String(item.id) === String(work))?.title ?? type) : 'Not selected'}</span></div>
                  <div><strong><UserRound size={16} />Member</strong><span>{members.find((item) => String(item.id) === String(member))?.name ?? members.find((item) => String(item.id) === String(member))?.email ?? 'Not assigned'}</span></div>
                  <div><strong><CalendarDays size={16} />Due</strong><span>{dueDate || 'Not set'}</span></div>
                  <div><strong>Status</strong><span>{sectionStatuses['assign-work'] === 'Completed' ? 'Ready to assign' : 'Complete work details'}</span></div>
                </div>
              )}
            </SectionCard>
          ))}
        </form>
      </section>
      <footer className="client-sticky-footer add-case-reference-footer">
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/team')} to="/team"><ArrowLeft size={15} />Back</Link>
        <span>
          <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/team')} to="/team">Cancel</Link>
          <button className="primary-button local-action-flow" form="assign-work-form" type="submit">Assign Work <ArrowRight size={16} /></button>
        </span>
      </footer>
      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation"><section className="action-modal" aria-label="Assign work action status" aria-modal="true" role="dialog">
          {flow === 'confirm' && <><div className="action-modal-heading"><span className="action-modal-icon"><CircleHelp size={21} /></span><div><strong>Update Existing Work?</strong><p>{error || 'This assigns the selected existing record to the member. For tasks, the due date, reminder, priority, and instructions you entered will update that task; no duplicate task will be created.'}</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="primary-button local-action-flow" onClick={processAction} type="button">Assign Existing Work</button></div></>}
          {flow === 'saving' && <div className="action-modal-heading"><span className="action-modal-icon is-loading"><Loader2 size={21} /></span><div><strong>Assigning Work...</strong><p>Please wait while Legal World assigns the work.</p></div><div className="action-loading-bar"><span /></div></div>}
          {flow === 'success' && <><div className="action-modal-heading"><span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span><div><strong>Existing Work Assigned</strong><p>The selected record was updated for {members.find((item) => String(item.id) === String(member))?.name || members.find((item) => String(item.id) === String(member))?.email || 'the selected team member'}.</p></div></div><div className="action-modal-actions">{type === 'Task' && work && <Link className="primary-button local-action-flow" to={`/calendar/new?task=${encodeURIComponent(work)}&mode=view`}>View Task / Reminder</Link>}<Link className="secondary-button local-action-flow" to="/calendar">Open Tasks & Reminders</Link><button className="secondary-button local-action-flow" onClick={() => { setValues(initialAssignWorkValues); setOpenSection('assign-member'); setFlow('idle') }} type="button">Assign More Work</button></div></>}
          {flow === 'leave' && <><div className="action-modal-heading"><span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span><div><strong>Unsaved Work Assignment</strong><p>You have unsaved work assignment details.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="secondary-button local-action-flow" onClick={() => navigate(leaveTarget ?? '/team')} type="button">Leave Without Saving</button><button className="primary-button local-action-flow" onClick={saveAndLeave} type="button">Save & Leave</button></div></>}
        </section></div>
      )}
    </section>
  )
}

export default AssignWork
