import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, ChevronDown, CircleHelp, KeyRound, Loader2, Save, ShieldCheck, UserPlus } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'

const permissions = ['Cases', 'Clients', 'Documents', 'Billing', 'Hearings', 'Tasks', 'Ask Lex AI', 'Firm Reports']

const sections = [
  ['member-details', 'Member Details', UserPlus, 'In progress'],
  ['member-role', 'Role', ShieldCheck, 'Not started'],
  ['member-permissions', 'Permissions', KeyRound, 'Not started'],
  ['member-review', 'Review', CheckCircle2, 'Not started'],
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

function AddMember() {
  const formRef = useRef(null)
  const navigate = useNavigate()
  const [openSection, setOpenSection] = useState('member-details')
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
  const processAction = () => {
    setFlow('saving')
    window.setTimeout(() => setFlow('success'), 750)
  }
  const saveAndLeave = () => {
    setFlow('saving')
    window.setTimeout(() => navigate(leaveTarget ?? '/team'), 650)
  }

  return (
    <section className="add-case-page add-case-page--clean add-case-entry-page add-case-reference-page team-form-page" aria-label="Add member workspace">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back local-action-flow" onClick={(event) => requestLeave(event, '/team')} to="/team"><ArrowLeft size={14} />Back to Team</Link>
          <h1>Add Member</h1>
          <p>Create a lawyer or staff account with role, access, and first assignments.</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="AddMember" />
        </div>
      </header>

      <nav className="add-case-progress team-form-progress" aria-label="Add member progress">
        {sections.map(([id, title, , status], index) => (
          <button className={openSection === id ? 'is-active' : ''} key={id} onClick={() => jumpToSection(id)} type="button">
            <span>{status === 'Completed' ? <CheckCircle2 size={14} /> : index + 1}</span>
            <strong>{title}</strong>
            <small>{status}</small>
          </button>
        ))}
      </nav>

      <section className="case-create-shell">
        <form aria-label="Add member form" className="case-create-form client-short-form" id="add-member-form" ref={formRef} onSubmit={handleSubmit}>
          {sections.map(([id, title, Icon, status], index) => (
            <SectionCard icon={Icon} id={id} index={index + 1} isOpen={openSection === id} key={id} onToggle={() => toggleSection(id)} status={status} title={title}>
              {id === 'member-details' && (
                <div className="form-grid case-form-grid">
                  <label><span>Full Name *</span><input placeholder="Adv. Ahmad Khan" required /></label>
                  <label><span>Email *</span><input placeholder="name@firm.com" required type="email" /></label>
                  <label><span>Mobile *</span><input placeholder="+92 300 1234567" required /></label>
                  <label><span>CNIC</span><input placeholder="42101-1234567-1" /></label>
                  <label><span>Bar Council No.</span><input placeholder="For lawyers only" /></label>
                  <label><span>Status</span><select defaultValue="Active"><option>Active</option><option>Limited</option><option>Inactive</option></select></label>
                </div>
              )}
              {id === 'member-role' && (
                <div className="form-grid case-form-grid">
                  <label><span>Role *</span><select defaultValue="" required><option value="" disabled>Select role</option><option>Partner</option><option>Senior Associate</option><option>Associate</option><option>Junior Associate</option><option>Paralegal</option><option>Clerk</option><option>Accounts</option></select></label>
                  <label><span>Department</span><select defaultValue=""><option value="" disabled>Select department</option><option>Litigation</option><option>Corporate</option><option>Family</option><option>Criminal</option><option>Labor</option><option>Finance</option></select></label>
                  <label><span>Reporting Partner</span><select defaultValue=""><option value="" disabled>Select partner</option><option>Adv. Ahmad Khan</option><option>Sara Malik</option></select></label>
                  <label><span>Office</span><select defaultValue="Karachi"><option>Karachi</option><option>Lahore</option><option>Islamabad</option><option>Remote</option></select></label>
                </div>
              )}
              {id === 'member-permissions' && (
                <div className="permission-grid team-permission-grid">
                  {permissions.map((permission, index) => (
                    <label key={permission}><input defaultChecked={index < 5} type="checkbox" />{permission}</label>
                  ))}
                </div>
              )}
              {id === 'member-review' && (
                <div className="briefcase-simple-review">
                  <div><strong>Member</strong><span>Not added</span></div>
                  <div><strong>Role</strong><span>Not selected</span></div>
                  <div><strong>Access</strong><span>5 modules</span></div>
                  <div><strong>Invite</strong><span>Email ready</span></div>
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
          <button className="secondary-button" type="button"><Save size={16} />Save Draft</button>
          <button className="primary-button local-action-flow" form="add-member-form" type="submit">Add Member <ArrowRight size={16} /></button>
        </span>
      </footer>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation"><section className="action-modal" aria-label="Add member action status" aria-modal="true" role="dialog">
          {flow === 'confirm' && <><div className="action-modal-heading"><span className="action-modal-icon"><CircleHelp size={21} /></span><div><strong>Add Member?</strong><p>Please confirm the member information before adding this member.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="primary-button local-action-flow" onClick={processAction} type="button">Add Member</button></div></>}
          {flow === 'saving' && <div className="action-modal-heading"><span className="action-modal-icon is-loading"><Loader2 size={21} /></span><div><strong>Adding Member...</strong><p>Please wait while Legal World adds the member.</p></div><div className="action-loading-bar"><span /></div></div>}
          {flow === 'success' && <><div className="action-modal-heading"><span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span><div><strong>Member Added Successfully</strong><p>The member has been created and is ready for work.</p></div></div><div className="action-modal-actions"><Link className="secondary-button local-action-flow" to="/team">Open Member</Link><button className="secondary-button local-action-flow" onClick={() => { formRef.current?.reset(); setOpenSection('member-details'); setFlow('idle') }} type="button">Add Another Member</button><Link className="primary-button local-action-flow" to="/team">Go to Team</Link></div></>}
          {flow === 'leave' && <><div className="action-modal-heading"><span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span><div><strong>Unsaved Member Information</strong><p>You have unsaved member details.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="secondary-button local-action-flow" onClick={() => navigate(leaveTarget ?? '/team')} type="button">Leave Without Saving</button><button className="primary-button local-action-flow" onClick={saveAndLeave} type="button">Save & Leave</button></div></>}
        </section></div>
      )}
    </section>
  )
}

export default AddMember
