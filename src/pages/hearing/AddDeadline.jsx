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
import { Link, useNavigate, useParams } from 'react-router-dom'
import { showSuccessToast } from '../../utils/appToast'
import WatchGuide from '../../components/WatchGuide'
import useCaseOptions from '../../hooks/useCaseOptions'
import useClientOptions from '../../hooks/useClientOptions'
import { createHearingDeadline, fetchHearingDeadline, fetchHearingLawyers, fetchHearingStaff, updateHearingDeadline } from '../../services/hearingService'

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

const initialFormValues = {
  deadlineTitle: '',
  deadlineType: '',
  risk: 'Medium',
  deadlineDate: '',
  reminder: '7 days before',
  basisNotes: '',
  createTask: 'Yes',
  notify: 'Team',
}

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
  const { id } = useParams()
  const isEditMode = Boolean(id)
  const { clients, clientsLoading, clientsError } = useClientOptions()
  const { cases, casesLoading, casesError } = useCaseOptions()
  const [openSection, setOpenSection] = useState('deadline-details')
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [savingError, setSavingError] = useState('')
  const [detailLoading, setDetailLoading] = useState(Boolean(id))
  const [formValues, setFormValues] = useState(initialFormValues)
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

  useEffect(() => {
    if (!id) return undefined

    let active = true

    fetchHearingDeadline(id)
      .then((data) => {
        if (!active) return
        setFormValues({
          deadlineTitle: data.title || '',
          deadlineType: data.deadline_type || '',
          risk: data.risk || 'Medium',
          deadlineDate: String(data.deadline_date || '').slice(0, 10),
          reminder: data.reminder || '7 days before',
          basisNotes: data.basis_notes || '',
          createTask: data.create_task ? 'Yes' : 'No',
          notify: data.partner_notify ? 'Partner also' : data.notify_team ? 'Team' : 'Lawyer only',
        })
        setSelectedClientId(data.client_id ? String(data.client_id) : '')
        setSelectedCaseId(data.case_id ? String(data.case_id) : '')
        setCourtForum(data.court_forum || '')
        setCaseNumber(data.case_number || '')
        setResponsibleLawyerId(String(data.responsible_lawyer?.id || data.responsible_lawyer || ''))
        setSupportStaffId(String(data.support_staff?.id || data.support_staff || ''))
      })
      .catch((error) => {
        if (active) setSavingError(error.message || 'Unable to load deadline.')
      })
      .finally(() => {
        if (active) setDetailLoading(false)
      })

    return () => { active = false }
  }, [id])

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

  const handleResponsibleLawyerChange = (event) => {
    setResponsibleLawyerId(String(event.target.value || ''))
  }

  const handleSupportStaffChange = (event) => {
    setSupportStaffId(String(event.target.value || ''))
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
    return {
      client_id: selectedClientId ? Number(selectedClientId) : null,
      case_id: selectedCaseId ? Number(selectedCaseId) : null,
      title: formValues.deadlineTitle.trim(),
      deadline_type: formValues.deadlineType || 'Reply filing',
      risk: formValues.risk || 'Medium',
      deadline_date: formValues.deadlineDate,
      reminder: formValues.reminder || '7 days before',
      court_forum: courtForum.trim(),
      case_number: caseNumber.trim(),
      basis_notes: formValues.basisNotes.trim(),
      responsible_lawyer: responsibleLawyerId ? Number(responsibleLawyerId) : null,
      support_staff: supportStaffId ? Number(supportStaffId) : null,
      create_task: formValues.createTask === 'Yes',
      notify_team: formValues.notify === 'Team' || formValues.notify === 'Partner also',
      partner_notify: formValues.notify === 'Partner also',
    }
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    setSavingError('')

    if (!formRef.current?.reportValidity()) {
      scrollToFirstError()
      return
    }

    handleConfirm()
  }

  const handleConfirm = async () => {
    if (!formRef.current) return

    setFlow('saving')
    try {
      if (isEditMode) await updateHearingDeadline(id, toPayload())
      else await createHearingDeadline(toPayload())
      showSuccessToast(`Deadline ${isEditMode ? 'updated' : 'created'} successfully.`)
      navigate('/court-deadlines')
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
    setFormValues(initialFormValues)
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

  const requestLeave = () => {}

  const saveAndLeave = async () => {
    setFlow('saving')
    try {
      if (isEditMode) await updateHearingDeadline(id, toPayload())
      else await createHearingDeadline(toPayload())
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
    if (['client', 'case', 'responsibleLawyer', 'supportStaff'].includes(name)) return
    if (name) setFormValues((current) => ({ ...current, [name]: value }))
  }

  return (
    <section className="add-case-page add-case-page--clean add-case-entry-page add-case-reference-page hearing-form-page" aria-label="Add deadline workspace">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back local-action-flow" onClick={(event) => requestLeave(event, '/court-deadlines')} to="/court-deadlines"><ArrowLeft size={14} />Back to Hearings</Link>
          <h1>{isEditMode ? 'Edit Deadline' : 'Add Deadline'}</h1>
          <p>{isEditMode ? 'Review and update this court deadline.' : 'Track limitation, replies, evidence, certified copies, and filing dates.'}</p>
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
        <form aria-label={isEditMode ? 'Edit deadline form' : 'Add deadline form'} className="case-create-form client-short-form" id="add-deadline-form" ref={formRef} onSubmit={handleSubmit}>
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
                  <label className="case-wide"><span>Deadline Title *</span><input disabled={detailLoading} name="deadlineTitle" onChange={updateFormValue} placeholder="Appeal limitation / reply filing / evidence submission" required value={formValues.deadlineTitle} /></label>
                  <label><span>Deadline Type *</span><select disabled={detailLoading} name="deadlineType" onChange={updateFormValue} required value={formValues.deadlineType}>
                    <option value="" disabled>Select type</option>
                    <option>Appeal limitation</option>
                    <option>Reply filing</option>
                    <option>Evidence submission</option>
                    <option>Certified copy</option>
                    <option>Court fee</option>
                    <option>Notice period</option>
                  </select></label>
                  <label><span>Risk</span><select disabled={detailLoading} name="risk" onChange={updateFormValue} value={formValues.risk}><option>High</option><option>Medium</option><option>Low</option></select></label>
                  <label><span>Deadline Date *</span><input disabled={detailLoading} name="deadlineDate" onChange={updateFormValue} required type="date" value={formValues.deadlineDate} /></label>
                  <label><span>Reminder</span><select disabled={detailLoading} name="reminder" onChange={updateFormValue} value={formValues.reminder}><option>1 day before</option><option>3 days before</option><option>7 days before</option><option>14 days before</option></select></label>
                </div>
              )}

              {id === 'deadline-case' && (
                <div className="form-grid case-form-grid">
                  <label><span>Client *</span><select disabled={clientsLoading || detailLoading} name="client" onChange={handleClientChange} required value={selectedClientId}>
                    <option value="" disabled>{clientsLoading ? 'Loading clients...' : 'Select client'}</option>
                    {clients.map((client) => <option key={client.id} value={String(client.id)}>{client.name || client.display_name || `Client ${client.id}`}</option>)}
                  </select>{clientsError && <small role="alert">{clientsError}</small>}</label>
                  <label><span>Case *</span><select disabled={casesLoading || detailLoading || !selectedClientId} name="case" onChange={handleCaseChange} required value={selectedCaseId}>
                    <option value="" disabled>{casesLoading ? 'Loading cases...' : !selectedClientId ? 'Select client first' : availableCases.length ? 'Select case' : 'No cases found for this client'}</option>
                    {availableCases.map((caseItem) => <option key={caseItem.id} value={String(caseItem.id)}>{caseItem.name || caseItem.case_title || caseItem.case_number || `Case ${caseItem.id}`}</option>)}
                  </select>{casesError && <small role="alert">{casesError}</small>}</label>
                  <label><span>Court / Forum</span><input disabled={detailLoading} name="court" onChange={(event) => setCourtForum(event.target.value)} placeholder="High Court, Tribunal, District Court..." value={courtForum} /></label>
                  <label><span>Case No.</span><input disabled={detailLoading} name="caseNo" onChange={(event) => setCaseNumber(event.target.value)} placeholder="CP-148/2026" value={caseNumber} /></label>
                  <label className="case-wide"><span>Basis / Notes</span><textarea disabled={detailLoading} name="basisNotes" onChange={updateFormValue} placeholder="How this deadline was calculated or what must be filed..." value={formValues.basisNotes} /></label>
                </div>
              )}

              {id === 'deadline-assign' && (
                <div className="form-grid case-form-grid">
                  <label><span>Responsible Lawyer *</span><select disabled={teamLoading || detailLoading} name="responsibleLawyer" onChange={handleResponsibleLawyerChange} required value={responsibleLawyerId}><option value="" disabled>{teamLoading ? 'Loading lawyers...' : 'Select lawyer'}</option>{lawyers.map((member) => <option key={member.id} value={String(member.id)}>{member.name || member.full_name || member.email || `Lawyer ${member.id}`}</option>)}</select>{teamError && <small role="alert">{teamError}</small>}</label>
                  <label><span>Support Staff</span><select disabled={teamLoading || detailLoading} name="supportStaff" onChange={handleSupportStaffChange} value={supportStaffId}><option value="">{teamLoading ? 'Loading staff...' : 'Select staff'}</option>{staff.map((member) => <option key={member.id} value={String(member.id)}>{member.name || member.full_name || member.email || `Team member ${member.id}`}</option>)}</select></label>
                  <label><span>Create Task</span><select disabled={detailLoading} name="createTask" onChange={updateFormValue} value={formValues.createTask}><option>Yes</option><option>No</option></select></label>
                  <label><span>Notify</span><select disabled={detailLoading} name="notify" onChange={updateFormValue} value={formValues.notify}><option>Lawyer only</option><option>Team</option><option>Partner also</option></select></label>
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
          <button className="primary-button local-action-flow" disabled={detailLoading} form="add-deadline-form" type="submit">{isEditMode ? 'Update Deadline' : 'Save Deadline'} <ArrowRight size={16} /></button>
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
                  <div><strong>{isEditMode ? 'Update Deadline?' : 'Save Deadline?'}</strong><p>Please confirm the deadline information before {isEditMode ? 'updating' : 'saving'} this deadline.</p></div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button>
                  <button className="primary-button local-action-flow" onClick={handleConfirm} type="button">{isEditMode ? 'Update Deadline' : 'Save Deadline'}</button>
                </div>
              </>
            )}
            {flow === 'saving' && (
              <div className="action-modal-heading">
                <span className="action-modal-icon is-loading"><Loader2 size={21} /></span>
                <div><strong>{isEditMode ? 'Updating' : 'Saving'} Deadline...</strong><p>Please wait while Legal World {isEditMode ? 'updates' : 'saves'} the deadline.</p></div>
                <div className="action-loading-bar"><span /></div>
              </div>
            )}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span>
                  <div><strong>Deadline {isEditMode ? 'Updated' : 'Saved'} Successfully</strong><p>The deadline has been {isEditMode ? 'updated' : 'added to the calendar and task workflow'}.</p></div>
                </div>
                <div className="action-modal-actions">
                  <Link className="secondary-button local-action-flow" to="/court-deadlines">Open Deadline</Link>
                  {!isEditMode && <button className="secondary-button local-action-flow" onClick={resetFlow} type="button">Add Another Deadline</button>}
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
