import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Loader2,
  Plus,
  Save,
  Users,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { showSuccessToast } from '../../utils/appToast'
import { baseUrl, isLoggedIn } from '../../@utils/constants'
import WatchGuide from '../../components/WatchGuide'
import { isFirmWorkspace } from '../../data/workspaceAccess'
import { clearCaseDraft, loadCaseDraft, saveCaseDraft } from '../../utils/caseDraftStorage'
import { formatDate } from '../../utils/datePreferences'
import { COURT_OPTIONS, matchCourtOption } from '../../data/courtOptions'
import { createCustomCourt, fetchCustomCourts } from '../../services/hearingService'

// Any of these filled in makes a form worth keeping as a draft.
const draftContentFields = ['client', 'name', 'case_type', 'start_date', 'court', 'city', 'case_number', 'fir_diary', 'opposing_party', 'opposing_counsel', 'description']
const quickClientDraftKey = 'legal-world-case-quick-client-draft'

const caseTypes = ['Civil', 'Criminal', 'Family', 'Property', 'Constitutional', 'Corporate', 'Banking', 'Tax', 'Labor', 'Service', 'Rent', 'Consumer', 'Customs', 'NAB/FIA', 'Other']
const teamRoles = [
  ['responsible_lawyer', 'Responsible lawyer'],
  ['partner', 'Partner'],
  ['associate', 'Associate'],
  ['paralegal', 'Paralegal'],
  ['clerk', 'Clerk'],
]

const partyRoleKeys = {
  responsible_lawyer: new Set(['admin', 'partner', 'lawyer', 'associate']),
  partner: new Set(['partner']),
  associate: new Set(['associate', 'lawyer']),
  paralegal: new Set(['paralegal']),
  clerk: new Set(['clerk']),
}

const getMemberRoleKey = (member) => String(member?.role_key || '').trim().toLowerCase()

// Required fields of the Basic Case Details section. Checked in code because
// a collapsed section is not rendered, so the browser's own required check
// never sees these inputs.
const requiredCaseFields = [
  ['client', 'Select a client'],
  ['name', 'Enter a case title'],
  ['case_type', 'Select a case type'],
]

const sections = [
  ['case-conflict', 'Basic Case Details', 'Only the essential information is required.', Users],
  ['case-court', 'Court & Parties', 'Court details can be added later if not yet filed.', Users],
  ['case-review', 'Review & Create Case', 'Please confirm the details before creating the case.', CheckCircle2],
]

const emptyTask = () => ({ fId: Date.now(), description: '', assigned: '', file: null })
const emptyDocument = () => ({ fId: Date.now(), description: '', file: null })

const initialValues = {
  assigned: '',
  case_number: '',
  case_type: '',
  city: '',
  client: '',
  client_email: '',
  client_name: '',
  client_phone: '',
  court: '',
  description: '',
  name: '',
  opposing_party: '',
  priority: 'Normal',
  fir_diary: '',
  judge_bench_officer: '',
  police_station: '',
  opposing_counsel: '',
  responsible_lawyer: '',
  partner: '',
  associate: '',
  paralegal: '',
  clerk: '',
  start_date: '',
  tasks: [emptyTask()],
  documents: [emptyDocument()],
  fee_arrangement: '',
  advance_retainer: '',
  approval_required: true,
  matter_status: 'Open matter',
  status: 'New',
}

const getAuthHeaders = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${isLoggedIn()}`,
})

const normalizeList = (payload) => {
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload?.results)) return payload.results
  return []
}

const getApiErrorMessage = (data, fallback = 'Case management request failed.') => {
  if (!data || typeof data !== 'object') return fallback
  if (typeof data.detail === 'string' || typeof data.message === 'string' || typeof data.error === 'string') {
    return data.detail || data.message || data.error
  }

  const [field, fieldErrors] = Object.entries(data)[0] || []
  if (!field) return fallback
  const message = Array.isArray(fieldErrors) ? fieldErrors[0] : fieldErrors
  if (!message) return fallback
  const fieldLabel = field.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
  return `${fieldLabel}: ${message}`
}

const normalizeDate = (value) => {
  if (!value) return ''
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10)
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10)
}

const formatReviewDate = (value) => (value ? formatDate(String(value).slice(0, 10), 'Not added') : 'Not added')

const hasValue = (value) => {
  if (typeof value === 'boolean') return true
  if (value === null || value === undefined) return false
  if (typeof value === 'string') return value.trim().length > 0
  return true
}

const statusFromFields = (fields) => {
  if (fields.length > 0 && fields.every(hasValue)) return 'Completed'
  if (fields.some(hasValue)) return 'In progress'
  return 'Not started'
}

const getSectionProgress = (sectionId, values) => {
  if (sectionId === 'case-conflict') {
    return statusFromFields([
      values.client,
      values.name,
      values.case_type,
    ])
  }

  if (sectionId === 'case-court') {
    return statusFromFields([
      values.court,
      values.city,
      values.case_number,
      values.judge_bench_officer,
      values.opposing_party,
      values.opposing_counsel,
    ])
  }

  if (sectionId === 'case-review') {
    return requiredCaseFields.every(([field]) => hasValue(values[field])) ? 'Ready' : 'Incomplete'
  }

  return 'Not started'
}

function SectionCard({ id, index, title, description, status, icon: Icon, isOpen, onToggle, children }) {
  return (
    <section className={`case-card client-accordion add-case-ref-accordion ${isOpen ? 'is-open' : ''}`} id={id}>
      <button aria-expanded={isOpen} className="client-accordion-head" onClick={onToggle} type="button">
        <span className="case-card-title">
          <span><Icon size={18} /></span>
          <div><h2>{index}. {title}</h2><p>{description}</p></div>
        </span>
        <span className="add-case-section-actions">
          <small className={status === 'In progress' ? 'is-active' : status === 'Completed' ? 'is-complete' : ''}>{status}</small>
          <ChevronDown size={18} />
        </span>
      </button>
      {isOpen && <div className="client-accordion-body">{children}</div>}
    </section>
  )
}

function AddCase() {
  const formRef = useRef(null)
  const submittedRef = useRef(false)
  const navigate = useNavigate()
  const location = useLocation()
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  // /cases/new?draft=1 (Edit Draft) restores the saved draft into the form.
  const resumeDraft = !id && searchParams.get('draft') === '1'
  const [savedDraft] = useState(() => (id ? null : loadCaseDraft()))
  const [quickClientDraft] = useState(() => {
    if (id) return null
    if (location.state?.caseQuickAddDraft?.values) return location.state.caseQuickAddDraft
    try {
      return JSON.parse(window.sessionStorage.getItem(quickClientDraftKey) || 'null')
    } catch {
      return null
    }
  })
  const [clients, setClients] = useState([])
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState('')
  const [saveError, setSaveError] = useState('')
  const [openSections, setOpenSections] = useState(['case-conflict'])
  const [teamUsers, setTeamUsers] = useState([])
  const isLawFirmWorkspace = isFirmWorkspace()
  const initialSnapshotRef = useRef(initialValues)
  const [values, setValues] = useState(() => {
    if (quickClientDraft?.values) return { ...initialValues, ...quickClientDraft.values }
    return resumeDraft && savedDraft ? { ...initialValues, ...savedDraft.values } : initialValues
  })
  const [fieldErrors, setFieldErrors] = useState({})
  const [validationSummary, setValidationSummary] = useState('')
  // Editing uses update wording for the last step.
  const workspaceSections = useMemo(() => (id
    ? sections.map((section) => (section[0] === 'case-review'
      ? ['case-review', 'Review & Update Case', 'Please confirm the changes before updating the case.', section[3]]
      : section))
    : sections), [id])
  // Where Back, leaving and saving go: the case itself when editing.
  const exitPath = id ? `/cases/view/${id}` : '/cases'

  const selectedClient = useMemo(() => clients.find((client) => String(client.id) === String(values.client)), [clients, values.client])
  const sectionStatuses = useMemo(() => Object.fromEntries(
    workspaceSections.map(([sectionId]) => [sectionId, getSectionProgress(sectionId, values)]),
  ), [values, workspaceSections])

  // Court picker: the shared directory plus the workspace's own courts (the
  // same list Add Hearing offers), with "Other" for a court not listed.
  const [customCourts, setCustomCourts] = useState([])
  const [courtIsOther, setCourtIsOther] = useState(false)
  useEffect(() => {
    let active = true
    fetchCustomCourts().then((items) => active && setCustomCourts(Array.isArray(items) ? items : [])).catch(() => {})
    return () => { active = false }
  }, [])
  const courtChoices = useMemo(() => [...new Set([...COURT_OPTIONS, ...customCourts.map((court) => court.name)])], [customCourts])
  const matchedCourt = matchCourtOption(values.court, courtChoices)
  const showOtherCourt = courtIsOther || Boolean(values.court && !matchedCourt)

  const showNotice = (text) => {
    setNotice(text)
    window.setTimeout(() => setNotice(''), 2600)
  }

  const apiRequest = async (path, options = {}) => {
    if (!isLoggedIn()) throw new Error('Please sign in to manage cases.')

    const response = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers: {
        ...getAuthHeaders(),
        ...(options.headers || {}),
      },
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      const requestError = new Error(getApiErrorMessage(data))
      requestError.fields = data
      throw requestError
    }
    return data
  }

  const setField = (field, value) => {
    setValues((current) => ({ ...current, [field]: value }))
    setFieldErrors((current) => (current[field] ? { ...current, [field]: '' } : current))
    setValidationSummary('')
  }

  const toggleSection = (section) => {
    setOpenSections((current) => current.includes(section) ? [] : [section])
  }

  const loadLookups = async () => {
    if (!isLoggedIn()) return
    try {
      const [clientData, userData] = await Promise.all([
        apiRequest('/billing-invoice/clients/').catch(() => []),
        apiRequest('/case-management/users/').catch(() => []),
      ])
      const clientList = normalizeList(clientData)
      setClients(clientList)
      // A client profile opens /cases/new?clientId=<id>; quick-add returns use
      // newClientId. Both paths should select the client before the lawyer
      // reaches the form, while leaving the select available to change.
      const preselectedClientId = searchParams.get('clientId') || searchParams.get('newClientId') || location.state?.newClientId
      if (!id && preselectedClientId && clientList.some((client) => String(client.id) === String(preselectedClientId))) {
        setValues((current) => ({ ...current, client: String(preselectedClientId) }))
        if (quickClientDraft?.values) showNotice('New client selected. Your case details were restored.')
      }
      const workspaceUsers = normalizeList(userData)
      setTeamUsers(workspaceUsers)
      if (!isLawFirmWorkspace && workspaceUsers[0]) {
        setValues((current) => ({
          ...current,
          responsible_lawyer: current.responsible_lawyer || String(workspaceUsers[0].id),
        }))
      }
    } catch (error) {
      showNotice(error.message)
    }
  }

  const loadDetails = async () => {
    if (!id) return
    setLoading(true)
    try {
      const data = await apiRequest(`/case-management/cases/${id}/`)
      const loadedValues = {
        ...initialValues,
        ...data,
        assigned: data.assigned || '',
        case_type: data.case_type || data.type || '',
        client: data.client?.id || data.client || '',
        court: data.court || '',
        city: data.city || '',
        case_number: data.case_number || '',
        fir_diary: data.fir_diary || '',
        judge_bench_officer: data.judge_bench_officer || '',
        police_station: data.police_station || '',
        opposing_counsel: data.opposing_counsel || '',
        ...Object.fromEntries(teamRoles.map(([role]) => [role, data[role]?.id || data[role] || ''])),
        documents: data.documents?.length ? data.documents.map((item) => ({ ...item, fId: item.id || Date.now(), file: item.file ? { path: item.file, full_url: item.file } : null })) : [emptyDocument()],
        start_date: normalizeDate(data.start_date),
        fee_arrangement: data.fee_arrangement || '',
        advance_retainer: data.advance_retainer ? Number(data.advance_retainer) : 0,
        approval_required: Boolean(data.approval_required),
        matter_status: data.matter_status || 'Open matter',
        status: data.status || 'New',
        tasks: data.tasks?.length ? data.tasks.map((item) => ({ ...item, assigned: item.assigned?.id || item.assigned || '', fId: item.id || Date.now(), file: item.file ? { path: item.file, full_url: item.file } : null })) : [emptyTask()],
      }
      initialSnapshotRef.current = loadedValues
      setValues(loadedValues)
    } catch (error) {
      showNotice(error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadLookups()
    loadDetails()
  }, [id, location.search])

  useEffect(() => {
    if (!selectedClient) return
    setValues((current) => ({
      ...current,
      client_email: selectedClient.email || current.client_email,
      client_name: selectedClient.display_name || selectedClient.name || current.client_name,
      client_phone: selectedClient.phone || current.client_phone,
    }))
  }, [selectedClient])

  const buildPayload = () => {
    const payload = buildCasePayload()
    // Tasks and documents are managed from the case's own Tasks and Documents
    // tabs, not from this form. Sending them on an edit would ask the server to
    // replace the case's tasks, so an edit sends only the case's own fields.
    if (id) {
      delete payload.tasks
      delete payload.documents
    }
    return payload
  }

  const buildCasePayload = () => ({
    assigned: values.assigned || '',
    client: values.client || '',
    case_type: values.case_type,
    court: values.court,
    city: values.city,
    case_number: values.case_number,
    fir_diary: values.fir_diary,
    judge_bench_officer: values.judge_bench_officer,
    police_station: values.police_station,
    client_email: values.client_email,
    opposing_counsel: values.opposing_counsel,
    opposing_party: values.opposing_party,
    // Individual workspaces do not have firm-role assignments.  Existing
    // records can contain legacy member IDs, so never send those hidden values.
    ...(isLawFirmWorkspace ? Object.fromEntries(teamRoles.map(([role]) => [role, values[role] || null])) : {}),
    priority: values.priority,
    status: values.status,
    client_name: values.client_name,
    client_phone: values.client_phone,
    description: values.description,
    fee_arrangement: values.fee_arrangement || undefined,
    advance_retainer: values?.advance_retainer ? Number(values.advance_retainer) : 0,
    approval_required: isLawFirmWorkspace ? values.approval_required : false,
    matter_status: values.matter_status || undefined,
    documents: values.documents
      .filter((item) => item.description || item.file)
      .map((item) => ({ description: item.description, file: item.file?.path || item.file?.full_url || item.file || null })),
    name: values.name,
    start_date: values.start_date || null,
    tasks: values.tasks
      .filter((item) => item.description || item.file || item.assigned)
      .map((item) => {
        const file = item.file?.path || item.file?.full_url || item.file
        return {
          ...(item.assigned ? { assigned: item.assigned } : {}),
          description: item.description,
          // The API stores an empty attachment as an empty string. Do not send
          // `null`, because that is not a valid value for its file field.
          ...(file ? { file } : {}),
        }
      }),
  })

  const scrollToFirstError = () => {
    const firstInvalid = formRef.current?.querySelector(':invalid')
    firstInvalid?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    const missing = Object.fromEntries(
      requiredCaseFields.filter(([field]) => !String(values[field] ?? '').trim()),
    )
    const [firstMissing] = Object.keys(missing)
    if (firstMissing) {
      setFieldErrors(missing)
      setValidationSummary(`Complete the required fields before creating the case: ${Object.values(missing).join(', ')}.`)
      setOpenSections(['case-conflict'])
      // Wait for the section to render before moving focus to the field.
      window.requestAnimationFrame(() => {
        const field = formRef.current?.querySelector(`[name="${firstMissing}"]`)
        field?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        field?.focus({ preventScroll: true })
      })
      return
    }
    setValidationSummary('')
    if (!formRef.current?.reportValidity()) {
      scrollToFirstError()
      return
    }
    handleConfirm()
  }

  const resumeSavedDraft = () => {
    setValues({ ...initialValues, ...savedDraft.values })
    setFieldErrors({})
    navigate('/cases/new?draft=1', { replace: true })
  }

  const handleSaveDraft = () => {
    if (!draftContentFields.some((field) => String(values[field] ?? '').trim())) {
      showNotice('Add some case details before saving a draft.')
      return
    }
    try {
      saveCaseDraft(values)
      navigate('/cases/draft-saved')
    } catch (error) {
      showNotice(error.message || 'Unable to save the draft in this browser.')
    }
  }

  const handleConfirm = async ({ leaveAfterSave = false } = {}) => {
    setFlow('saving')
    setLoading(true)
    setSaveError('')
    try {
      // A court typed under "Other" joins the workspace's court list, so Add
      // Hearing and the Hearings court filter offer it next time.
      const otherCourt = String(values.court || '').trim().replace(/\s+/g, ' ')
      if (otherCourt && !matchCourtOption(otherCourt, courtChoices)) {
        await createCustomCourt(otherCourt).then((court) => setCustomCourts((current) => [...current, court])).catch(() => {})
      }
      const saved = await apiRequest(`/case-management/cases/${id ? `${id}/` : ''}`, {
        body: JSON.stringify(buildPayload()),
        method: id ? 'PATCH' : 'POST',
      })
      submittedRef.current = true
      window.sessionStorage.removeItem(quickClientDraftKey)
      showSuccessToast(`Case ${id ? 'updated' : 'created'} successfully.`)
      // The draft has become a real case, so it is no longer needed.
      if (resumeDraft) clearCaseDraft()
      if (leaveAfterSave) navigate(leaveTarget ?? exitPath)
      else if (!id && saved?.id) navigate(`/cases/opened?case=${saved.id}`)
      else navigate(exitPath)
    } catch (error) {
      setFlow('idle')
      const startDateError = Array.isArray(error.fields?.start_date) ? error.fields.start_date[0] : error.fields?.start_date
      if (startDateError) {
        setFieldErrors((current) => ({ ...current, start_date: `Opening date: ${startDateError}` }))
        setOpenSections(['case-conflict'])
      }
      setSaveError('Could not save the case. Check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  const hasUnsavedChanges = () => JSON.stringify(values) !== JSON.stringify(initialSnapshotRef.current)

  const requestLeave = (event, target) => {
    if (!hasUnsavedChanges()) return
    event.preventDefault()
    setLeaveTarget(target)
    setFlow('leave')
  }

  const quickAddClient = () => {
    const caseQuickAddDraft = { values }
    window.sessionStorage.setItem(quickClientDraftKey, JSON.stringify(caseQuickAddDraft))
    const returnTo = '/cases/new?quickClient=1'
    navigate(`/clients/new?returnTo=${encodeURIComponent(returnTo)}`, { state: { caseQuickAddDraft } })
  }

  const handleFormKeyDown = (event) => {
    if (event.key !== 'Enter' || event.target.tagName !== 'INPUT' || event.target.type === 'submit') return
    event.preventDefault()
    const sectionId = event.target.closest('.case-card')?.id
    const sectionIndex = workspaceSections.findIndex(([candidate]) => candidate === sectionId)
    const nextSection = workspaceSections[Math.min(sectionIndex + 1, workspaceSections.length - 1)]?.[0]
    if (nextSection) setOpenSections([nextSection])
  }

  useEffect(() => {
    const guardBeforeUnload = (event) => {
      if (submittedRef.current || !hasUnsavedChanges()) return
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', guardBeforeUnload)
    return () => window.removeEventListener('beforeunload', guardBeforeUnload)
  }, [values])

  const resetFlow = () => {
    setValues(initialValues)
    setOpenSections(['case-conflict'])
    setFlow('idle')
  }

  const leaveWithoutSaving = () => {
    submittedRef.current = true
    window.sessionStorage.removeItem(quickClientDraftKey)
    navigate(leaveTarget ?? exitPath)
  }

  return (
    <section className="add-case-page add-case-page--clean add-case-entry-page add-case-reference-page" aria-label={`${id ? 'Edit' : 'Add'} case workspace`}>
      <header className="add-case-header">
        <div>
          <Link className="add-case-back local-action-flow" onClick={(event) => requestLeave(event, exitPath)} to={exitPath}><ArrowLeft size={14} />{id ? 'Back to Case' : 'Back to Cases'}</Link>
          <h1>{id ? 'Edit Case' : 'Add Case'}</h1>
          <p>{id ? 'Update this matter’s client, court and party details.' : 'Open a matter with client, court, parties, hearings, tasks, documents, billing, and approvals in one place.'}</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="AddCase" />
          {!id && savedDraft && !resumeDraft && <button className="secondary-button" onClick={resumeSavedDraft} type="button">Resume Saved Draft</button>}
          {!id && <button className="secondary-button" onClick={handleSaveDraft} type="button"><Save size={16} />Save Draft</button>}
        </div>
      </header>

      <nav className="add-case-progress add-case-mobile-progress" aria-label="Add case progress">
        {workspaceSections.map((section, index) => (
          <button className={`${openSections.includes(section[0]) ? 'is-active' : ''} ${sectionStatuses[section[0]] === 'Completed' ? 'is-complete' : ''}`.trim()} key={section[0]} onClick={() => toggleSection(section[0])} type="button">
            <span>{sectionStatuses[section[0]] === 'Completed' ? <CheckCircle2 size={14} /> : index + 1}</span>
            <strong>{section[1]}</strong>
            <small>{sectionStatuses[section[0]]}</small>
          </button>
        ))}
      </nav>

      <section className="case-create-shell">
        <form aria-label={id ? 'Edit case form' : 'Add case form'} className="case-create-form client-short-form" id="add-case-form" onKeyDown={handleFormKeyDown} ref={formRef} onSubmit={handleSubmit}>
          {validationSummary && <p className="case-validation-summary" role="alert">{validationSummary}</p>}
          {workspaceSections.map(([sectionId, title, description, Icon], index) => (
            <SectionCard description={description} icon={Icon} id={sectionId} index={index + 1} isOpen={openSections.includes(sectionId)} key={sectionId} onToggle={() => toggleSection(sectionId)} status={sectionStatuses[sectionId]} title={title}>
              {sectionId === 'case-conflict' && (
                <div className="form-grid case-form-grid">
                  <label className="case-client-select"><span>Client *</span>
                    <select aria-describedby={fieldErrors.client ? 'case-client-error' : undefined} aria-invalid={Boolean(fieldErrors.client)} name="client" onChange={(event) => setField('client', event.target.value)} required value={values.client}>
                      <option value="">Select existing client</option>
                      {clients.map((client) => <option key={client.id} value={client.id}>{client.display_name || client.name || `Client ${client.id}`}</option>)}
                    </select>
                    {fieldErrors.client && <small className="case-field-error" id="case-client-error" role="alert">{fieldErrors.client}</small>}
                  </label>
                  <div className="case-new-client-action">
                    <span>New Client</span>
                    <button className="secondary-button" onClick={quickAddClient} type="button"><Plus size={17} />Quick Add Client</button>
                    {/* <small>Create a client without leaving this page</small> */}
                  </div>
                  <label><span>Case Title *</span><input aria-describedby={fieldErrors.name ? 'case-name-error' : undefined} aria-invalid={Boolean(fieldErrors.name)} name="name" onChange={(event) => setField('name', event.target.value)} placeholder="Enter case title" required value={values.name || ''} />{fieldErrors.name && <small className="case-field-error" id="case-name-error" role="alert">{fieldErrors.name}</small>}</label>
                  <label><span>Case Type *</span><select aria-describedby={fieldErrors.case_type ? 'case-type-error' : undefined} aria-invalid={Boolean(fieldErrors.case_type)} name="case_type" onChange={(event) => setField('case_type', event.target.value)} required value={values.case_type || ''}><option value="">Select case type</option>{caseTypes.map((type) => <option key={type}>{type}</option>)}</select>{fieldErrors.case_type && <small className="case-field-error" id="case-type-error" role="alert">{fieldErrors.case_type}</small>}</label>
                  <label><span>Opening Date</span><input aria-describedby={fieldErrors.start_date ? 'case-start-date-error' : undefined} aria-invalid={Boolean(fieldErrors.start_date)} onChange={(event) => setField('start_date', event.target.value)} type="date" value={values.start_date || ''} />{fieldErrors.start_date && <small className="case-field-error" id="case-start-date-error" role="alert">{fieldErrors.start_date}</small>}</label>
                  {isLawFirmWorkspace && (
                    <label>
                      <span>Assigned Team</span>
                      <select onChange={(event) => setField('responsible_lawyer', event.target.value)} value={values.responsible_lawyer || ''}>
                        <option value="">Select lawyer</option>
                        {teamUsers
                          .filter((member) => partyRoleKeys.responsible_lawyer.has(getMemberRoleKey(member)))
                          .map((member) => <option key={member.id} value={member.id}>{member.full_name || member.name || `Lawyer ${member.id}`}</option>)}
                      </select>
                    </label>
                  )}
                  <label className="case-wide"><span>Case Summary</span><textarea onChange={(event) => setField('description', event.target.value)} placeholder="Short description of the case (optional)" value={values.description || ''} /></label>
                </div>
              )}

              {sectionId === 'case-court' && (
                <div className="form-grid case-form-grid">
                  <label><span>Court / Forum</span><input aria-describedby="case-court-directory-help" disabled={showOtherCourt} list="case-court-directory" onBlur={() => { const match = matchCourtOption(values.court, courtChoices); if (match) { setField('court', match); setCourtIsOther(false) } else if (values.court.trim()) setCourtIsOther(true) }} onChange={(event) => setField('court', event.target.value)} placeholder="Search the court directory" value={matchedCourt || values.court || ''} /><datalist id="case-court-directory">{courtChoices.map((court) => <option key={court} value={court} />)}</datalist><small id="case-court-directory-help">Search the same court directory used by Hearings &amp; Calendar.</small>{!showOtherCourt && <button className="case-court-other-button" onClick={() => { setCourtIsOther(true); setField('court', '') }} type="button">Court not listed? Add other</button>}</label>
                  {showOtherCourt && <label><span>Other court name</span><input autoFocus={courtIsOther} onBlur={() => { const match = matchCourtOption(values.court, courtChoices); if (match) { setField('court', match); setCourtIsOther(false) } }} onChange={(event) => setField('court', event.target.value)} placeholder="e.g. Rent Controller, Rawalpindi" value={values.court || ''} /></label>}
                  {/* <small>Leave blank if the case has not been filed yet</small> */}
                  <label><span>City / District</span><input onChange={(event) => setField('city', event.target.value)} placeholder="e.g. Islamabad" value={values.city || ''} /></label>
                  <label><span>Case Number</span><input onChange={(event) => setField('case_number', event.target.value)} placeholder="Leave blank if not assigned" value={values.case_number || ''} /></label>
                  <label className={values.case_type === 'Criminal' ? 'case-criminal-field' : ''}><span>FIR / Diary Number{values.case_type !== 'Criminal' && ' (Optional)'}</span><input onChange={(event) => setField('fir_diary', event.target.value)} placeholder={values.case_type === 'Criminal' ? 'Enter FIR or diary number' : 'Optional'} value={values.fir_diary || ''} /></label>
                  <label className={values.case_type === 'Criminal' ? 'case-criminal-field' : ''}><span>Police Station{values.case_type !== 'Criminal' && ' (Optional)'}</span><input onChange={(event) => setField('police_station', event.target.value)} placeholder={values.case_type === 'Criminal' ? 'Enter police station' : 'Optional'} value={values.police_station || ''} /></label>
                  <label><span>Judge / Bench</span><input onChange={(event) => setField('judge_bench_officer', event.target.value)} placeholder="Optional" value={values.judge_bench_officer || ''} /></label>
                  <label><span>Opposing Party</span><input onChange={(event) => setField('opposing_party', event.target.value)} placeholder="Person, company or department" value={values.opposing_party || ''} /></label>
                  <label><span>Opposing Counsel</span><input onChange={(event) => setField('opposing_counsel', event.target.value)} placeholder="Optional" value={values.opposing_counsel || ''} /></label>
                </div>
              )}

              {sectionId === 'case-review' && (
                <div className="case-review-grid">
                  {[
                    ['Client', selectedClient?.display_name || selectedClient?.name || values.client_name || 'Not selected'],
                    ['Case Title', values.name || 'Not added'],
                    ['Case Type', values.case_type || 'Not added'],
                    ['Opening Date', formatReviewDate(values.start_date)],
                    ['Court', values.court || 'Pending filing'],
                    ['Case Number', values.case_number || 'Not assigned'],
                    ['Opposing Party', values.opposing_party || 'Not added'],
                    // Show the exact status sent on save (payload `status: values.status`),
                    // not a value guessed from whether court details were filled in.
                    ['Case Stage', values.status || initialValues.status],
                  ].map(([label, value]) => (
                    <article className="case-review-item" key={label}>
                      <span>{label}</span>
                      <strong>{value}</strong>
                    </article>
                  ))}
                </div>
              )}

            </SectionCard>
          ))}
        </form>
      </section>

      <footer className="client-sticky-footer add-case-reference-footer">
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/cases')} to="/cases">Cancel</Link>
        <span>
          <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/cases')} to="/cases"><ArrowLeft size={15} />Back</Link>
          {!id && <button className="secondary-button" onClick={handleSaveDraft} type="button"><Save size={16} />Save Draft</button>}
          <button className="primary-button local-action-flow" disabled={loading} form="add-case-form" type="submit">{id ? 'Update Case' : 'Create Case'} <ArrowRight size={16} /></button>
        </span>
      </footer>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Case action status" aria-modal="true" role="dialog">
            {flow === 'confirm' && <><div className="action-modal-heading"><span className="action-modal-icon"><CircleHelp size={21} /></span><div><strong>{id ? 'Update Case?' : 'Create Case?'}</strong><p>Please confirm that the case information is correct.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="primary-button local-action-flow" onClick={handleConfirm} type="button">{id ? 'Update Case' : 'Create Case'}</button></div></>}
            {flow === 'saving' && <div className="action-modal-heading"><span className="action-modal-icon is-loading"><Loader2 size={21} /></span><div><strong>{id ? 'Updating Case...' : 'Creating Case...'}</strong><p>Please wait while Legal World saves the case.</p></div><div className="action-loading-bar"><span /></div></div>}
            {flow === 'success' && <><div className="action-modal-heading"><span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span><div><strong>Case Saved Successfully</strong><p>The case has been saved and is ready for management.</p></div></div><div className="action-modal-actions">
              {/* <Link className="secondary-button local-action-flow" to="/cases/opened">Open Case</Link> */}
              <button className="secondary-button local-action-flow" onClick={resetFlow} type="button">Add Another Case</button><Link className="primary-button local-action-flow" to="/cases">Go to Cases List</Link></div></>}
            {flow === 'leave' && <><div className="action-modal-heading"><span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span><div><strong>Discard unsaved changes?</strong><p>Your changes to this case have not been saved.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Stay</button><button className="primary-button case-detail-close-button local-action-flow" onClick={leaveWithoutSaving} type="button">Discard</button></div></>}
          </section>
        </div>
      )}
      {notice && <div className="action-toast" role="status">{notice}</div>}
      {saveError && <div className="action-toast action-toast-error action-toast-with-action" role="alert"><AlertTriangle size={16} /><span>{saveError}</span><button onClick={() => handleConfirm()} type="button">Retry</button></div>}
    </section>
  )
}

export default AddCase
