import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Eye,
  FileText,
  Landmark,
  Loader2,
  Plus,
  Save,
  Trash2,
  Upload,
  Users,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { baseUrl, isLoggedIn, resolveFileUrl } from '../../@utils/constants'
import WatchGuide from '../../components/WatchGuide'
import { isFirmWorkspace } from '../../data/workspaceAccess'

const caseTypes = ['Civil', 'Criminal', 'Family', 'Property', 'Constitutional', 'Corporate', 'Banking', 'Tax', 'Labor', 'Service', 'Rent', 'Consumer', 'Customs', 'NAB/FIA', 'Other']
const courts = ['Supreme Court of Pakistan', 'High Court', 'District & Sessions Court', 'Civil Court', 'Family Court', 'Banking Court', 'Anti-Terrorism Court', 'Labor Court', 'Consumer Court', 'SECP Tribunal', 'FBR/Tax Tribunal', 'NAB Court', 'Other Tribunal']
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

const sections = [
  ['case-conflict', 'Client & Conflict Check', 'Search and select client and check for conflicts of interest.', Users],
  ['case-info', 'Case Information', 'Matter title, dates, team, and description.', Landmark],
  ['case-court', 'Court, Police & Filing', 'Court, forum, city, and case reference fields.', Users],
  ['case-parties', 'Parties & Team', 'Opposing parties and internal case team.', Users],
  ['case-hearing', 'Hearings & Tasks', 'Initial hearing and task assignment.', CalendarClock],
  ['case-documents', 'Documents & Files', 'Upload case files and supporting documents.', Upload],
  ['case-billing', 'Billing & Approval', 'Fee setup and matter status.', Save],
]

const emptyTask = () => ({ fId: Date.now(), description: '', assigned: '', file: null })
const emptyDocument = () => ({ fId: Date.now(), description: '', file: null })

const uploadedFileName = (file) => {
  const value = file?.name || file?.original_name || file?.file_name || file?.path || file?.full_url || 'Uploaded file'
  return String(value).split('/').pop()
}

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
  end_date: '',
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

const getFileAuthHeaders = () => ({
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
    return statusFromFields([values.client, values.opposing_party])
  }

  if (sectionId === 'case-info') {
    return statusFromFields([
      values.name,
      values.case_type,
      values.priority,
      values.start_date,
      values.responsible_lawyer,
      values.description,
    ])
  }

  if (sectionId === 'case-court') {
    return statusFromFields([
      values.court,
      values.city,
      values.case_number,
      values.fir_diary,
      values.judge_bench_officer,
      values.police_station,
    ])
  }

  if (sectionId === 'case-parties') {
    return statusFromFields([
      values.opposing_party,
      values.opposing_counsel,
      ...teamRoles.map(([role]) => values[role]),
    ])
  }

  if (sectionId === 'case-hearing') {
    return statusFromFields(
      (values.tasks || []).flatMap((task) => [task.description, task.assigned, task.file]),
    )
  }

  if (sectionId === 'case-documents') {
    return statusFromFields(
      (values.documents || []).flatMap((documentItem) => [documentItem.description, documentItem.file]),
    )
  }

  if (sectionId === 'case-billing') {
    return statusFromFields([
      values.fee_arrangement,
      values.advance_retainer,
      values.approval_required,
      values.matter_status,
    ])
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
  const navigate = useNavigate()
  const { id } = useParams()
  const [clients, setClients] = useState([])
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState('')
  const [openSections, setOpenSections] = useState(['case-conflict'])
  const [teamUsers, setTeamUsers] = useState([])
  const isLawFirmWorkspace = isFirmWorkspace()
  const [values, setValues] = useState(initialValues)
  const workspaceSections = useMemo(() => sections.map((section) => (
    section[0] === 'case-billing' && !isLawFirmWorkspace
      ? [section[0], 'Billing & Matter Status', section[2], section[3]]
      : section
  )), [isLawFirmWorkspace])

  const selectedClient = useMemo(() => clients.find((client) => String(client.id) === String(values.client)), [clients, values.client])
  const sectionStatuses = useMemo(() => Object.fromEntries(
    workspaceSections.map(([sectionId]) => [sectionId, getSectionProgress(sectionId, values)]),
  ), [values, workspaceSections])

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
    if (!response.ok) throw new Error(getApiErrorMessage(data))
    return data
  }

  const setField = (field, value) => {
    setValues((current) => ({ ...current, [field]: value }))
  }

  const setPartyTeamMember = (role, memberId) => {
    setField(role, memberId)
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
      setClients(normalizeList(clientData))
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
      setValues({
        ...initialValues,
        ...data,
        assigned: data.assigned || '',
        case_type: data.case_type || data.type || '',
        client: data.client?.id || data.client || '',
        court: data.court || '',
        city: data.city || '',
        case_number: data.case_number || data.case_no || '',
        fir_diary: data.fir_diary || '',
        judge_bench_officer: data.judge_bench_officer || '',
        police_station: data.police_station || '',
        opposing_counsel: data.opposing_counsel || '',
        ...Object.fromEntries(teamRoles.map(([role]) => [role, data[role]?.id || data[role] || ''])),
        documents: data.documents?.length ? data.documents.map((item) => ({ ...item, fId: item.id || Date.now(), file: item.file ? { path: item.file, full_url: item.file } : null })) : [emptyDocument()],
        end_date: normalizeDate(data.end_date),
        start_date: normalizeDate(data.start_date),
        fee_arrangement: data.fee_arrangement || '',
        advance_retainer: data.advance_retainer ? Number(data.advance_retainer) : 0,
        approval_required: Boolean(data.approval_required),
        matter_status: data.matter_status || 'Open matter',
        status: data.status || 'New',
        tasks: data.tasks?.length ? data.tasks.map((item) => ({ ...item, assigned: item.assigned?.id || item.assigned || '', fId: item.id || Date.now(), file: item.file ? { path: item.file, full_url: item.file } : null })) : [emptyTask()],
      })
    } catch (error) {
      showNotice(error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadLookups()
    loadDetails()
  }, [id])

  useEffect(() => {
    if (!selectedClient) return
    setValues((current) => ({
      ...current,
      client_email: selectedClient.email || current.client_email,
      client_name: selectedClient.display_name || selectedClient.name || current.client_name,
      client_phone: selectedClient.phone || current.client_phone,
    }))
  }, [selectedClient])

  const uploadFile = async (file, folder = 'CaseDocument') => {
    if (!file) return null
    const payload = new FormData()
    payload.append('folder', folder)
    payload.append('file', file)
    const response = await fetch(`${baseUrl}/account/uploadfile/`, {
      body: payload,
      headers: getFileAuthHeaders(),
      method: 'POST',
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.detail || data.message || 'File upload failed.')
    return data
  }

  const updateCollection = (collection, fId, field, value) => {
    setValues((current) => ({
      ...current,
      [collection]: current[collection].map((item) => item.fId === fId ? { ...item, [field]: value } : item),
    }))
  }

  const uploadCollectionFile = async (collection, fId, file) => {
    setLoading(true)
    try {
      const uploaded = await uploadFile(file)
      updateCollection(collection, fId, 'file', uploaded)
    } catch (error) {
      showNotice(error.message)
    } finally {
      setLoading(false)
    }
  }

  const addCollectionRow = (collection) => {
    setValues((current) => ({
      ...current,
      [collection]: [...current[collection], collection === 'tasks' ? emptyTask() : emptyDocument()],
    }))
  }

  const removeCollectionRow = (collection, fId) => {
    setValues((current) => ({
      ...current,
      [collection]: current[collection].filter((item) => item.fId !== fId),
    }))
  }

  const buildPayload = () => ({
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
    ...Object.fromEntries(teamRoles.map(([role]) => [role, values[role] || null])),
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
    // Ongoing matters do not have a closing date yet. Send null (not an empty
    // string) so the optional backend date field stores a real database NULL.
    end_date: values.end_date || null,
    name: values.name,
    start_date: values.start_date,
    tasks: values.tasks
      .filter((item) => item.description || item.file || item.assigned)
      .map((item) => ({
        assigned: item.assigned || undefined,
        description: item.description,
        file: item.file?.path || item.file?.full_url || item.file || null,
      })),
  })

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

  const handleConfirm = async ({ leaveAfterSave = false } = {}) => {
    setFlow('saving')
    setLoading(true)
    try {
      await apiRequest(`/case-management/cases/${id ? `${id}/` : ''}`, {
        body: JSON.stringify(buildPayload()),
        method: id ? 'PUT' : 'POST',
      })
      if (leaveAfterSave) {
        navigate(leaveTarget ?? '/cases')
        return
      }
      setFlow('success')
    } catch (error) {
      setFlow('idle')
      showNotice(error.message)
    } finally {
      setLoading(false)
    }
  }

  const hasUnsavedChanges = () => JSON.stringify(values) !== JSON.stringify(initialValues)

  const requestLeave = (event, target) => {
    if (!hasUnsavedChanges()) return
    event.preventDefault()
    setLeaveTarget(target)
    setFlow('leave')
  }

  const resetFlow = () => {
    setValues(initialValues)
    setOpenSections(['case-conflict'])
    setFlow('idle')
  }

  const leaveWithoutSaving = () => navigate(leaveTarget ?? '/cases')

  return (
    <section className="add-case-page add-case-page--clean add-case-entry-page add-case-reference-page" aria-label={`${id ? 'Edit' : 'Add'} case workspace`}>
      <header className="add-case-header">
        <div>
          <Link className="add-case-back local-action-flow" onClick={(event) => requestLeave(event, '/cases')} to="/cases"><ArrowLeft size={14} />Back to Cases</Link>
          <h1>{id ? 'Edit Case' : 'Add Case'}</h1>
          <p>Open a matter with client, court, parties, hearings, tasks, documents, billing, and approvals in one place.</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="AddCase" />
          <Link className="secondary-button" to="/cases/draft-saved"><Save size={16} />Save Draft</Link>
        </div>
      </header>

      <nav className="add-case-progress" aria-label="Add case progress">
        {workspaceSections.map((section, index) => (
          <button className={`${openSections.includes(section[0]) ? 'is-active' : ''} ${sectionStatuses[section[0]] === 'Completed' ? 'is-complete' : ''}`.trim()} key={section[0]} onClick={() => toggleSection(section[0])} type="button">
            <span>{sectionStatuses[section[0]] === 'Completed' ? <CheckCircle2 size={14} /> : index + 1}</span>
            <strong>{section[1]}</strong>
            <small>{sectionStatuses[section[0]]}</small>
          </button>
        ))}
      </nav>

      <section className="case-create-shell">
        <form aria-label="Add case form" className="case-create-form client-short-form" id="add-case-form" ref={formRef} onSubmit={handleSubmit}>
          {workspaceSections.map(([sectionId, title, description, Icon], index) => (
            <SectionCard description={description} icon={Icon} id={sectionId} index={index + 1} isOpen={openSections.includes(sectionId)} key={sectionId} onToggle={() => toggleSection(sectionId)} status={sectionStatuses[sectionId]} title={title}>
              {sectionId === 'case-conflict' && (
                <div className="form-grid case-form-grid">
                  <label className="case-client-select"><span>Select Client</span>
                    <select onChange={(event) => setField('client', event.target.value)} value={values.client}>
                      <option value="">Select existing client</option>
                      {clients.map((client) => <option key={client.id} value={client.id}>{client.display_name || client.name || `Client ${client.id}`}</option>)}
                    </select>
                  </label>
                  {/* <label><span>Client Name </span><input disabled placeholder="Client name"  value={values.client?.display_name || ''} /></label>{values.client?.display_name || ''}
                  <label><span>Phone</span><input onChange={(event) => setField('client_phone', event.target.value)} placeholder="+92 300 1234567" value={values.client_phone || ''} /></label>
                  <label className="case-wide"><span>Email</span><input onChange={(event) => setField('client_email', event.target.value)} placeholder="client@example.com" type="email" value={values.client_email || ''} /></label> */}
                  <label className="case-wide"><span>Conflict Parties</span><input onChange={(event) => setField('opposing_party', event.target.value)} placeholder="Add opposing party, companies, directors, etc." value={values.opposing_party || ''} /></label>
                </div>
              )}

              {sectionId === 'case-info' && (
                <div className="form-grid case-form-grid">
                  <label className="case-wide"><span>Case Title *</span><input onChange={(event) => setField('name', event.target.value)} placeholder="Enter case title" required value={values.name || ''} /></label>
                  <label><span>Case Type</span><select onChange={(event) => setField('case_type', event.target.value)} value={values.case_type || ''}><option value="">Select case type</option>{caseTypes.map((type) => <option key={type}>{type}</option>)}</select></label>
                  <label><span>Priority</span><select onChange={(event) => setField('priority', event.target.value)} value={values.priority || 'Normal'}><option>Urgent</option><option>High</option><option>Normal</option><option>Low</option></select></label>
                  <label><span>Opening Date *</span><input onChange={(event) => setField('start_date', event.target.value)} required type="date" value={values.start_date || ''} /></label>
                  <label><span>End Date</span><input onChange={(event) => setField('end_date', event.target.value)} type="date" value={values.end_date || ''} /></label>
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
                  <label className="case-wide"><span>Summary *</span><textarea onChange={(event) => setField('description', event.target.value)} placeholder="Brief facts, relief required, urgent risks, and client instructions..." required value={values.description || ''} /></label>
                </div>
              )}

              {sectionId === 'case-court' && (
                <div className="form-grid case-form-grid">
                  <label><span>Court / Forum</span><select onChange={(event) => setField('court', event.target.value)} value={values.court || ''}><option value="">Select forum</option>{courts.map((court) => <option key={court}>{court}</option>)}</select></label>
                  <label><span>City</span><input onChange={(event) => setField('city', event.target.value)} placeholder="Select city" value={values.city || ''} /></label>
                  <label><span>Case Number</span><input onChange={(event) => setField('case_number', event.target.value)} placeholder="CP-148/2026" value={values.case_number || ''} /></label>
                  <label><span>FIR / Diary Number</span><input onChange={(event) => setField('fir_diary', event.target.value)} placeholder="Enter if applicable" value={values.fir_diary || ''} /></label>
                  <label><span>Judge / Bench / Officer</span><input onChange={(event) => setField('judge_bench_officer', event.target.value)} placeholder="Enter name" value={values.judge_bench_officer || ''} /></label>
                  <label><span>Police Station</span><input onChange={(event) => setField('police_station', event.target.value)} placeholder="Enter police station (if any)" value={values.police_station || ''} /></label>
                </div>
              )}

              {sectionId === 'case-parties' && (
                <div className="form-grid case-parties-grid">
                  <label><span>Opposing Party</span><input onChange={(event) => setField('opposing_party', event.target.value)} placeholder="Name / company / department" value={values.opposing_party || ''} /></label>
                  <label><span>Opposing Counsel</span><input onChange={(event) => setField('opposing_counsel', event.target.value)} placeholder="Advocate name" value={values.opposing_counsel || ''} /></label>
                  {teamRoles
                    .filter(([role]) => isLawFirmWorkspace || role === 'responsible_lawyer')
                    .map(([role, label]) => {
                      const eligibleMembers = isLawFirmWorkspace
                        ? teamUsers.filter((member) => partyRoleKeys[role].has(getMemberRoleKey(member)))
                        : teamUsers
                      const isSoloResponsibleLawyer = !isLawFirmWorkspace && role === 'responsible_lawyer'

                      return (
                        <label key={role}>
                          <span>{label}</span>
                          <select disabled={isSoloResponsibleLawyer} onChange={(event) => setPartyTeamMember(role, event.target.value)} value={values[role] || ''}>
                            <option value="">{isSoloResponsibleLawyer ? 'Signed-in lawyer' : 'Select team member'}</option>
                            {eligibleMembers.map((member) => <option key={member.id} value={member.id}>{member.full_name || member.name || `Team ${member.id}`}</option>)}
                          </select>
                        </label>
                      )
                    })}
                </div>
              )}

              {sectionId === 'case-hearing' && (
                <div className="case-integration-list">
                  {values.tasks.map((task, index) => (
                    <article className="case-integration-card" key={task.fId}>
                      <header className="case-integration-card-head">
                        <div><span>Task {index + 1}</span><strong>Task details and attachment</strong></div>
                        {values.tasks.length > 1 && <button aria-label={`Remove task ${index + 1}`} className="case-integration-remove" onClick={() => removeCollectionRow('tasks', task.fId)} type="button"><Trash2 size={15} />Remove</button>}
                      </header>
                      <div className="case-integration-fields">
                        <label className="case-wide"><span>Task Description</span><input onChange={(event) => updateCollection('tasks', task.fId, 'description', event.target.value)} placeholder="Prepare vakalatnama / draft petition" value={task.description || ''} /></label>
                        <label><span>Assigned to</span><select onChange={(event) => updateCollection('tasks', task.fId, 'assigned', event.target.value)} value={task.assigned || ''}><option value="">Select assignee</option>{teamUsers.map((member) => <option key={member.id} value={member.id}>{member.full_name || member.name || `Team ${member.id}`}</option>)}</select></label>
                        <div className="case-attachment-field">
                          <span>Attachment <em>Optional</em></span>
                          <input id={`task-file-${task.fId}`} onChange={(event) => uploadCollectionFile('tasks', task.fId, event.target.files?.[0])} type="file" />
                          <label className="case-file-picker" htmlFor={`task-file-${task.fId}`}><Upload size={16} />{task.file ? 'Replace file' : 'Upload file'}</label>
                          {task.file && <div className="case-uploaded-file"><FileText size={16} /><span title={uploadedFileName(task.file)}>{uploadedFileName(task.file)}</span><a aria-label={`View ${uploadedFileName(task.file)}`} href={resolveFileUrl(task.file.full_url || task.file.path)} rel="noreferrer" target="_blank"><Eye size={15} />View</a></div>}
                        </div>
                      </div>
                    </article>
                  ))}
                  <button className="case-integration-add" onClick={() => addCollectionRow('tasks')} type="button"><Plus size={16} />Add another task</button>
                </div>
              )}

              {sectionId === 'case-documents' && (
                <div className="case-integration-list">
                  {values.documents.map((documentItem, index) => (
                    <article className="case-integration-card" key={documentItem.fId}>
                      <header className="case-integration-card-head">
                        <div><span>Document {index + 1}</span><strong>Document details and upload</strong></div>
                        {values.documents.length > 1 && <button aria-label={`Remove document ${index + 1}`} className="case-integration-remove" onClick={() => removeCollectionRow('documents', documentItem.fId)} type="button"><Trash2 size={15} />Remove</button>}
                      </header>
                      <div className="case-integration-fields case-document-fields">
                        <label className="case-wide"><span>Document Description</span><input onChange={(event) => updateCollection('documents', documentItem.fId, 'description', event.target.value)} placeholder="E.g. Vakalatnama, petition, affidavit" value={documentItem.description || ''} /></label>
                        <div className="case-attachment-field">
                          <span>Document file <em>Optional</em></span>
                          <input id={`document-file-${documentItem.fId}`} onChange={(event) => uploadCollectionFile('documents', documentItem.fId, event.target.files?.[0])} type="file" />
                          <label className="case-file-picker" htmlFor={`document-file-${documentItem.fId}`}><Upload size={16} />{documentItem.file ? 'Replace file' : 'Choose document'}</label>
                          {documentItem.file && <div className="case-uploaded-file"><FileText size={16} /><span title={uploadedFileName(documentItem.file)}>{uploadedFileName(documentItem.file)}</span><a aria-label={`View ${uploadedFileName(documentItem.file)}`} href={resolveFileUrl(documentItem.file.full_url || documentItem.file.path)} rel="noreferrer" target="_blank"><Eye size={15} />View</a></div>}
                        </div>
                      </div>
                    </article>
                  ))}
                  <button className="case-integration-add" onClick={() => addCollectionRow('documents')} type="button"><Plus size={16} />Add another document</button>
                </div>
              )}

              {sectionId === 'case-billing' && (
                <div className="form-grid case-form-grid">
                  <label><span>Fee Arrangement</span><select onChange={(event) => setField('fee_arrangement', event.target.value)} value={values.fee_arrangement || ''}><option value="">Select fee type</option><option>Fixed fee</option><option>Hourly</option><option>Retainer</option><option>Stage-based</option><option>Pro bono</option></select></label>
                  <label><span>Advance / Retainer</span><input type="number" onChange={(event) => setField('advance_retainer', event.target.value)} placeholder="PKR amount" value={values.advance_retainer || ''} /></label>
                  {isLawFirmWorkspace && <label><span>Approval Required?</span><select onChange={(event) => setField('approval_required', event.target.value === 'Yes')} value={values.approval_required ? 'Yes' : 'No'}><option>Yes</option><option>No</option></select></label>}
                  <label><span>Matter Status</span><select onChange={(event) => setField('matter_status', event.target.value)} value={values.matter_status || ''}><option>Draft</option>{isLawFirmWorkspace && <option>Ready for approval</option>}<option>Open matter</option></select></label>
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
          <Link className="secondary-button" to="/cases/draft-saved"><Save size={16} />Save Draft</Link>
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
            {flow === 'leave' && <><div className="action-modal-heading"><span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span><div><strong>Unsaved Case Information</strong><p>You have unsaved case information.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="secondary-button local-action-flow" onClick={leaveWithoutSaving} type="button">Leave Without Saving</button><button className="primary-button local-action-flow" onClick={() => handleConfirm({ leaveAfterSave: true })} type="button">Save & Leave</button></div></>}
          </section>
        </div>
      )}
      {notice && <div className="action-toast" role="status">{notice}</div>}
    </section>
  )
}

export default AddCase
