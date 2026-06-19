import { AlertTriangle, ArrowLeft, ArrowRight, BriefcaseBusiness, CalendarDays, CheckCircle2, ChevronDown, CircleHelp, ListTodo, Loader2, UserRound } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'

const sections = [
  ['assign-member', 'Member', UserRound, 'In progress'],
  ['assign-work', 'Work', BriefcaseBusiness, 'Not started'],
  ['assign-review', 'Review', CheckCircle2, 'Not started'],
]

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
  const [openSection, setOpenSection] = useState('assign-member')
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)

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
    setFlow('confirm')
  }
  const hasUnsavedChanges = () => {
    const form = formRef.current
    if (!form) return false
    return Array.from(form.elements).some((field) => {
      if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)) return false
      return field.value !== field.defaultValue
    })
  }
  const requestLeave = (event, target) => {
    if (!hasUnsavedChanges()) return
    event.preventDefault()
    setLeaveTarget(target)
    setFlow('leave')
  }
  const processAction = () => {
    setFlow('saving')
    window.setTimeout(() => setFlow('success'), 750)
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
          <p>Assign cases, tasks, hearings, or document work to a team member.</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="AssignWork" />
        </div>
      </header>
      <nav className="add-case-progress team-small-progress" aria-label="Assign work progress">
        {sections.map(([id, title, , status], index) => (
          <button className={openSection === id ? 'is-active' : ''} key={id} onClick={() => jumpToSection(id)} type="button">
            <span>{status === 'Completed' ? <CheckCircle2 size={14} /> : index + 1}</span>
            <strong>{title}</strong>
            <small>{status}</small>
          </button>
        ))}
      </nav>
      <section className="case-create-shell">
        <form aria-label="Assign work form" className="case-create-form client-short-form" id="assign-work-form" ref={formRef} onSubmit={handleSubmit}>
          {sections.map(([id, title, Icon, status], index) => (
            <SectionCard icon={Icon} id={id} index={index + 1} isOpen={openSection === id} key={id} onToggle={() => toggleSection(id)} status={status} title={title}>
              {id === 'assign-member' && (
                <div className="form-grid case-form-grid">
                  <label><span>Member *</span><select defaultValue="" required><option value="" disabled>Select member</option><option>Sara Malik</option><option>Omar Raza</option><option>Hina Shah</option><option>Farah Ali</option></select></label>
                  <label><span>Priority</span><select defaultValue="Normal"><option>Urgent</option><option>High</option><option>Normal</option><option>Low</option></select></label>
                </div>
              )}
              {id === 'assign-work' && (
                <div className="form-grid case-form-grid">
                  <label><span>Type *</span><select defaultValue="" required><option value="" disabled>Select type</option><option>Case</option><option>Task</option><option>Hearing</option><option>Document review</option><option>Billing follow-up</option></select></label>
                  <label><span>Case / Client</span><select defaultValue=""><option value="" disabled>Select matter</option><option>Khan v Federation</option><option>Apex Textiles</option><option>Estate of Rahman</option></select></label>
                  <label><span>Due Date</span><input type="date" /></label>
                  <label><span>Reminder</span><select defaultValue="1 day before"><option>Same day</option><option>1 day before</option><option>3 days before</option></select></label>
                  <label className="case-wide"><span>Instructions</span><textarea placeholder="Short instructions for the team member..." /></label>
                </div>
              )}
              {id === 'assign-review' && (
                <div className="briefcase-simple-review">
                  <div><strong><ListTodo size={16} />Work</strong><span>Not selected</span></div>
                  <div><strong><UserRound size={16} />Member</strong><span>Not assigned</span></div>
                  <div><strong><CalendarDays size={16} />Due</strong><span>Not set</span></div>
                  <div><strong>Status</strong><span>Ready to assign</span></div>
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
          {flow === 'confirm' && <><div className="action-modal-heading"><span className="action-modal-icon"><CircleHelp size={21} /></span><div><strong>Assign Work?</strong><p>Please confirm the work information before assigning this work.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="primary-button local-action-flow" onClick={processAction} type="button">Assign Work</button></div></>}
          {flow === 'saving' && <div className="action-modal-heading"><span className="action-modal-icon is-loading"><Loader2 size={21} /></span><div><strong>Assigning Work...</strong><p>Please wait while Legal World assigns the work.</p></div><div className="action-loading-bar"><span /></div></div>}
          {flow === 'success' && <><div className="action-modal-heading"><span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span><div><strong>Work Assigned Successfully</strong><p>The work has been assigned to the selected team member.</p></div></div><div className="action-modal-actions"><Link className="secondary-button local-action-flow" to="/team">Open Assignment</Link><button className="secondary-button local-action-flow" onClick={() => { formRef.current?.reset(); setOpenSection('assign-member'); setFlow('idle') }} type="button">Assign More Work</button><Link className="primary-button local-action-flow" to="/team">Go to Team</Link></div></>}
          {flow === 'leave' && <><div className="action-modal-heading"><span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span><div><strong>Unsaved Work Assignment</strong><p>You have unsaved work assignment details.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="secondary-button local-action-flow" onClick={() => navigate(leaveTarget ?? '/team')} type="button">Leave Without Saving</button><button className="primary-button local-action-flow" onClick={saveAndLeave} type="button">Save & Leave</button></div></>}
        </section></div>
      )}
    </section>
  )
}

export default AssignWork
