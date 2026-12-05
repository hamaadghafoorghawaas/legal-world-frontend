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
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'
import { showSuccessToast } from '../../utils/appToast'
import useClientOptions from '../../hooks/useClientOptions'
import useCaseOptions from '../../hooks/useCaseOptions'
import useTeamMemberOptions, { getTeamMemberLabel } from '../../hooks/useTeamMemberOptions'
import { COURT_OPTIONS } from '../../data/courtOptions'
import { createFilingChecklist, fetchFilingChecklist, updateFilingChecklist } from '../../services/hearingService'

const initialChecklistItems = [
  { label: 'Petition / application', checked: false },
  { label: 'Vakalatnama', checked: false },
  { label: 'Affidavit', checked: false },
  { label: 'CNIC / authority letter', checked: false },
  { label: 'Annexures indexed', checked: false },
  { label: 'Court fee', checked: false },
  { label: 'Copies set', checked: false },
  { label: 'Limitation checked', checked: false },
]

const sections = [
  ['filing-matter', 'Matter', ClipboardCheck],
  ['filing-type', 'Filing Type', FileText],
  ['filing-checklist', 'Checklist', FileCheck2],
  ['filing-copies', 'Copies & Fee', Stamp],
  ['filing-review', 'Review', CheckCircle2],
]

const hasValue = (value) => value !== null && value !== undefined && value !== false && String(value).trim().length > 0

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
      {isOpen && <div className="client-accordion-body">{children}</div>}
    </section>
  )
}

function FilingChecklist() {
  const formRef = useRef(null)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const checklistId = searchParams.get('checklist')
  const { clients, clientsLoading, clientsError } = useClientOptions()
  const { cases, casesLoading, casesError } = useCaseOptions()
  const { allMembers: teamMembers, loading: teamLoading, error: teamError } = useTeamMemberOptions({ lawyersOnly: false })
  const [openSection, setOpenSection] = useState('filing-matter')
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [checklistItems, setChecklistItems] = useState(initialChecklistItems)
  const [savingError, setSavingError] = useState('')
  const [selectedClientId, setSelectedClientId] = useState('')
  const [selectedCaseId, setSelectedCaseId] = useState('')
  const [formValues, setFormValues] = useState({})

  useEffect(() => {
    if (!checklistId) return
    let cancelled = false
    fetchFilingChecklist(checklistId)
      .then((checklist) => {
        if (cancelled) return
        setSelectedClientId(String(checklist.client_id || ''))
        setSelectedCaseId(String(checklist.case_id || ''))
        setChecklistItems(Array.isArray(checklist.checklist_items) ? checklist.checklist_items : initialChecklistItems)
        setFormValues({
          courtForum: checklist.court_forum || '',
          city: checklist.city || '',
          documentType: checklist.document_type || '',
          filingMode: checklist.filing_mode || 'Physical',
          expectedFilingDate: checklist.expected_filing_date || '',
          diaryFilingNo: checklist.diary_filing_no || '',
          shortNote: checklist.short_note || '',
          setsRequired: checklist.sets_required || '',
          courtFee: checklist.court_fee || '',
          preparedBy: checklist.prepared_by?.id ? String(checklist.prepared_by.id) : '',
          status: checklist.status || 'Preparing',
        })
        setOpenSection('filing-review')
      })
      .catch((error) => {
        if (!cancelled) setSavingError(error.message || 'Unable to open the assigned filing checklist.')
      })
    return () => { cancelled = true }
  }, [checklistId])

  const availableCases = useMemo(() => cases.filter((caseItem) => (
    !selectedClientId || String(caseItem.client?.id || caseItem.client || caseItem.client_id || '') === selectedClientId
  )), [cases, selectedClientId])

  const selectedCase = useMemo(() => cases.find((caseItem) => String(caseItem.id) === selectedCaseId), [cases, selectedCaseId])

  const sectionStatuses = useMemo(() => {
    const completedChecklistItems = checklistItems.filter((item) => item.checked).length
    const statuses = {
      'filing-matter': statusFromFields([selectedClientId, selectedCaseId, formValues.courtForum, formValues.city]),
      'filing-type': statusFromFields([formValues.documentType, formValues.filingMode, formValues.expectedFilingDate, formValues.diaryFilingNo, formValues.shortNote]),
      'filing-checklist': completedChecklistItems === checklistItems.length ? 'Completed' : completedChecklistItems ? 'In progress' : 'Not started',
      'filing-copies': statusFromFields([formValues.setsRequired, formValues.courtFee, formValues.preparedBy, formValues.status]),
    }
    statuses['filing-review'] = statusFromFields(Object.values(statuses).map((status) => status === 'Completed'))
    return statuses
  }, [checklistItems, formValues, selectedCaseId, selectedClientId])

  const reviewItems = [
    ['Matter', sectionStatuses['filing-matter'], ClipboardCheck],
    ['Filing', sectionStatuses['filing-type'], FileText],
    ['Checklist', `${checklistItems.filter((item) => item.checked).length} of ${checklistItems.length} checked`, FileCheck2],
    ['Copies & Fee', sectionStatuses['filing-copies'], Stamp],
  ]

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
      client_id: Number(selectedClientId),
      case_id: Number(selectedCaseId),
      case_title: String(selectedCase?.name || selectedCase?.case_title || selectedCase?.case_no || '').trim(),
      court_forum: String(formValues.courtForum || '').trim(),
      city: String(formValues.city || '').trim(),
      document_type: String(formValues.documentType || 'Civil suit'),
      filing_mode: String(formValues.filingMode || 'Physical'),
      expected_filing_date: String(formValues.expectedFilingDate || '').trim() || null,
      diary_filing_no: String(formValues.diaryFilingNo || '').trim(),
      short_note: String(formValues.shortNote || '').trim(),
      checklist_items: checklistItems,
      sets_required: Number(formValues.setsRequired || 0),
      court_fee: String(formValues.courtFee || '').trim(),
      prepared_by: Number(formValues.preparedBy) || null,
      status: String(formValues.status || 'Preparing'),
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
      if (checklistId) await updateFilingChecklist(checklistId, toPayload())
      else await createFilingChecklist(toPayload())
      showSuccessToast(`Filing checklist ${checklistId ? 'updated' : 'created'} successfully.`)
      navigate('/court-deadlines')
    } catch (error) {
      setSavingError(error.message || 'Unable to save checklist.')
      setFlow('idle')
    }
  }

  const resetFlow = () => {
    formRef.current?.reset()
    setChecklistItems(initialChecklistItems)
    setSelectedClientId('')
    setSelectedCaseId('')
    setFormValues({})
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

  const requestLeave = () => {}

  const saveAndLeave = async () => {
    setFlow('saving')
    try {
      if (checklistId) await updateFilingChecklist(checklistId, toPayload())
      else await createFilingChecklist(toPayload())
      window.setTimeout(() => navigate(leaveTarget ?? '/court-deadlines'), 650)
    } catch (error) {
      setSavingError(error.message || 'Unable to save checklist.')
      setFlow('idle')
    }
  }

  const leaveWithoutSaving = () => {
    navigate(leaveTarget ?? '/court-deadlines')
  }

  const toggleChecklistItem = (index) => {
    setChecklistItems((items) => items.map((entry, current) => (current === index ? { ...entry, checked: !entry.checked } : entry)))
  }

  const updateClient = (event) => {
    const clientId = String(event.target.value || '')
    setSelectedClientId(clientId)
    setSelectedCaseId('')
  }

  const updateCase = (event) => {
    setSelectedCaseId(String(event.target.value || ''))
  }

  const updateFormValue = (event) => {
    const { name, value } = event.target
    if (name === 'client' || name === 'case') return
    if (name) setFormValues((current) => ({ ...current, [name]: value }))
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
        {sections.map(([id, title], index) => (
          <button className={openSection === id ? 'is-active' : ''} key={id} onClick={() => jumpToSection(id)} type="button">
            <span>{sectionStatuses[id] === 'Completed' ? <CheckCircle2 size={14} /> : index + 1}</span>
            <strong>{title}</strong>
            <small>{sectionStatuses[id]}</small>
          </button>
        ))}
      </nav>

      <section className="case-create-shell">
        <form aria-label="Filing checklist form" className="case-create-form client-short-form" id="filing-checklist-form" onInput={updateFormValue} ref={formRef} onSubmit={handleSubmit}>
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
              {id === 'filing-matter' && (
                <div className="form-grid case-form-grid">
                  <label><span>Client *</span><select disabled={clientsLoading} name="client" onChange={updateClient} required value={selectedClientId}>
                    <option value="" disabled>{clientsLoading ? 'Loading clients...' : 'Select client'}</option>
                    {clients.map((client) => <option key={client.id} value={String(client.id)}>{client.name || client.display_name || `Client ${client.id}`}</option>)}
                  </select>{clientsError && <small role="alert">{clientsError}</small>}</label>
                  <label><span>Case *</span><select disabled={casesLoading || !selectedClientId} name="case" onChange={updateCase} required value={selectedCaseId}>
                    <option value="" disabled>{casesLoading ? 'Loading cases...' : !selectedClientId ? 'Select client first' : availableCases.length ? 'Select case' : 'No cases found for this client'}</option>
                    {availableCases.map((caseItem) => <option key={caseItem.id} value={String(caseItem.id)}>{caseItem.name || caseItem.case_title || caseItem.case_no || `Case ${caseItem.id}`}</option>)}
                  </select>{casesError && <small role="alert">{casesError}</small>}</label>
                  <label><span>Court / Forum *</span><select name="courtForum" required value={formValues.courtForum || ''}>
                    <option value="" disabled>Select court</option>
                    {COURT_OPTIONS.map((court) => <option key={court}>{court}</option>)}
                  </select></label>
                  <label><span>City</span><input name="city" placeholder="Karachi, Lahore, Islamabad..." value={formValues.city || ''} /></label>
                </div>
              )}

              {id === 'filing-type' && (
                <div className="form-grid case-form-grid">
                  <label><span>Document Type *</span><select name="documentType" required value={formValues.documentType || ''}>
                    <option value="" disabled>Select type</option>
                    <option>Constitutional petition</option>
                    <option>Civil suit</option>
                    <option>Bail application</option>
                    <option>Written statement</option>
                    <option>Appeal</option>
                    <option>Revision</option>
                    <option>Application / CMA</option>
                  </select></label>
                  <label><span>Filing Mode</span><select name="filingMode" value={formValues.filingMode || 'Physical'}><option>Physical</option><option>E-filing</option><option>Both</option></select></label>
                  <label><span>Expected Filing Date</span><input name="expectedFilingDate" type="date" value={formValues.expectedFilingDate || ''} /></label>
                  <label><span>Diary / Filing No.</span><input name="diaryFilingNo" placeholder="Add after filing" value={formValues.diaryFilingNo || ''} /></label>
                  <label className="case-wide"><span>Short Note</span><textarea name="shortNote" placeholder="Urgency, relief, defects, or filing counter note..." value={formValues.shortNote || ''} /></label>
                </div>
              )}

              {id === 'filing-checklist' && (
                <div className="filing-check-grid">
                  {checklistItems.map((item, index) => (
                    <label className="filing-check-item" key={item.label}>
                      <input checked={item.checked} onChange={() => toggleChecklistItem(index)} type="checkbox" />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>
              )}

              {id === 'filing-copies' && (
                <div className="form-grid case-form-grid">
                  <label><span>Sets Required</span><input name="setsRequired" min="1" placeholder="4" type="number" value={formValues.setsRequired || ''} /></label>
                  <label><span>Court Fee</span><input name="courtFee" placeholder="PKR amount / exempt" value={formValues.courtFee || ''} /></label>
                  <label><span>Prepared By</span><select disabled={teamLoading} name="preparedBy" value={formValues.preparedBy || ''}><option value="" disabled>{teamLoading ? 'Loading team...' : 'Select person'}</option>{teamMembers.map((member) => <option key={member.id} value={String(member.id)}>{getTeamMemberLabel(member)}</option>)}</select>{teamError && <small role="alert">{teamError}</small>}</label>
                  <label><span>Status</span><select name="status" value={formValues.status || 'Preparing'}><option>Preparing</option><option>Ready for filing</option><option>Filed</option><option>Defect raised</option></select></label>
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

      {savingError && <p className="action-toast" role="alert">{savingError}</p>}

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
                  {/* <Link className="secondary-button local-action-flow" to="/court-deadlines/checklist">Open Checklist</Link> */}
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
