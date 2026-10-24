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
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'
import useClientOptions from '../../hooks/useClientOptions'
import { COURT_OPTIONS } from '../../data/courtOptions'
import { isFirmWorkspace } from '../../data/workspaceAccess'
import {
  createHearing,
  fetchHearing,
  fetchHearingCases,
  fetchHearingLawyers,
  fetchHearingStaff,
  updateHearing,
} from '../../services/hearingService'

const getSections = (isLawFirm) => [
  ['hearing-court', 'Court & Case', Gavel],
  ['hearing-date', 'Date & Purpose', CalendarDays],
  ['hearing-team', isLawFirm ? 'Team & Reminder' : 'Reminder', UserRound],
  ['hearing-review', 'Review', CheckCircle2],
]

const hasValue = (value) => value !== null && value !== undefined && String(value).trim().length > 0

const statusFromFields = (fields) => {
  const filledFields = fields.filter(hasValue).length
  if (filledFields === fields.length) return 'Completed'
  if (filledFields > 0) return 'In progress'
  return 'Not started'
}

const courts = COURT_OPTIONS

const purposes = ['Notice', 'Arguments', 'Evidence', 'Order', 'Bail', 'Reconciliation', 'Adjournment']
const reminders = ['Same day', '1 day before', '3 days before', '7 days before']
const preparationStatuses = ['Pending', 'Documents ready', 'Arguments ready', 'Awaiting client']

const initialHearingForm = {
  client: '',
  caseId: '',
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
          <small className={status === 'Completed' ? 'is-complete' : status === 'In progress' ? 'is-active' : ''}>{status}</small>
          <ChevronDown size={18} />
        </span>
      </button>
      {isOpen && <div className="client-accordion-body">{children}</div>}
    </section>
  )
}

function normalizeDate(value) {
  if (!value) return ''
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10)
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10)
}

function normalizeTime(value) {
  if (!value) return ''
  if (/^\d{2}:\d{2}/.test(value)) return value.slice(0, 5)
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(11, 16)
}

function upsertOption(items, nextItem) {
  if (!nextItem?.id) return items
  const existing = items.find((item) => String(item.id) === String(nextItem.id))
  if (existing) {
    return items.map((item) => (String(item.id) === String(nextItem.id) ? { ...item, ...nextItem } : item))
  }
  return [...items, nextItem]
}

function AddHearing() {
  const formRef = useRef(null)
  const navigate = useNavigate()
  const { id } = useParams()
  const isDetailMode = Boolean(id)
  const isLawFirm = isFirmWorkspace()
  const sections = getSections(isLawFirm)
  const { clients, clientsLoading, clientsError } = useClientOptions()
  const [openSection, setOpenSection] = useState('hearing-court')
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [savingError, setSavingError] = useState('')
  const [detailLoading, setDetailLoading] = useState(false)
  const [savedHearingId, setSavedHearingId] = useState(id || '')
  const [hearingForm, setHearingForm] = useState(initialHearingForm)
  const [initialSnapshot, setInitialSnapshot] = useState(initialHearingForm)

  const [caseOptions, setCaseOptions] = useState([])
  const [casesLoading, setCasesLoading] = useState(false)
  const [casesLoaded, setCasesLoaded] = useState(false)
  const [casesError, setCasesError] = useState('')

  const [lawyerOptions, setLawyerOptions] = useState([])
  const [lawyersLoading, setLawyersLoading] = useState(false)
  const [lawyersLoaded, setLawyersLoaded] = useState(false)
  const [lawyersError, setLawyersError] = useState('')

  const [staffOptions, setStaffOptions] = useState([])
  const [staffLoading, setStaffLoading] = useState(false)
  const [staffLoaded, setStaffLoaded] = useState(false)
  const [staffError, setStaffError] = useState('')

  const sectionStatuses = useMemo(() => {
    const statuses = {
      'hearing-court': statusFromFields([
        hearingForm.client,
        hearingForm.caseId,
        hearingForm.court,
        hearingForm.city,
        hearingForm.caseNo,
        hearingForm.judgeBench,
      ]),
      'hearing-date': statusFromFields([
        hearingForm.hearingDate,
        hearingForm.hearingTime,
        hearingForm.purpose,
        hearingForm.causeListNo,
        hearingForm.hearingNotes,
      ]),
      'hearing-team': statusFromFields([
        ...(isLawFirm ? [hearingForm.appearingLawyer, hearingForm.supportStaff] : []),
        hearingForm.reminder,
        hearingForm.preparationStatus,
      ]),
    }
    const reviewStatuses = Object.values(statuses)
    statuses['hearing-review'] = reviewStatuses.every((status) => status === 'Completed')
      ? 'Completed'
      : reviewStatuses.some((status) => status !== 'Not started')
        ? 'In progress'
        : 'Not started'
    return statuses
  }, [hearingForm, isLawFirm])

  const selectedCase = useMemo(
    () => caseOptions.find((item) => String(item.id) === String(hearingForm.caseId)),
    [caseOptions, hearingForm.caseId],
  )

  const reviewItems = [
    ['Court', hearingForm.court || 'Not selected', Gavel],
    ['Case', hearingForm.caseTitle || selectedCase?.name || 'Not selected', FileText],
    ['Date', hearingForm.hearingDate || 'Not set', CalendarDays],
    [
      'Lawyer',
      lawyerOptions.find((item) => String(item.id) === String(hearingForm.appearingLawyer))?.name || 'Not assigned',
      UserRound,
    ],
  ]

  const updateHearingInput = (event) => {
    const { name, value } = event.target

    if (name === 'client') {
      setCasesLoaded(false)
      setCasesError('')
      setCaseOptions([])
      setHearingForm((current) => ({
        ...current,
        client: value,
        caseId: '',
        caseTitle: '',
        caseNo: '',
      }))
      return
    }

    if (name === 'caseId') {
      const nextCase = caseOptions.find((item) => String(item.id) === String(value))
      setHearingForm((current) => ({
        ...current,
        caseId: value,
        caseTitle: nextCase?.name || current.caseTitle,
        caseNo: nextCase?.case_number || current.caseNo,
        court: current.court || nextCase?.court || '',
        city: current.city || nextCase?.city || '',
      }))
      return
    }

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

  const loadCaseOptions = async (force = false) => {
    if (casesLoading || (casesLoaded && !force)) return
    setCasesLoading(true)
    setCasesError('')
    try {
      const items = await fetchHearingCases({
        page_size: 200,
        client: hearingForm.client || undefined,
      })
      setCaseOptions(Array.isArray(items) ? items : [])
      setCasesLoaded(true)
    } catch (error) {
      setCasesError(error.message || 'Unable to load cases.')
    } finally {
      setCasesLoading(false)
    }
  }

  const loadLawyerOptions = async () => {
    if (lawyersLoading || lawyersLoaded) return
    setLawyersLoading(true)
    setLawyersError('')
    try {
      const items = await fetchHearingLawyers({ page_size: 200 })
      setLawyerOptions(Array.isArray(items) ? items : [])
      setLawyersLoaded(true)
    } catch (error) {
      setLawyersError(error.message || 'Unable to load lawyers.')
    } finally {
      setLawyersLoading(false)
    }
  }

  const loadStaffOptions = async () => {
    if (staffLoading || staffLoaded) return
    setStaffLoading(true)
    setStaffError('')
    try {
      const items = await fetchHearingStaff({ page_size: 200 })
      setStaffOptions(Array.isArray(items) ? items : [])
      setStaffLoaded(true)
    } catch (error) {
      setStaffError(error.message || 'Unable to load team members.')
    } finally {
      setStaffLoading(false)
    }
  }

  const loadHearingDetail = async () => {
    if (!id) return
    setDetailLoading(true)
    setSavingError('')
    try {
      const data = await fetchHearing(id)
      const nextForm = {
        ...initialHearingForm,
        client: data.client_id ? String(data.client_id) : '',
        caseId: data.case_id ? String(data.case_id) : '',
        caseTitle: data.case_title || data.case_detail?.name || '',
        court: data.court_forum || '',
        city: data.city || '',
        caseNo: data.case_number || data.case_detail?.case_number || '',
        judgeBench: data.judge_bench_officer || '',
        hearingDate: normalizeDate(data.hearing_datetime),
        hearingTime: normalizeTime(data.hearing_datetime),
        purpose: data.purpose || '',
        causeListNo: data.cause_list_no || '',
        hearingNotes: data.notes || '',
        appearingLawyer: data.appearing_lawyer?.id ? String(data.appearing_lawyer.id) : '',
        supportStaff: data.support_staff?.id ? String(data.support_staff.id) : '',
        reminder: data.reminder || '1 day before',
        preparationStatus: data.preparation_status || 'Pending',
      }
      setSavedHearingId(String(data.id || id))
      setHearingForm(nextForm)
      setInitialSnapshot(nextForm)

      if (data.case_detail) {
        setCaseOptions((current) => upsertOption(current, {
          ...data.case_detail,
          court: data.court_forum || '',
          city: data.city || '',
        }))
      }
      if (data.appearing_lawyer) {
        setLawyerOptions((current) => upsertOption(current, data.appearing_lawyer))
      }
      if (data.support_staff) {
        setStaffOptions((current) => upsertOption(current, data.support_staff))
      }
    } catch (error) {
      setSavingError(error.message || 'Unable to load hearing.')
    } finally {
      setDetailLoading(false)
    }
  }

  useEffect(() => {
    loadHearingDetail()
  }, [id])

  const toPayload = () => {
    const hearingDate = hearingForm.hearingDate.trim()
    const hearingTime = hearingForm.hearingTime.trim() || '09:00'

    return {
      client_id: hearingForm.client ? Number(hearingForm.client) : null,
      case_id: hearingForm.caseId ? Number(hearingForm.caseId) : null,
      case_title: selectedCase?.name || hearingForm.caseTitle.trim(),
      court_forum: hearingForm.court.trim(),
      case_number: selectedCase?.case_number || hearingForm.caseNo.trim(),
      city: hearingForm.city.trim(),
      judge_bench_officer: hearingForm.judgeBench.trim(),
      hearing_datetime: hearingDate ? `${hearingDate}T${hearingTime}:00` : '',
      purpose: hearingForm.purpose || 'Notice',
      notes: hearingForm.hearingNotes.trim(),
      cause_list_no: hearingForm.causeListNo.trim(),
      reminder: hearingForm.reminder || '1 day before',
      preparation_status: hearingForm.preparationStatus || 'Pending',
      ...(isLawFirm && {
        appearing_lawyer_id: hearingForm.appearingLawyer ? Number(hearingForm.appearingLawyer) : null,
        support_staff_id: hearingForm.supportStaff ? Number(hearingForm.supportStaff) : null,
      }),
    }
  }

  const getMissingRequiredSection = () => {
    if (!hearingForm.client || !hearingForm.caseId || !hearingForm.court) return 'hearing-court'
    if (!hearingForm.hearingDate || !hearingForm.purpose) return 'hearing-date'
    if (isLawFirm && !hearingForm.appearingLawyer) return 'hearing-team'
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

  const persistHearing = async () => {
    const payload = toPayload()
    return isDetailMode ? updateHearing(id, payload) : createHearing(payload)
  }

  const handleConfirm = async () => {
    if (!formRef.current) return

    setFlow('saving')
    try {
      const response = await persistHearing()
      setSavedHearingId(String(response?.id || savedHearingId || id || ''))
      setInitialSnapshot(hearingForm)
      setFlow('success')
    } catch (error) {
      setSavingError(error.message || 'Unable to save hearing.')
      setFlow('idle')
    }
  }

  const resetFlow = () => {
    if (isDetailMode) {
      setFlow('idle')
      return
    }
    formRef.current?.reset()
    setHearingForm(initialHearingForm)
    setInitialSnapshot(initialHearingForm)
    setCaseOptions([])
    setCasesLoaded(false)
    setOpenSection('hearing-court')
    setFlow('idle')
    setSavedHearingId('')
  }

  const hasUnsavedChanges = () => {
    return Object.entries(initialSnapshot).some(([key, value]) => hearingForm[key] !== value)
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
      await persistHearing()
      window.setTimeout(() => navigate(leaveTarget ?? '/court-deadlines'), 650)
    } catch (error) {
      setSavingError(error.message || 'Unable to save hearing.')
      setFlow('idle')
    }
  }

  const leaveWithoutSaving = () => {
    navigate(leaveTarget ?? '/court-deadlines')
  }

  const hearingDetailPath = savedHearingId ? `/court-deadlines/${savedHearingId}` : '/court-deadlines'

  return (
    <section className="add-case-page add-case-page--clean add-case-entry-page add-case-reference-page hearing-form-page" aria-label="Add hearing workspace">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back local-action-flow" onClick={(event) => requestLeave(event, '/court-deadlines')} to="/court-deadlines"><ArrowLeft size={14} />Back to Hearings</Link>
          <h1>{isDetailMode ? 'Open Hearing' : 'Add Hearing'}</h1>
          <p>Add a court date with case, lawyer, court, reminder, and preparation notes.</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="AddHearing" />
        </div>
      </header>

      <nav className="add-case-progress hearing-form-progress" aria-label="Add hearing progress">
        {sections.map(([sectionId, title], index) => {
          const status = sectionStatuses[sectionId]
          return <button className={[openSection === sectionId ? 'is-active' : '', status === 'Completed' ? 'is-complete' : ''].filter(Boolean).join(' ')} key={sectionId} onClick={() => jumpToSection(sectionId)} type="button">
            <span>{status === 'Completed' ? <CheckCircle2 size={14} /> : index + 1}</span>
            <strong>{title}</strong>
            <small>{status}</small>
          </button>
        })}
      </nav>

      <section className="case-create-shell">
        <form aria-label="Add hearing form" className="case-create-form client-short-form" id="add-hearing-form" ref={formRef} onSubmit={handleSubmit}>
          {sections.map(([sectionId, title, Icon], index) => (
            <SectionCard
              icon={Icon}
              id={sectionId}
              index={index + 1}
              isOpen={openSection === sectionId}
              key={sectionId}
              onToggle={() => toggleSection(sectionId)}
              status={sectionStatuses[sectionId]}
              title={title}
            >
              {sectionId === 'hearing-court' && (
                <div className="form-grid case-form-grid">
                  <label><span>Client *</span><select disabled={clientsLoading || detailLoading} name="client" onChange={updateHearingInput} required value={hearingForm.client}>
                    <option value="" disabled>{clientsLoading ? 'Loading clients...' : 'Select client'}</option>
                    {clients.map((client) => <option key={client.id} value={String(client.id)}>{client.name || client.display_name || `Client ${client.id}`}</option>)}
                  </select>{clientsError && <small role="alert">{clientsError}</small>}</label>
                  <label><span>Case *</span><select disabled={detailLoading} name="caseId" onChange={updateHearingInput} onFocus={() => loadCaseOptions()} onMouseDown={() => loadCaseOptions()} required value={hearingForm.caseId}>
                    <option value="" disabled>{casesLoading ? 'Loading cases...' : 'Select case'}</option>
                    {caseOptions.map((item) => <option key={item.id} value={String(item.id)}>{item.name || `Case ${item.id}`}</option>)}
                  </select>{casesError && <small role="alert">{casesError}</small>}</label>
                  <label><span>Court *</span><select disabled={detailLoading} name="court" onChange={updateHearingInput} required value={hearingForm.court}>
                    <option value="" disabled>Select court</option>
                    {courts.map((court) => <option key={court}>{court}</option>)}
                  </select></label>
                  <label><span>City</span><input disabled={detailLoading} name="city" onChange={updateHearingInput} placeholder="Karachi, Lahore, Islamabad..." value={hearingForm.city} /></label>
                  <label><span>Case No.</span><input disabled={detailLoading} name="caseNo" onChange={updateHearingInput} placeholder="CP-148/2026" value={hearingForm.caseNo} /></label>
                  <label><span>Judge / Bench</span><input disabled={detailLoading} name="judgeBench" onChange={updateHearingInput} placeholder="Judge, bench, or court room" value={hearingForm.judgeBench} /></label>
                </div>
              )}

              {sectionId === 'hearing-date' && (
                <div className="form-grid case-form-grid">
                  <label><span>Hearing Date *</span><input disabled={detailLoading} name="hearingDate" onChange={updateHearingInput} required type="date" value={hearingForm.hearingDate} /></label>
                  <label><span>Time</span><input disabled={detailLoading} name="hearingTime" onChange={updateHearingInput} type="time" value={hearingForm.hearingTime} /></label>
                  <label><span>Purpose *</span><select disabled={detailLoading} name="purpose" onChange={updateHearingInput} required value={hearingForm.purpose}>
                    <option value="" disabled>Select purpose</option>
                    {purposes.map((purpose) => <option key={purpose}>{purpose}</option>)}
                  </select></label>
                  <label><span>Cause List No.</span><input disabled={detailLoading} name="causeListNo" onChange={updateHearingInput} placeholder="Optional" value={hearingForm.causeListNo} /></label>
                  <label className="case-wide"><span>Hearing Notes</span><textarea disabled={detailLoading} name="hearingNotes" onChange={updateHearingInput} placeholder="What should the lawyer prepare or carry?" value={hearingForm.hearingNotes} /></label>
                </div>
              )}

              {sectionId === 'hearing-team' && (
                <div className="form-grid case-form-grid">
                  {isLawFirm && <>
                    <label><span>Appearing Lawyer *</span><select disabled={detailLoading} name="appearingLawyer" onChange={updateHearingInput} onFocus={loadLawyerOptions} onMouseDown={loadLawyerOptions} required value={hearingForm.appearingLawyer}>
                      <option value="" disabled>{lawyersLoading ? 'Loading lawyers...' : 'Select lawyer'}</option>
                      {lawyerOptions.map((item) => <option key={item.id} value={String(item.id)}>{item.name || item.full_name || `Lawyer ${item.id}`}</option>)}
                    </select>{lawyersError && <small role="alert">{lawyersError}</small>}</label>
                    <label><span>Support Staff</span><select disabled={detailLoading} name="supportStaff" onChange={updateHearingInput} onFocus={loadStaffOptions} onMouseDown={loadStaffOptions} value={hearingForm.supportStaff}>
                      <option value="" disabled>{staffLoading ? 'Loading team...' : 'Select staff'}</option>
                      {staffOptions.map((item) => <option key={item.id} value={String(item.id)}>{item.name || item.full_name || `Staff ${item.id}`}</option>)}
                    </select>{staffError && <small role="alert">{staffError}</small>}</label>
                  </>}
                  <label><span>Reminder</span><select disabled={detailLoading} name="reminder" onChange={updateHearingInput} value={hearingForm.reminder}>{reminders.map((item) => <option key={item}>{item}</option>)}</select></label>
                  <label><span>Preparation Status</span><select disabled={detailLoading} name="preparationStatus" onChange={updateHearingInput} value={hearingForm.preparationStatus}>{preparationStatuses.map((item) => <option key={item}>{item}</option>)}</select></label>
                </div>
              )}

              {sectionId === 'hearing-review' && (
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
          <button className="secondary-button" disabled={detailLoading} type="button"><Save size={16} />Save Draft</button>
          <button className="primary-button local-action-flow" disabled={detailLoading} form="add-hearing-form" type="submit"><FileText size={16} />Save Hearing</button>
        </span>
      </footer>

      {savingError && <p className="action-toast" role="alert">{savingError}</p>}
      {detailLoading && <p className="action-toast" role="status">Loading hearing...</p>}

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className={`action-modal ${flow === 'success' ? 'hearing-success-modal' : ''}`} aria-label="Hearing action status" aria-modal="true" role="dialog">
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
                <div className="action-modal-actions hearing-success-actions">
                  <Link className="secondary-button local-action-flow" to={hearingDetailPath}>Open Hearing</Link>
                  {!isDetailMode && <button className="secondary-button local-action-flow" onClick={resetFlow} type="button">Add Another Hearing</button>}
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
