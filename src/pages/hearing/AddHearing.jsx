import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  FileText,
  Gavel,
  Loader2,
  Save,
  UserRound,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'
import { createHearing } from '../../services/hearingService'

const sections = [
  ['hearing-court', 'Court & Case', Gavel, 'In progress'],
  ['hearing-date', 'Date & Purpose', CalendarDays, 'Not started'],
  ['hearing-team', 'Team & Reminder', UserRound, 'Not started'],
  ['hearing-review', 'Review', CheckCircle2, 'Not started'],
]

const reviewItems = [
  ['Court', 'Not selected', Gavel],
  ['Case', 'Not selected', FileText],
  ['Date', 'Not set', CalendarDays],
  ['Lawyer', 'Not assigned', UserRound],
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

function AddHearing() {
  const formRef = useRef(null)
  const navigate = useNavigate()
  const [openSection, setOpenSection] = useState('hearing-court')
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [savingError, setSavingError] = useState('')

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

  const toPayload = () => {
    const values = new FormData(formRef.current)
    const hearingDate = String(values.get('hearingDate') || '').trim()
    const hearingTime = String(values.get('hearingTime') || '').trim() || '09:00'

    return {
      case_title: String(values.get('caseTitle') || '').trim(),
      court_forum: String(values.get('court') || '').trim(),
      case_number: String(values.get('caseNo') || '').trim(),
      city: String(values.get('city') || '').trim(),
      judge_bench_officer: String(values.get('judgeBench') || '').trim(),
      hearing_datetime: hearingDate ? `${hearingDate}T${hearingTime}:00` : '',
      purpose: String(values.get('purpose') || 'Notice'),
      notes: String(values.get('hearingNotes') || '').trim(),
      cause_list_no: String(values.get('causeListNo') || '').trim(),
      reminder: String(values.get('reminder') || '1 day before'),
      preparation_status: String(values.get('preparationStatus') || 'Pending'),
    }
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    setSavingError('')

    if (!formRef.current?.reportValidity()) {
      scrollToFirstError()
      return
    }

    setFlow('confirm')
  }

  const handleConfirm = async () => {
    if (!formRef.current) return

    setFlow('saving')
    try {
      await createHearing(toPayload())
      setFlow('success')
    } catch (error) {
      setSavingError(error.message || 'Unable to save hearing.')
      setFlow('idle')
    }
  }

  const resetFlow = () => {
    formRef.current?.reset()
    setOpenSection('hearing-court')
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

  const saveAndLeave = async () => {
    setFlow('saving')
    try {
      await createHearing(toPayload())
      window.setTimeout(() => navigate(leaveTarget ?? '/court-deadlines'), 650)
    } catch (error) {
      setSavingError(error.message || 'Unable to save hearing.')
      setFlow('idle')
    }
  }

  const leaveWithoutSaving = () => {
    navigate(leaveTarget ?? '/court-deadlines')
  }

  return (
    <section className="add-case-page add-case-page--clean add-case-entry-page add-case-reference-page hearing-form-page" aria-label="Add hearing workspace">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back local-action-flow" onClick={(event) => requestLeave(event, '/court-deadlines')} to="/court-deadlines"><ArrowLeft size={14} />Back to Hearings</Link>
          <h1>Add Hearing</h1>
          <p>Add a court date with case, lawyer, court, reminder, and preparation notes.</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="AddHearing" />
        </div>
      </header>

      <nav className="add-case-progress hearing-form-progress" aria-label="Add hearing progress">
        {sections.map(([id, title, , status], index) => (
          <button className={openSection === id ? 'is-active' : ''} key={id} onClick={() => jumpToSection(id)} type="button">
            <span>{status === 'Completed' ? <CheckCircle2 size={14} /> : index + 1}</span>
            <strong>{title}</strong>
            <small>{status}</small>
          </button>
        ))}
      </nav>

      <section className="case-create-shell">
        <form aria-label="Add hearing form" className="case-create-form client-short-form" id="add-hearing-form" ref={formRef} onSubmit={handleSubmit}>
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
              {id === 'hearing-court' && (
                <div className="form-grid case-form-grid">
                  <label><span>Client *</span><select defaultValue="" name="client" required>
                    <option value="" disabled>Select client</option>
                    <option>Ahmed Khan</option>
                    <option>Apex Textiles</option>
                    <option>Rahman Family</option>
                  </select></label>
                  <label><span>Case *</span><select defaultValue="" name="caseTitle" required>
                    <option value="" disabled>Select case</option>
                    <option>Khan v Federation</option>
                    <option>Estate of Rahman</option>
                    <option>John Doe v Police</option>
                  </select></label>
                  <label><span>Court *</span><select defaultValue="" name="court" required>
                    <option value="" disabled>Select court</option>
                    <option>Supreme Court of Pakistan</option>
                    <option>Sindh High Court</option>
                    <option>Lahore High Court</option>
                    <option>District & Sessions Court</option>
                    <option>Family Court</option>
                    <option>Banking Court</option>
                    <option>Labor Court</option>
                  </select></label>
                  <label><span>City</span><input name="city" placeholder="Karachi, Lahore, Islamabad..." /></label>
                  <label><span>Case No.</span><input name="caseNo" placeholder="CP-148/2026" /></label>
                  <label><span>Judge / Bench</span><input name="judgeBench" placeholder="Judge, bench, or court room" /></label>
                </div>
              )}

              {id === 'hearing-date' && (
                <div className="form-grid case-form-grid">
                  <label><span>Hearing Date *</span><input name="hearingDate" required type="date" /></label>
                  <label><span>Time</span><input name="hearingTime" type="time" /></label>
                  <label><span>Purpose *</span><select defaultValue="" name="purpose" required>
                    <option value="" disabled>Select purpose</option>
                    <option>Notice</option>
                    <option>Arguments</option>
                    <option>Evidence</option>
                    <option>Order</option>
                    <option>Bail</option>
                    <option>Reconciliation</option>
                    <option>Adjournment</option>
                  </select></label>
                  <label><span>Cause List No.</span><input name="causeListNo" placeholder="Optional" /></label>
                  <label className="case-wide"><span>Hearing Notes</span><textarea name="hearingNotes" placeholder="What should the lawyer prepare or carry?" /></label>
                </div>
              )}

              {id === 'hearing-team' && (
                <div className="form-grid case-form-grid">
                  <label><span>Appearing Lawyer *</span><select defaultValue="" name="appearingLawyer" required>
                    <option value="" disabled>Select lawyer</option>
                    <option>Adv. Ahmad Khan</option>
                    <option>Sara Malik</option>
                    <option>Omar Raza</option>
                    <option>Hina Shah</option>
                  </select></label>
                  <label><span>Support Staff</span><select defaultValue=""><option value="" disabled>Select staff</option><option>Clerk</option><option>Paralegal</option><option>Office runner</option></select></label>
                  <label><span>Reminder</span><select defaultValue="1 day before" name="reminder"><option>Same day</option><option>1 day before</option><option>3 days before</option><option>7 days before</option></select></label>
                  <label><span>Preparation Status</span><select defaultValue="Pending" name="preparationStatus"><option>Pending</option><option>Documents ready</option><option>Arguments ready</option><option>Awaiting client</option></select></label>
                </div>
              )}

              {id === 'hearing-review' && (
                <div className="case-final-checks task-final-checks">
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
          <button className="primary-button local-action-flow" form="add-hearing-form" type="submit"><FileText size={16} />Save Hearing</button>
        </span>
      </footer>

      {savingError && <p className="action-toast" role="alert">{savingError}</p>}

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Hearing action status" aria-modal="true" role="dialog">
            {flow === 'confirm' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon"><CircleHelp size={21} /></span>
                  <div><strong>Save Hearing?</strong><p>Please confirm the hearing information before saving this hearing.</p></div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button>
                  <button className="primary-button local-action-flow" onClick={handleConfirm} type="button">Save Hearing</button>
                </div>
              </>
            )}
            {flow === 'saving' && (
              <div className="action-modal-heading">
                <span className="action-modal-icon is-loading"><Loader2 size={21} /></span>
                <div><strong>Saving Hearing...</strong><p>Please wait while Legal World saves the hearing.</p></div>
                <div className="action-loading-bar"><span /></div>
              </div>
            )}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span>
                  <div><strong>Hearing Saved Successfully</strong><p>The hearing has been added to the calendar and matter timeline.</p></div>
                </div>
                <div className="action-modal-actions">
                  <Link className="secondary-button local-action-flow" to="/court-deadlines">Open Hearing</Link>
                  <button className="secondary-button local-action-flow" onClick={resetFlow} type="button">Add Another Hearing</button>
                  <Link className="primary-button local-action-flow" to="/court-deadlines">Go to Hearings List</Link>
                </div>
              </>
            )}
            {flow === 'leave' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span>
                  <div><strong>Unsaved Hearing Information</strong><p>You have unsaved hearing details.</p></div>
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

export default AddHearing
