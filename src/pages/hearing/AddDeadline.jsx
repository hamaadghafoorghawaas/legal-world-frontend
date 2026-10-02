import {
  AlarmClock,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  FileText,
  Loader2,
  Save,
  UserRound,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'
import useCaseOptions from '../../hooks/useCaseOptions'
import useClientOptions from '../../hooks/useClientOptions'
import { createHearingDeadline, fetchHearingLawyers, fetchHearingStaff } from '../../services/hearingService'

const sections = [
  ['deadline-details', 'Deadline Details', AlarmClock],
  ['deadline-case', 'Case Link', FileText],
  ['deadline-assign', 'Assign', UserRound],
  ['deadline-review', 'Review', CheckCircle2],
]

const reviewItems = [
  ['Deadline', 'deadline-details', AlarmClock],
  ['Case', 'deadline-case', FileText],
  ['Assignment', 'deadline-assign', UserRound],
]

const hasValue = (value) => value !== null && value !== undefined && String(value).trim().length > 0

const statusFromFields = (fields) => {
  const filledFields = fields.filter(hasValue).length
  if (filledFields === fields.length) return 'Completed'
  if (filledFields > 0) return 'In progress'
  return 'Not started'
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
          <small className={status === 'Completed' ? 'is-complete' : status === 'In progress' ? 'is-active' : ''}>{status}</small>
          <ChevronDown size={18} />
        </span>
      </button>
      <div className="client-accordion-body" hidden={!isOpen}>{children}</div>
    </section>
  )
}

function AddDeadline() {
  const formRef = useRef(null)
  const navigate = useNavigate()
  const { clients, clientsLoading, clientsError } = useClientOptions()
  const { cases, casesLoading, casesError } = useCaseOptions()
  const [openSection, setOpenSection] = useState('deadline-details')
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [savingError, setSavingError] = useState('')
  const [formValues, setFormValues] = useState({})
  const [selectedClientId, setSelectedClientId] = useState('')
  const [selectedCaseId, setSelectedCaseId] = useState('')
  const [courtForum, setCourtForum] = useState('')
  const [caseNumber, setCaseNumber] = useState('')
  const [responsibleLawyerId, setResponsibleLawyerId] = useState('')
  const [supportStaffId, setSupportStaffId] = useState('')
  const [lawyers, setLawyers] = useState([])
  const [staff, setStaff] = useState([])
  const [teamLoading, setTeamLoading] = useState(true)
  const [teamError, setTeamError] = useState('')

  const availableCases = useMemo(() => cases.filter((caseItem) => (
    !selectedClientId
    || String(caseItem.client?.id || caseItem.client || caseItem.client_id || '') === String(selectedClientId)
  )), [cases, selectedClientId])

  const sectionStatuses = useMemo(() => {
    const statuses = {
      'deadline-details': statusFromFields([
        formValues.deadlineTitle,
        formValues.deadlineType,
        formValues.risk,
        formValues.deadlineDate,
        formValues.reminder,
      ]),
      'deadline-case': statusFromFields([
        selectedClientId,
        selectedCaseId,
        courtForum,
        caseNumber,
        formValues.basisNotes,
      ]),
      'deadline-assign': statusFromFields([
        responsibleLawyerId,
        supportStaffId,
        formValues.createTask,
        formValues.notify,
      ]),
    }
    const reviewStatuses = Object.values(statuses)
    statuses['deadline-review'] = reviewStatuses.every((status) => status === 'Completed')
      ? 'Completed'
      : reviewStatuses.some((status) => status !== 'Not started')
        ? 'In progress'
        : 'Not started'
    return statuses
  }, [caseNumber, courtForum, formValues, responsibleLawyerId, selectedCaseId, selectedClientId, supportStaffId])

  useEffect(() => {
    let active = true
    Promise.all([
      fetchHearingLawyers({ page_size: 200 }),
      fetchHearingStaff({ page_size: 200 }),
    ])
      .then(([lawyerRows, staffRows]) => {
        if (!active) return
        setLawyers(Array.isArray(lawyerRows) ? lawyerRows : [])
        setStaff(Array.isArray(staffRows) ? staffRows : [])
      })
      .catch((error) => {
        if (active) setTeamError(error.message || 'Unable to load team members.')
      })
      .finally(() => {
        if (active) setTeamLoading(false)
      })
    return () => { active = false }
  }, [])

  const handleClientChange = (event) => {
    const clientId = String(event.target.value || '')
    setSelectedClientId(clientId)
    setSelectedCaseId('')
    setCourtForum('')
    setCaseNumber('')
  }

  const handleCaseChange = (event) => {
    const normalizedCaseId = String(event.target.value || '')
    const selectedCase = cases.find((caseItem) => String(caseItem.id) === normalizedCaseId)
    setSelectedCaseId(normalizedCaseId)
    setCourtForum(selectedCase?.court || selectedCase?.court_forum || selectedCase?.forum || '')
    setCaseNumber(selectedCase?.case_number || selectedCase?.case_no || '')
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
    const values = new FormData(formRef.current)

    return {
      client_id: selectedClientId ? Number(selectedClientId) : null,
      case_id: selectedCaseId ? Number(selectedCaseId) : null,
      title: String(values.get('deadlineTitle') || '').trim(),
      deadline_type: String(values.get('deadlineType') || 'Reply filing'),
      risk: String(values.get('risk') || 'Medium'),
      deadline_date: String(values.get('deadlineDate') || '').trim(),
      reminder: String(values.get('reminder') || '7 days before'),
      court_forum: courtForum.trim(),
      case_number: caseNumber.trim(),
      basis_notes: String(values.get('basisNotes') || '').trim(),
      responsible_lawyer: responsibleLawyerId ? Number(responsibleLawyerId) : null,
      support_staff: supportStaffId ? Number(supportStaffId) : null,
      create_task: values.get('createTask') === 'Yes',
      notify_team: values.get('notify') === 'Team' || values.get('notify') === 'Partner also',
      partner_notify: values.get('notify') === 'Partner also',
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
      await createHearingDeadline(toPayload())
      setFlow('success')
    } catch (error) {
      setSavingError(error.message || 'Unable to save deadline.')
      setFlow('idle')
    }
  }

  const resetFlow = () => {
    formRef.current?.reset()
    setSelectedClientId('')
    setSelectedCaseId('')
    setCourtForum('')
    setCaseNumber('')
    setResponsibleLawyerId('')
    setSupportStaffId('')
    setFormValues({})
    setOpenSection('deadline-details')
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
      await createHearingDeadline(toPayload())
      window.setTimeout(() => navigate(leaveTarget ?? '/court-deadlines'), 650)
    } catch (error) {
      setSavingError(error.message || 'Unable to save deadline.')
      setFlow('idle')
    }
  }

  const leaveWithoutSaving = () => {
    navigate(leaveTarget ?? '/court-deadlines')
  }

  const updateFormValue = (event) => {
    const { name, value } = event.target
    if (name === 'client' || name === 'case') return
    if (name) setFormValues((current) => ({ ...current, [name]: value }))
  }

  return (
    <section className="add-case-page add-case-page--clean add-case-entry-page add-case-reference-page hearing-form-page" aria-label="Add deadline workspace">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back local-action-flow" onClick={(event) => requestLeave(event, '/court-deadlines')} to="/court-deadlines"><ArrowLeft size={14} />Back to Hearings</Link>
          <h1>Add Deadline</h1>
          <p>Track limitation, replies, evidence, certified copies, and filing dates.</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="AddDeadline" />
        </div>
      </header>

      <nav className="add-case-progress hearing-form-progress" aria-label="Add deadline progress">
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
        <form aria-label="Add deadline form" className="case-create-form client-short-form" id="add-deadline-form" onInput={updateFormValue} ref={formRef} onSubmit={handleSubmit}>
          {sections.map(([id, title, Icon], index) => (
            <SectionCard
              icon={Icon}
              id={id}
              index={index + 1}
              isOpen={openSection === id}
              key={id}
              onToggle={() => toggleSection(id)}
              status={sectionStatuses[id]}
              title={title}
            >
              {id === 'deadline-details' && (
                <div className="form-grid case-form-grid">
                  <label className="case-wide"><span>Deadline Title *</span><input name="deadlineTitle" placeholder="Appeal limitation / reply filing / evidence submission" required /></label>
                  <label><span>Deadline Type *</span><select defaultValue="" name="deadlineType" required>
                    <option value="" disabled>Select type</option>
                    <option>Appeal limitation</option>
                    <option>Reply filing</option>
                    <option>Evidence submission</option>
                    <option>Certified copy</option>
                    <option>Court fee</option>
                    <option>Notice period</option>
                  </select></label>
                  <label><span>Risk</span><select defaultValue="Medium" name="risk"><option>High</option><option>Medium</option><option>Low</option></select></label>
                  <label><span>Deadline Date *</span><input name="deadlineDate" required type="date" /></label>
                  <label><span>Reminder</span><select defaultValue="7 days before" name="reminder"><option>1 day before</option><option>3 days before</option><option>7 days before</option><option>14 days before</option></select></label>
                </div>
              )}

              {id === 'deadline-case' && (
                <div className="form-grid case-form-grid">
                  <label><span>Client *</span><select disabled={clientsLoading} name="client" onChange={handleClientChange} required value={selectedClientId}>
                    <option value="" disabled>{clientsLoading ? 'Loading clients...' : 'Select client'}</option>
                    {clients.map((client) => <option key={client.id} value={String(client.id)}>{client.name || client.display_name || `Client ${client.id}`}</option>)}
                  </select>{clientsError && <small role="alert">{clientsError}</small>}</label>
                  <label><span>Case *</span><select disabled={casesLoading || !selectedClientId} name="case" onChange={handleCaseChange} required value={selectedCaseId}>
                    <option value="" disabled>{casesLoading ? 'Loading cases...' : !selectedClientId ? 'Select client first' : availableCases.length ? 'Select case' : 'No cases found for this client'}</option>
                    {availableCases.map((caseItem) => <option key={caseItem.id} value={String(caseItem.id)}>{caseItem.name || caseItem.case_title || caseItem.case_number || `Case ${caseItem.id}`}</option>)}
                  </select>{casesError && <small role="alert">{casesError}</small>}</label>
                  <label><span>Court / Forum</span><input name="court" onChange={(event) => setCourtForum(event.target.value)} placeholder="High Court, Tribunal, District Court..." value={courtForum} /></label>
                  <label><span>Case No.</span><input name="caseNo" onChange={(event) => setCaseNumber(event.target.value)} placeholder="CP-148/2026" value={caseNumber} /></label>
                  <label className="case-wide"><span>Basis / Notes</span><textarea name="basisNotes" placeholder="How this deadline was calculated or what must be filed..." /></label>
                </div>
              )}

              {id === 'deadline-assign' && (
                <div className="form-grid case-form-grid">
                  <label><span>Responsible Lawyer *</span><select disabled={teamLoading} name="responsibleLawyer" onChange={(event) => setResponsibleLawyerId(event.target.value)} required value={responsibleLawyerId}><option value="" disabled>{teamLoading ? 'Loading lawyers...' : 'Select lawyer'}</option>{lawyers.map((member) => <option key={member.id} value={String(member.id)}>{member.name || member.full_name || member.email || `Lawyer ${member.id}`}</option>)}</select>{teamError && <small role="alert">{teamError}</small>}</label>
                  <label><span>Support Staff</span><select disabled={teamLoading} name="supportStaff" onChange={(event) => setSupportStaffId(event.target.value)} value={supportStaffId}><option value="">{teamLoading ? 'Loading staff...' : 'Select staff'}</option>{staff.map((member) => <option key={member.id} value={String(member.id)}>{member.name || member.full_name || member.email || `Team member ${member.id}`}</option>)}</select></label>
                  <label><span>Create Task</span><select defaultValue="Yes" name="createTask"><option>Yes</option><option>No</option></select></label>
                  <label><span>Notify</span><select defaultValue="Team" name="notify"><option>Lawyer only</option><option>Team</option><option>Partner also</option></select></label>
                </div>
              )}

              {id === 'deadline-review' && (
                <div className="case-final-checks task-final-checks">
                  {reviewItems.map(([label, sectionId, ReviewIcon]) => (
                    <div key={label}><span><ReviewIcon size={16} /></span><strong>{label}</strong><small>{sectionStatuses[sectionId]}</small></div>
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
          <button className="primary-button local-action-flow" form="add-deadline-form" type="submit">Save Deadline <ArrowRight size={16} /></button>
        </span>
      </footer>

      {savingError && <p className="action-toast" role="alert">{savingError}</p>}

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Deadline action status" aria-modal="true" role="dialog">
            {flow === 'confirm' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon"><CircleHelp size={21} /></span>
                  <div><strong>Save Deadline?</strong><p>Please confirm the deadline information before saving this deadline.</p></div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button>
                  <button className="primary-button local-action-flow" onClick={handleConfirm} type="button">Save Deadline</button>
                </div>
              </>
            )}
            {flow === 'saving' && (
              <div className="action-modal-heading">
                <span className="action-modal-icon is-loading"><Loader2 size={21} /></span>
                <div><strong>Saving Deadline...</strong><p>Please wait while Legal World saves the deadline.</p></div>
                <div className="action-loading-bar"><span /></div>
              </div>
            )}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span>
                  <div><strong>Deadline Saved Successfully</strong><p>The deadline has been added to the calendar and task workflow.</p></div>
                </div>
                <div className="action-modal-actions">
                  <Link className="secondary-button local-action-flow" to="/court-deadlines">Open Deadline</Link>
                  <button className="secondary-button local-action-flow" onClick={resetFlow} type="button">Add Another Deadline</button>
                  <Link className="primary-button local-action-flow" to="/court-deadlines">Go to Deadlines List</Link>
                </div>
              </>
            )}
            {flow === 'leave' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span>
                  <div><strong>Unsaved Deadline Information</strong><p>You have unsaved deadline details.</p></div>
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

export default AddDeadline
