import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  ClipboardCheck,
  FileCheck2,
  FileText,
  Loader2,
  Save,
  Stamp,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'

const checklistItems = [
  'Petition / application',
  'Vakalatnama',
  'Affidavit',
  'CNIC / authority letter',
  'Annexures indexed',
  'Court fee',
  'Copies set',
  'Limitation checked',
]

const sections = [
  ['filing-matter', 'Matter', ClipboardCheck, 'In progress'],
  ['filing-type', 'Filing Type', FileText, 'Not started'],
  ['filing-checklist', 'Checklist', FileCheck2, 'Not started'],
  ['filing-copies', 'Copies & Fee', Stamp, 'Not started'],
  ['filing-review', 'Review', CheckCircle2, 'Not started'],
]

const reviewItems = [
  ['Matter', 'Not selected', ClipboardCheck],
  ['Filing', 'Not selected', FileText],
  ['Checklist', '3 of 8 checked', FileCheck2],
  ['Status', 'Preparing', Stamp],
]

function SectionCard({ id, index, title, status, icon: Icon, isOpen, onToggle, children }) {
  return (
    <section className={`case-card client-accordion add-case-ref-accordion ${isOpen ? 'is-open' : ''}`} id={id}>
      <button aria-expanded={isOpen} className="client-accordion-head" onClick={onToggle} type="button">
        <span className="case-card-title">
          <span><Icon size={18} /></span>
          <div><h2>{index}. {title}</h2><p>{status}</p></div>
        </span>
        <span className="add-case-section-actions">
          <small className={status === 'In progress' ? 'is-active' : ''}>{status}</small>
          <ChevronDown size={18} />
        </span>
      </button>
      {isOpen && <div className="client-accordion-body">{children}</div>}
    </section>
  )
}

function FilingChecklist() {
  const formRef = useRef(null)
  const navigate = useNavigate()
  const [openSection, setOpenSection] = useState('filing-matter')
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)

  const toggleSection = (section) => {
    setOpenSection((current) => (current === section ? '' : section))
  }

  const jumpToSection = (section) => {
    setOpenSection(section)
    window.requestAnimationFrame(() => {
      document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  const scrollToFirstError = () => {
    const firstInvalid = formRef.current?.querySelector(':invalid')
    firstInvalid?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const handleSubmit = (event) => {
    event.preventDefault()

    if (!formRef.current?.reportValidity()) {
      scrollToFirstError()
      return
    }

    setFlow('confirm')
  }

  const handleConfirm = () => {
    setFlow('saving')
    window.setTimeout(() => setFlow('success'), 750)
  }

  const resetFlow = () => {
    formRef.current?.reset()
    setOpenSection('filing-matter')
    setFlow('idle')
  }

  const hasUnsavedChanges = () => {
    const form = formRef.current
    if (!form) return false

    return Array.from(form.elements).some((field) => {
      if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)) return false
      if (field.type === 'file') return field.files.length > 0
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

  const saveAndLeave = () => {
    setFlow('saving')
    window.setTimeout(() => navigate(leaveTarget ?? '/court-deadlines'), 650)
  }

  const leaveWithoutSaving = () => {
    navigate(leaveTarget ?? '/court-deadlines')
  }

  return (
    <section className="add-case-page add-case-page--clean add-case-entry-page add-case-reference-page hearing-form-page" aria-label="Filing checklist workspace">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back local-action-flow" onClick={(event) => requestLeave(event, '/court-deadlines')} to="/court-deadlines"><ArrowLeft size={14} />Back to Hearings</Link>
          <h1>Filing Checklist</h1>
          <p>Prepare court filing items before diary, scrutiny, or e-filing.</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="FilingChecklist" />
        </div>
      </header>

      <nav className="add-case-progress filing-form-progress" aria-label="Filing checklist progress">
        {sections.map(([id, title, , status], index) => (
          <button className={openSection === id ? 'is-active' : ''} key={id} onClick={() => jumpToSection(id)} type="button">
            <span>{status === 'Completed' ? <CheckCircle2 size={14} /> : index + 1}</span>
            <strong>{title}</strong>
            <small>{status}</small>
          </button>
        ))}
      </nav>

      <section className="case-create-shell">
        <form aria-label="Filing checklist form" className="case-create-form client-short-form" id="filing-checklist-form" ref={formRef} onSubmit={handleSubmit}>
          {sections.map(([id, title, Icon, status], index) => (
            <SectionCard
              icon={Icon}
              id={id}
              index={index + 1}
              isOpen={openSection === id}
              key={id}
              onToggle={() => toggleSection(id)}
              status={status}
              title={title}
            >
              {id === 'filing-matter' && (
                <div className="form-grid case-form-grid">
                  <label><span>Client *</span><select defaultValue="" required><option value="" disabled>Select client</option><option>Ahmed Khan</option><option>Apex Textiles</option><option>Rahman Family</option></select></label>
                  <label><span>Case *</span><select defaultValue="" required><option value="" disabled>Select case</option><option>Khan v Federation</option><option>Apex Textiles Advisory</option><option>Estate of Rahman</option></select></label>
                  <label><span>Court / Forum *</span><select defaultValue="" required><option value="" disabled>Select court</option><option>Supreme Court of Pakistan</option><option>Sindh High Court</option><option>Lahore High Court</option><option>Islamabad High Court</option><option>District Court</option><option>Sessions Court</option><option>Tribunal</option></select></label>
                  <label><span>City</span><input placeholder="Karachi, Lahore, Islamabad..." /></label>
                </div>
              )}

              {id === 'filing-type' && (
                <div className="form-grid case-form-grid">
                  <label><span>Document Type *</span><select defaultValue="" required><option value="" disabled>Select type</option><option>Constitutional petition</option><option>Civil suit</option><option>Bail application</option><option>Written statement</option><option>Appeal</option><option>Revision</option><option>Application / CMA</option></select></label>
                  <label><span>Filing Mode</span><select defaultValue="Physical"><option>Physical</option><option>E-filing</option><option>Both</option></select></label>
                  <label><span>Expected Filing Date</span><input type="date" /></label>
                  <label><span>Diary / Filing No.</span><input placeholder="Add after filing" /></label>
                  <label className="case-wide"><span>Short Note</span><textarea placeholder="Urgency, relief, defects, or filing counter note..." /></label>
                </div>
              )}

              {id === 'filing-checklist' && (
                <div className="filing-check-grid">
                  {checklistItems.map((item, index) => (
                    <label className="filing-check-item" key={item}>
                      <input defaultChecked={index < 3} type="checkbox" />
                      <span>{item}</span>
                    </label>
                  ))}
                </div>
              )}

              {id === 'filing-copies' && (
                <div className="form-grid case-form-grid">
                  <label><span>Sets Required</span><input min="1" placeholder="4" type="number" /></label>
                  <label><span>Court Fee</span><input placeholder="PKR amount / exempt" /></label>
                  <label><span>Prepared By</span><select defaultValue=""><option value="" disabled>Select person</option><option>Adv. Ahmad Khan</option><option>Clerk</option><option>Paralegal</option></select></label>
                  <label><span>Status</span><select defaultValue="Preparing"><option>Preparing</option><option>Ready for filing</option><option>Filed</option><option>Defect raised</option></select></label>
                </div>
              )}

              {id === 'filing-review' && (
                <div className="case-final-checks task-final-checks filing-review">
                  {reviewItems.map(([label, statusText, ReviewIcon]) => (
                    <div key={label}><span><ReviewIcon size={16} /></span><strong>{label}</strong><small>{statusText}</small></div>
                  ))}
                </div>
              )}
            </SectionCard>
          ))}
        </form>
      </section>

      <footer className="client-sticky-footer add-case-reference-footer">
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/court-deadlines')} to="/court-deadlines"><ArrowLeft size={15} />Back</Link>
        <span>
          <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/court-deadlines')} to="/court-deadlines">Cancel</Link>
          <button className="secondary-button" type="button"><Save size={16} />Save Draft</button>
          <button className="primary-button local-action-flow" form="filing-checklist-form" type="submit">Mark Ready <ArrowRight size={16} /></button>
        </span>
      </footer>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Filing checklist action status" aria-modal="true" role="dialog">
            {flow === 'confirm' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon"><CircleHelp size={21} /></span>
                  <div><strong>Mark Filing Ready?</strong><p>Please confirm the filing checklist before marking it ready.</p></div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button>
                  <button className="primary-button local-action-flow" onClick={handleConfirm} type="button">Mark Ready</button>
                </div>
              </>
            )}
            {flow === 'saving' && (
              <div className="action-modal-heading">
                <span className="action-modal-icon is-loading"><Loader2 size={21} /></span>
                <div><strong>Marking Ready...</strong><p>Please wait while Legal World updates the filing checklist.</p></div>
                <div className="action-loading-bar"><span /></div>
              </div>
            )}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span>
                  <div><strong>Filing Checklist Ready</strong><p>The filing checklist has been saved and marked ready for the next step.</p></div>
                </div>
                <div className="action-modal-actions">
                  <Link className="secondary-button local-action-flow" to="/court-deadlines/checklist">Open Checklist</Link>
                  <button className="secondary-button local-action-flow" onClick={resetFlow} type="button">Add Another Checklist</button>
                  <Link className="primary-button local-action-flow" to="/court-deadlines">Go to Hearings List</Link>
                </div>
              </>
            )}
            {flow === 'leave' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span>
                  <div><strong>Unsaved Filing Checklist</strong><p>You have unsaved filing checklist details.</p></div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button>
                  <button className="secondary-button local-action-flow" onClick={leaveWithoutSaving} type="button">Leave Without Saving</button>
                  <button className="primary-button local-action-flow" onClick={saveAndLeave} type="button">Save & Leave</button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </section>
  )
}

export default FilingChecklist
