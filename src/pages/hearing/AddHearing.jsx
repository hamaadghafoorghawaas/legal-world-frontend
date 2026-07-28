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
import useClientOptions from '../../hooks/useClientOptions'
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

const initialHearingForm = {
  client: '',
  caseTitle: '',
  court: '',
  city: '',
  caseNo: '',
  judgeBench: '',
  hearingDate: '',
  hearingTime: '',
  purpose: '',
  causeListNo: '',
  hearingNotes: '',
  appearingLawyer: '',
  supportStaff: '',
  reminder: '1 day before',
  preparationStatus: 'Pending',
}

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
  const { clients, clientsLoading, clientsError } = useClientOptions()
  const [openSection, setOpenSection] = useState('hearing-court')
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [savingError, setSavingError] = useState('')
  const [hearingForm, setHearingForm] = useState(initialHearingForm)

  const updateHearingInput = (event) => {
    const { name, value } = event.target
    setHearingForm((current) => ({ ...current, [name]: value }))
  }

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
    const hearingDate = hearingForm.hearingDate.trim()
    const hearingTime = hearingForm.hearingTime.trim() || '09:00'

    return {
      client: Number(hearingForm.client),
      case_title: hearingForm.caseTitle.trim(),
      court_forum: hearingForm.court.trim(),
      case_number: hearingForm.caseNo.trim(),
      city: hearingForm.city.trim(),
      judge_bench_officer: hearingForm.judgeBench.trim(),
      hearing_datetime: hearingDate ? `${hearingDate}T${hearingTime}:00` : '',
      purpose: hearingForm.purpose || 'Notice',
      notes: hearingForm.hearingNotes.trim(),
      cause_list_no: hearingForm.causeListNo.trim(),
      reminder: hearingForm.reminder || '1 day before',
      preparation_status: hearingForm.preparationStatus || 'Pending',
    }
  }

  const getMissingRequiredSection = () => {
    if (!hearingForm.client || !hearingForm.caseTitle || !hearingForm.court) return 'hearing-court'
    if (!hearingForm.hearingDate || !hearingForm.purpose) return 'hearing-date'
    if (!hearingForm.appearingLawyer) return 'hearing-team'
    return ''
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    setSavingError('')

    const missingSection = getMissingRequiredSection()
    if (missingSection) {
      jumpToSection(missingSection)
      window.requestAnimationFrame(() => formRef.current?.reportValidity())
      return
    }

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
    setHearingForm(initialHearingForm)
    setOpenSection('hearing-court')
    setFlow('idle')
  }

  const hasUnsavedChanges = () => {
    return Object.entries(initialHearingForm).some(([key, value]) => hearingForm[key] !== value)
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
                  <label><span>Client *</span><select disabled={clientsLoading} name="client" onChange={updateHearingInput} required value={hearingForm.client}>
                    <option value="" disabled>{clientsLoading ? 'Loading clients...' : 'Select client'}</option>
                    {clients.map((client) => <option key={client.id} value={String(client.id)}>{client.name || client.display_name || `Client ${client.id}`}</option>)}
                  </select>{clientsError && <small role="alert">{clientsError}</small>}</label>
                  <label><span>Case *</span><select name="caseTitle" onChange={updateHearingInput} required value={hearingForm.caseTitle}>
                    <option value="" disabled>Select case</option>
                    <option>Khan v Federation</option>
                    <option>Estate of Rahman</option>
                    <option>John Doe v Police</option>
                  </select></label>
                  <label><span>Court *</span><select name="court" onChange={updateHearingInput} required value={hearingForm.court}>
                    <option value="" disabled>Select court</option>
                    <option>Supreme Court of Pakistan</option>
                    <option>Sindh High Court</option>
                    <option>Lahore High Court</option>
                    <option>District & Sessions Court</option>
                    <option>Family Court</option>
                    <option>Banking Court</option>
                    <option>Labor Court</option>
                  </select></label>
                  <label><span>City</span><input name="city" onChange={updateHearingInput} placeholder="Karachi, Lahore, Islamabad..." value={hearingForm.city} /></label>
                  <label><span>Case No.</span><input name="caseNo" onChange={updateHearingInput} placeholder="CP-148/2026" value={hearingForm.caseNo} /></label>
                  <label><span>Judge / Bench</span><input name="judgeBench" onChange={updateHearingInput} placeholder="Judge, bench, or court room" value={hearingForm.judgeBench} /></label>
                </div>
              )}

              {id === 'hearing-date' && (
                <div className="form-grid case-form-grid">
                  <label><span>Hearing Date *</span><input name="hearingDate" onChange={updateHearingInput} required type="date" value={hearingForm.hearingDate} /></label>
                  <label><span>Time</span><input name="hearingTime" onChange={updateHearingInput} type="time" value={hearingForm.hearingTime} /></label>
                  <label><span>Purpose *</span><select name="purpose" onChange={updateHearingInput} required value={hearingForm.purpose}>
                    <option value="" disabled>Select purpose</option>
                    <option>Notice</option>
                    <option>Arguments</option>
                    <option>Evidence</option>
                    <option>Order</option>
                    <option>Bail</option>
                    <option>Reconciliation</option>
                    <option>Adjournment</option>
                  </select></label>
                  <label><span>Cause List No.</span><input name="causeListNo" onChange={updateHearingInput} placeholder="Optional" value={hearingForm.causeListNo} /></label>
                  <label className="case-wide"><span>Hearing Notes</span><textarea name="hearingNotes" onChange={updateHearingInput} placeholder="What should the lawyer prepare or carry?" value={hearingForm.hearingNotes} /></label>
                </div>
              )}

              {id === 'hearing-team' && (
                <div className="form-grid case-form-grid">
                  <label><span>Appearing Lawyer *</span><select name="appearingLawyer" onChange={updateHearingInput} required value={hearingForm.appearingLawyer}>
                    <option value="" disabled>Select lawyer</option>
                    <option>Adv. Ahmad Khan</option>
                    <option>Sara Malik</option>
                    <option>Omar Raza</option>
                    <option>Hina Shah</option>
                  </select></label>
                  <label><span>Support Staff</span><select name="supportStaff" onChange={updateHearingInput} value={hearingForm.supportStaff}><option value="" disabled>Select staff</option><option>Clerk</option><option>Paralegal</option><option>Office runner</option></select></label>
                  <label><span>Reminder</span><select name="reminder" onChange={updateHearingInput} value={hearingForm.reminder}><option>Same day</option><option>1 day before</option><option>3 days before</option><option>7 days before</option></select></label>
                  <label><span>Preparation Status</span><select name="preparationStatus" onChange={updateHearingInput} value={hearingForm.preparationStatus}><option>Pending</option><option>Documents ready</option><option>Arguments ready</option><option>Awaiting client</option></select></label>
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
