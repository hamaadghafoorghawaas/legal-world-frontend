import { Archive, CalendarDays, Check, Edit3, Eye, FileText, Landmark, MapPin, Plus, RotateCcw, Trash2, UserRound, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { baseUrl, isLoggedIn, resolveFileUrl } from '../../@utils/constants'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import { fetchBriefcaseFolders, uploadBriefcaseFiles } from '../../services/briefcaseService'
import { createHearing, deleteHearing, fetchHearings } from '../../services/hearingService'
import { formatPakistanDate, formatPakistanDateTime, pakistanDateTimeValue, pakistanToday } from '../../utils/pakistanTime'
import { COURT_OPTIONS } from '../../data/courtOptions'

const formatDate = (value) => {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' })
}

const formatDateTime = (value) => {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('en-PK', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })
}

const todayInputValue = () => pakistanToday()

// "14 Dec 2026, 9:00 PM" in Pakistan time.
// A hearing whose court time is not fixed shows its date only.
const formatHearingDate = (value, hearing) => (hearing?.time_not_fixed ? `${formatPakistanDate(value, '—')} · Time not fixed` : formatPakistanDateTime(value, '—'))
const hearingReminders = ['Same day', '1 day before', '3 days before', '7 days before']
const emptyHearingForm = (court = '') => ({ date: '', time: '', timeNotFixed: false, court, reminder: '1 day before', purpose: '', notes: '' })

const caseStatuses = ['New', 'Drafting', 'Filed', 'Under Hearing', 'Awaiting Order', 'Closed']
const hearingPurposes = ['Notice', 'Arguments', 'Evidence', 'Order', 'Bail', 'Reconciliation', 'Adjournment']
const customPurposesStorageKey = 'legal-world-hearing-purposes'

const readCustomPurposes = () => {
  try {
    const stored = JSON.parse(window.localStorage.getItem(customPurposesStorageKey) || '[]')
    return Array.isArray(stored)
      ? [...new Set(stored.map((item) => String(item || '').trim()).filter(Boolean))]
      : []
  } catch {
    return []
  }
}

function CaseDetails() {
  const { id } = useParams()
  const [caseItem, setCaseItem] = useState(null)
  const [hearings, setHearings] = useState([])
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState(() => searchParams.get('tab') || 'Overview')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [showCloseModal, setShowCloseModal] = useState(false)
  const [showReopenModal, setShowReopenModal] = useState(false)
  const [showHearingModal, setShowHearingModal] = useState(false)
  const [showTaskModal, setShowTaskModal] = useState(false)
  const [pendingDelete, setPendingDelete] = useState(null)
  const [isSaving, setIsSaving] = useState(false)
  const [closeForm, setCloseForm] = useState({ closingDate: todayInputValue(), reason: '', outcome: '', notes: '' })
  const [reopenForm, setReopenForm] = useState({ reopeningDate: todayInputValue(), reason: '' })
  const [reopenError, setReopenError] = useState('')
  const [hearingForm, setHearingForm] = useState(() => emptyHearingForm())
  const [hearingError, setHearingError] = useState('')
  const [customPurposes, setCustomPurposes] = useState(readCustomPurposes)
  const [newPurpose, setNewPurpose] = useState('')
  const [addingPurpose, setAddingPurpose] = useState(false)
  const [taskForm, setTaskForm] = useState({ description: '', dueDate: '' })
  const [taskError, setTaskError] = useState('')
  const [showDocumentModal, setShowDocumentModal] = useState(false)
  const [briefcaseFolders, setBriefcaseFolders] = useState([])
  const [documentForm, setDocumentForm] = useState({ folderId: '', file: null })
  const [documentError, setDocumentError] = useState('')
  const [historyFilter, setHistoryFilter] = useState('All')
  const [historySearch, setHistorySearch] = useState('')
  const [partyForm, setPartyForm] = useState({ name: '', side: 'opposing', role: 'Respondent', contact_details: '' })
  const [partyError, setPartyError] = useState('')
  const [showPartyForm, setShowPartyForm] = useState(false)
  const [notes, setNotes] = useState([])
  const [showNoteForm, setShowNoteForm] = useState(false)
  const [editingNoteId, setEditingNoteId] = useState(null)
  const [noteForm, setNoteForm] = useState({ subject: '', body: '' })
  // Set synchronously: a second click lands before React re-renders the
  // disabled button, so state alone cannot stop a double submit.
  const noteSavingRef = useRef(false)
  const [noteError, setNoteError] = useState('')

  const availableHearingPurposes = useMemo(
    () => [...new Set([...hearingPurposes, ...customPurposes, hearingForm.purpose].filter(Boolean))],
    [customPurposes, hearingForm.purpose],
  )

  const saveNewPurpose = () => {
    const value = newPurpose.trim().replace(/\s+/g, ' ')
    if (!value) return

    const existingPurpose = availableHearingPurposes.find((purpose) => purpose.toLocaleLowerCase() === value.toLocaleLowerCase())
    const purpose = existingPurpose || value
    if (!existingPurpose) {
      const nextPurposes = [...customPurposes, purpose]
      setCustomPurposes(nextPurposes)
      window.localStorage.setItem(customPurposesStorageKey, JSON.stringify(nextPurposes))
    }
    setHearingForm((current) => ({ ...current, purpose }))
    setNewPurpose('')
    setAddingPurpose(false)
  }

  useEffect(() => {
    fetch(`${baseUrl}/case-management/cases/${id}/`, { headers: { Authorization: `Bearer ${isLoggedIn()}` } })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(data.detail || 'Unable to load case details.')
        setCaseItem(data)
      })
      .catch((requestError) => setError(requestError.message))
  }, [id])

  useEffect(() => {
    if (!caseItem?.name) return
    fetchHearings({ case: caseItem.name }).then(setHearings).catch(() => setHearings([]))
  }, [caseItem?.name])

  useEffect(() => {
    if (!caseItem?.id) return
    fetch(`${baseUrl}/case-management/notes/?case=${caseItem.id}`, { headers: { Authorization: `Bearer ${isLoggedIn()}` } })
      .then(async (response) => {
        const data = await response.json().catch(() => [])
        if (!response.ok) throw new Error('Unable to load case notes.')
        setNotes(Array.isArray(data) ? data : data.results || [])
      })
      .catch((requestError) => setNoteError(requestError.message))
  }, [caseItem?.id])

  if (error) return <p role="alert">{error}</p>
  if (!caseItem) return <p>Loading case details...</p>

  const updateCase = async (payload) => {
    const response = await fetch(`${baseUrl}/case-management/cases/${id}/`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${isLoggedIn()}` },
      body: JSON.stringify(payload),
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.detail || data.message || 'Unable to update this case.')
    setCaseItem(data)
    return data
  }

  const restoreCase = async () => {
    setIsSaving(true)
    setNotice('')
    try {
      await updateCase({ is_archived: false })
      setNotice('Case restored to active cases.')
    } catch (requestError) {
      setNotice(requestError.message)
    } finally {
      setIsSaving(false)
    }
  }

  const saveOpposingParty = async (event) => {
    event.preventDefault()
    const name = partyForm.name.trim()
    if (!name) {
      setPartyError('Enter the party name.')
      return
    }
    setIsSaving(true)
    setPartyError('')
    try {
      await updateCase({
        opposing_parties: [...(caseItem.opposing_parties || []), { ...partyForm, name }],
      })
      setPartyForm({ name: '', side: 'opposing', role: 'Respondent', contact_details: '' })
      setShowPartyForm(false)
      setNotice(`Party added to the ${partyForm.side === 'client' ? 'client' : 'opposing'} side of this case.`)
    } catch (requestError) {
      setPartyError(requestError.message || 'Unable to add this party.')
    } finally {
      setIsSaving(false)
    }
  }

  const removeOpposingParty = async (partyId) => {
    setIsSaving(true)
    setPartyError('')
    try {
      await updateCase({ opposing_parties: (caseItem.opposing_parties || []).filter((party) => party.id !== partyId) })
      setNotice('Party removed from this case.')
    } catch (requestError) {
      setPartyError(requestError.message || 'Unable to remove this party.')
    } finally {
      setIsSaving(false)
    }
  }

  const openNoteForm = (note = null) => {
    setEditingNoteId(note?.id || null)
    setNoteForm({ subject: note?.subject || '', body: note?.body || '' })
    setNoteError('')
    setShowNoteForm(true)
  }

  const closeNoteForm = () => {
    setShowNoteForm(false)
    setEditingNoteId(null)
    setNoteForm({ subject: '', body: '' })
    setNoteError('')
  }

  const saveNote = async (event) => {
    event.preventDefault()
    if (!noteForm.subject.trim() || !noteForm.body.trim()) {
      setNoteError('Enter both a note title and details.')
      return
    }
    if (noteSavingRef.current) return
    noteSavingRef.current = true
    setIsSaving(true)
    setNoteError('')
    try {
      const payload = editingNoteId
        ? { subject: noteForm.subject.trim(), body: noteForm.body.trim() }
        : { case: caseItem.id, subject: noteForm.subject.trim(), body: noteForm.body.trim(), note_type: 'Internal', visibility: 'internal', communication_at: new Date().toISOString() }
      const response = await fetch(`${baseUrl}/case-management/notes/${editingNoteId ? `${editingNoteId}/` : ''}`, { method: editingNoteId ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${isLoggedIn()}` }, body: JSON.stringify(payload) })
      const note = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(note.detail || 'Unable to save this note.')
      setNotes((current) => editingNoteId ? current.map((item) => item.id === note.id ? note : item) : [note, ...current])
      setNotice(editingNoteId ? 'Case note updated.' : 'Case note added.')
      closeNoteForm()
    } catch (requestError) {
      setNoteError(requestError.message || 'Unable to save this note.')
    } finally {
      noteSavingRef.current = false
      setIsSaving(false)
    }
  }

  const deleteNote = async (noteId) => {
    setIsSaving(true)
    setNoteError('')
    try {
      const response = await fetch(`${baseUrl}/case-management/notes/${noteId}/`, { method: 'DELETE', headers: { Authorization: `Bearer ${isLoggedIn()}` } })
      if (!response.ok) throw new Error('Unable to delete this note.')
      setNotes((current) => current.filter((note) => note.id !== noteId))
      setNotice('Case note deleted.')
    } catch (requestError) {
      setNoteError(requestError.message || 'Unable to delete this note.')
    } finally {
      setIsSaving(false)
    }
  }

  const changeStatus = async (status) => {
    if (status === 'Closed') {
      setShowCloseModal(true)
      return
    }
    setIsSaving(true)
    setNotice('')
    try {
      await updateCase({ status })
      setNotice('Case status updated.')
    } catch (requestError) {
      setNotice(requestError.message)
    } finally {
      setIsSaving(false)
    }
  }

  const closeCase = async (event) => {
    event.preventDefault()
    setIsSaving(true)
    setNotice('')
    try {
      await updateCase({
        status: 'Closed',
        end_date: closeForm.closingDate,
        closing_reason: closeForm.reason,
        final_outcome: closeForm.outcome,
        closing_notes: closeForm.notes,
        closed_from_status: caseItem.status || 'New',
      })
      setShowCloseModal(false)
      setNotice('Case closed successfully. Its records have been preserved.')
    } catch (requestError) {
      setNotice(requestError.message)
    } finally {
      setIsSaving(false)
    }
  }

  const openReopenModal = () => {
    setReopenForm({ reopeningDate: todayInputValue(), reason: '' })
    setReopenError('')
    setShowReopenModal(true)
  }

  const reopenCase = async (event) => {
    event.preventDefault()
    if (!reopenForm.reason.trim()) {
      setReopenError('Enter the reason for reopening this case.')
      return
    }
    setIsSaving(true)
    setReopenError('')
    try {
      await updateCase({
        status: caseItem.closed_from_status || 'New',
        matter_status: 'Open matter',
        reopening_date: reopenForm.reopeningDate,
        reopening_reason: reopenForm.reason.trim(),
      })
      setShowReopenModal(false)
      setNotice('Case reopened successfully. Closing details have been preserved in its history.')
    } catch (requestError) {
      setReopenError(requestError.message || 'Unable to reopen this case.')
    } finally {
      setIsSaving(false)
    }
  }

  const saveHearing = async (event) => {
    event.preventDefault()
    setIsSaving(true)
    setNotice('')
    setHearingError('')
    const missing = [!hearingForm.court.trim() && 'court', !hearingForm.timeNotFixed && !hearingForm.time && 'time (or tick "Time not fixed")'].filter(Boolean)
    if (missing.length) {
      setHearingError(`Hearing not saved: enter the ${missing.join(' and ')}.`)
      setIsSaving(false)
      return
    }
    try {
      const createdHearing = await createHearing({
        case_id: Number(caseItem.id),
        client_id: caseItem.client || null,
        case_title: caseItem.name,
        case_number: caseItem.case_number || '',
        city: caseItem.city || '',
        // Typed times are Pakistan time. A date-only hearing is stored by the
        // server at 09:00 that day and shown as "Time not fixed".
        hearing_datetime: pakistanDateTimeValue(hearingForm.date, hearingForm.timeNotFixed ? '09:00' : hearingForm.time),
        time_not_fixed: hearingForm.timeNotFixed,
        court_forum: hearingForm.court.trim(),
        purpose: hearingForm.purpose,
        notes: hearingForm.notes.trim(),
        reminder: hearingForm.reminder,
        preparation_status: 'Pending',
      })
      setHearings((current) => [...current.filter((hearing) => hearing.id !== createdHearing.id), createdHearing].sort((first, second) => new Date(first.hearing_datetime) - new Date(second.hearing_datetime)))
      const refreshedHearings = await fetchHearings({ case: caseItem.name })
      setHearings(refreshedHearings)
      setHearingForm(emptyHearingForm(caseItem.court || ''))
      setShowHearingModal(false)
      setNotice(`Hearing added for ${formatHearingDate(createdHearing.hearing_datetime, createdHearing)} at ${createdHearing.court_forum}. Reminder: ${createdHearing.reminder || hearingForm.reminder}.`)
    } catch (requestError) {
      setHearingError(requestError.message || 'Unable to save this hearing.')
    } finally {
      setIsSaving(false)
    }
  }

  const openHearingModal = () => {
    setHearingError('')
    setHearingForm(emptyHearingForm(caseItem?.court || ''))
    setNewPurpose('')
    setAddingPurpose(false)
    setShowHearingModal(true)
  }

  const openTaskModal = () => {
    setTaskError('')
    setTaskForm({ description: '', dueDate: '' })
    setShowTaskModal(true)
  }

  const saveTask = async (event) => {
    event.preventDefault()
    setIsSaving(true)
    setTaskError('')
    try {
      const response = await fetch(`${baseUrl}/case-management/cases/${id}/tasks/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${isLoggedIn()}` },
        body: JSON.stringify({ description: taskForm.description.trim(), due_date: taskForm.dueDate }),
      })
      const task = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(task.detail || task.message || 'Unable to create this task.')
      setCaseItem((current) => ({ ...current, tasks: [...(current.tasks || []), task] }))
      setShowTaskModal(false)
      setNotice('Task added to this case.')
    } catch (requestError) {
      setTaskError(requestError.message || 'Unable to create this task.')
    } finally {
      setIsSaving(false)
    }
  }

  const completeTask = async (taskId) => {
    setIsSaving(true)
    setNotice('')
    try {
      const response = await fetch(`${baseUrl}/case-management/tasks/${taskId}/`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${isLoggedIn()}` }, body: JSON.stringify({ is_completed: true }) })
      const task = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(task.detail || 'Unable to update this task.')
      setCaseItem((current) => ({ ...current, tasks: (current.tasks || []).map((item) => item.id === task.id ? task : item) }))
      setNotice('Task marked as done.')
    } catch (requestError) { setNotice(requestError.message) } finally { setIsSaving(false) }
  }

  // A case task and its Tasks & Reminders entry are one task: Edit opens that
  // entry (linking it first for older tasks) and the editor returns here.
  const editCaseTask = async (task) => {
    let calendarId = task.calendar_task_id
    if (!calendarId) {
      setIsSaving(true)
      try {
        const response = await fetch(`${baseUrl}/case-management/tasks/${task.id}/`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${isLoggedIn()}` }, body: JSON.stringify({}) })
        const linked = await response.json().catch(() => ({}))
        if (!response.ok || !linked.calendar_task_id) throw new Error(linked.detail || 'Unable to open this task.')
        calendarId = linked.calendar_task_id
      } catch (requestError) {
        setNotice(requestError.message)
        return
      } finally {
        setIsSaving(false)
      }
    }
    const returnTo = `/cases/view/${id}?tab=Tasks`
    navigate(`/calendar/new?task=${encodeURIComponent(calendarId)}&mode=edit&returnTo=${encodeURIComponent(returnTo)}`)
  }

  const deleteCaseTask = async (taskId) => {
    setIsSaving(true)
    try {
      const response = await fetch(`${baseUrl}/case-management/tasks/${taskId}/`, { method: 'DELETE', headers: { Authorization: `Bearer ${isLoggedIn()}` } })
      if (!response.ok) throw new Error('Unable to delete this task.')
      setCaseItem((current) => ({ ...current, tasks: (current.tasks || []).filter((task) => task.id !== taskId) }))
      setNotice('Task deleted.')
      setPendingDelete(null)
    } catch (requestError) {
      setNotice(requestError.message || 'Unable to delete this task.')
    } finally {
      setIsSaving(false)
    }
  }

  const deleteCaseHearing = async (hearingId) => {
    setIsSaving(true)
    try {
      await deleteHearing(hearingId)
      setHearings((current) => current.filter((hearing) => hearing.id !== hearingId))
      setNotice('Hearing deleted.')
      setPendingDelete(null)
    } catch (requestError) {
      setNotice(requestError.message || 'Unable to delete this hearing.')
    } finally {
      setIsSaving(false)
    }
  }

  const openDocumentModal = async () => {
    setDocumentError('')
    setDocumentForm({ folderId: '', file: null })
    setShowDocumentModal(true)
    try {
      const folderData = await fetchBriefcaseFolders({ case: caseItem.name })
      const folders = Array.isArray(folderData?.results) ? folderData.results : Array.isArray(folderData) ? folderData : []
      setBriefcaseFolders(folders)
    } catch (requestError) {
      setDocumentError(requestError.message || 'Unable to load case folders.')
    }
  }

  const saveDocument = async (event) => {
    event.preventDefault()
    setIsSaving(true)
    setDocumentError('')
    try {
      const payload = new FormData()
      payload.append('folder', documentForm.folderId)
      payload.append('files', documentForm.file)
      const result = await uploadBriefcaseFiles(payload)
      const uploadedFiles = Array.isArray(result) ? result : [result]
      // Briefcase files are private and their file links expire, so the case
      // keeps the in-app document page, which checks sign-in and opens a
      // fresh link.
      const newDocuments = uploadedFiles.map((file) => ({ description: file.original_name, file: `/documents/${file.folder || documentForm.folderId}/${file.id}` }))
      // The full list is sent, so ask the server to replace it.
      await updateCase({ documents: [...(caseItem.documents || []), ...newDocuments], replace_documents: true })
      setShowDocumentModal(false)
      setNotice('Document uploaded and linked to this case.')
    } catch (requestError) {
      setDocumentError(requestError.message || 'Unable to upload this document.')
    } finally {
      setIsSaving(false)
    }
  }

  const statusTone = String(caseItem.status || '').toLowerCase().replace(/\s+/g, '-')
  const tabs = ['Overview', 'Hearings', 'Tasks', 'Documents', 'History', 'Parties', 'Notes']
  const caseInformation = [
    ['Client', caseItem.client_name || 'Not assigned'], ['Case type', caseItem.case_type || '—'], ['Court / Forum', caseItem.court || 'Not assigned'],
    ['City / District', caseItem.city || 'Not specified'], ['Case number', caseItem.case_no || caseItem.case_number || '—'], ['Opposing party', caseItem.opposing_party || 'Not recorded'],
    ['Opposing counsel', caseItem.opposing_counsel || '—'], ['Case stage', caseItem.matter_status || caseItem.status || 'Open'], ['Opening date', formatDate(caseItem.start_date)],
  ]
  // The next hearing still to come, not simply the first one on the list.
  const nextHearing = hearings
    .filter((hearing) => !['completed', 'cancelled'].includes(String(hearing.status || '').toLowerCase()))
    .filter((hearing) => new Date(hearing.hearing_datetime) >= new Date(new Date().getTime() - 60 * 60 * 1000))
    .sort((first, second) => new Date(first.hearing_datetime) - new Date(second.hearing_datetime))[0]
  const historyEntries = [
    ...hearings.map((hearing) => ({ id: `hearing-${hearing.id}`, type: 'Hearings', title: hearing.status === 'Completed' ? 'Hearing Completed' : 'Hearing Scheduled', detail: `${hearing.purpose || 'Hearing'} · ${hearing.status || 'Scheduled'}`, date: hearing.hearing_datetime, tab: 'Hearings' })),
    ...(caseItem.tasks || []).map((task) => ({ id: `task-${task.id}`, type: 'Tasks', title: task.is_completed ? 'Task Completed' : 'Task Created', detail: task.description || 'Untitled task', date: task.due_date || task.created_at || caseItem.updated_at, tab: 'Tasks' })),
    ...(caseItem.documents || []).map((document) => ({ id: `document-${document.id}`, type: 'Documents', title: 'Document Linked', detail: document.description || document.file || 'Case document', date: document.created_at || caseItem.updated_at, tab: 'Documents' })),
    { id: 'created', type: 'Case Updates', title: 'Case Record Created', detail: caseItem.status ? `Status: ${caseItem.status}` : 'Case record opened', date: caseItem.created_at || caseItem.start_date, tab: 'Overview' },
    ...((caseItem.status === 'Closed' || caseItem.closing_reason || caseItem.final_outcome) ? [{ id: 'closed', type: 'Case Updates', title: 'Case Closed', detail: caseItem.final_outcome || caseItem.closing_reason || 'Case closed', date: caseItem.end_date || caseItem.updated_at, tab: 'Overview' }] : []),
    ...(caseItem.reopening_date ? [{ id: 'reopened', type: 'Case Updates', title: 'Case Reopened', detail: caseItem.reopening_reason || 'Case reopened', date: caseItem.reopening_date, tab: 'Overview' }] : []),
  ].filter((item) => item.date).sort((first, second) => new Date(second.date) - new Date(first.date))
  const visibleHistory = historyEntries.filter((item) => (historyFilter === 'All' || item.type === historyFilter) && `${item.title} ${item.detail}`.toLowerCase().includes(historySearch.toLowerCase()))
  const renderEmpty = (title, description) => <div className="case-detail-empty"><strong>{title}</strong><span>{description}</span></div>
  const renderTab = () => {
    if (activeTab === 'Overview') return <>
      <div className="case-detail-overview-grid">
        <ContentCard title="Case information" description="Core court and matter details."><dl className="case-detail-info-list">{caseInformation.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>{caseItem.description && <p className="case-detail-summary">{caseItem.description}</p>}</ContentCard>
        <ContentCard title="At a glance" description="Key activity for this matter."><dl className="case-detail-glance-list"><div><dt>Next hearing</dt><dd>{nextHearing ? formatHearingDate(nextHearing.hearing_datetime, nextHearing) : 'Not scheduled'}</dd></div><div><dt>Pending tasks</dt><dd>{caseItem.tasks?.length || 0}</dd></div><div><dt>Documents</dt><dd>{caseItem.documents?.length || 0}</dd></div></dl><button className="primary-button case-detail-full-action" onClick={openHearingModal} type="button"><Plus size={16} />Add Hearing</button></ContentCard>
      </div>
      <ContentCard title="Filing & case references" description="Keep filing, diary and assigned case numbers together."><div className="case-reference-card"><span className="case-reference-icon"><FileText size={18} /></span><div><small>Case number</small><strong>{caseItem.case_no || caseItem.case_number || 'No case number recorded'}</strong><span>{[caseItem.court, caseItem.city].filter(Boolean).join(' · ') || 'Court and city not recorded'}</span></div></div><p className="case-reference-note">References are optional. Adding or removing a reference is recorded in Case History.</p></ContentCard>
    </>
    if (activeTab === 'Hearings') return <ContentCard title="Hearing Tracker" description="Record past and upcoming court hearings." action={<button className="primary-button" onClick={openHearingModal} type="button"><Plus size={17} />Add Hearing</button>}><div className="case-hearing-tracker">{hearings.length ? hearings.map((hearing) => <article className="case-work-row case-hearing-row" key={hearing.id}><span className="case-work-row-icon" aria-hidden="true"><CalendarDays size={19} /></span><div className="case-work-row-content"><strong>{formatHearingDate(hearing.hearing_datetime, hearing)} · {hearing.purpose || 'Hearing'}</strong><small>{hearing.court_forum || caseItem.court || 'Court not specified'}{hearing.notes ? ` · ${hearing.notes}` : ''}</small></div><span className="case-work-status">{hearing.status || 'Scheduled'}</span><div className="case-work-row-actions"><Link className="secondary-button local-action-flow" to={`/court-deadlines/${hearing.id}`}><Edit3 size={15} />Edit</Link><button className="secondary-button is-danger-action local-action-flow" disabled={isSaving} onClick={() => setPendingDelete({ type: 'hearing', id: hearing.id, label: hearing.purpose || 'this hearing' })} type="button"><Trash2 size={15} />Delete</button></div></article>) : renderEmpty('No hearings scheduled', 'Add the next court date to keep this matter on track.')}</div></ContentCard>
    if (activeTab === 'Tasks') return <ContentCard title="Case Tasks" description="Track your own work and deadlines." action={<button className="primary-button" onClick={openTaskModal} type="button"><Plus size={17} />Add Task</button>}><div className="case-task-tracker">{caseItem.tasks?.length ? caseItem.tasks.map((task) => <article className={`case-work-row case-task-row ${task.is_completed ? 'is-done' : ''}`} key={task.id}><span className="case-work-row-icon" aria-hidden="true"><FileText size={18} /></span><div className="case-work-row-content"><strong>{task.description || 'Untitled task'}</strong><small>{task.due_date ? `Due ${formatDate(task.due_date)}` : 'No due date'}</small></div>{task.is_completed ? <span className="case-task-complete"><Check size={15} />Done</span> : <button className="secondary-button case-task-done-button local-action-flow" disabled={isSaving} onClick={() => completeTask(task.id)} type="button"><Check size={15} />Done</button>}<div className="case-work-row-actions"><button className="secondary-button local-action-flow" disabled={isSaving} onClick={() => editCaseTask(task)} type="button"><Edit3 size={15} />Edit</button><button className="secondary-button is-danger-action local-action-flow" disabled={isSaving} onClick={() => setPendingDelete({ type: 'task', id: task.id, label: task.description || 'this task' })} type="button"><Trash2 size={15} />Delete</button></div></article>) : renderEmpty('No tasks linked', 'Add a task to keep this matter moving.')}</div></ContentCard>
    if (activeTab === 'Documents') return <ContentCard title="Case Documents" description="Link files from My Briefcase or add document references." action={<button className="primary-button" onClick={openDocumentModal} type="button"><Plus size={17} />Add Document</button>}><div className="case-document-tracker">{caseItem.documents?.length ? caseItem.documents.map((document) => <article key={document.id}><span className="case-detail-row-icon"><FileText size={17} /></span><div><strong>{document.description || document.file}</strong><small>Linked to this case</small></div>{document.file && (String(document.file).startsWith('/documents/')
  ? <Link className="case-detail-view-link" to={document.file}><Eye size={15} />View</Link>
  : <a className="case-detail-view-link" href={resolveFileUrl(document.file)} rel="noreferrer" target="_blank"><Eye size={15} />View</a>)}</article>) : renderEmpty('No linked documents yet', 'Choose a case folder and upload a document to link it here.')}</div></ContentCard>
    if (activeTab === 'Parties') {
      const additionalParties = caseItem.opposing_parties || []
      const linkedParties = [
        caseItem.client_name && { id: 'linked-client', name: caseItem.client_detail?.full_name || caseItem.client_name, side: 'client', role: 'Role not specified', detail: 'Linked from Case Details', linked: true },
        caseItem.opposing_party && { id: 'linked-opposing', name: caseItem.opposing_party, side: 'opposing', role: 'Role not specified', detail: 'Linked from Case Details', linked: true },
      ].filter(Boolean)
      const parties = [...linkedParties, ...additionalParties]
      return <ContentCard title="Case Parties" description="Parties linked to this case, including those added later." action={<span className="case-party-count">{parties.length} {parties.length === 1 ? 'Party' : 'Parties'}</span>}><div className="case-opposing-party-list">{parties.length ? parties.map((party) => {
        const isClientSide = party.side === 'client'
        return <article className={isClientSide ? 'is-client-side' : 'is-opposing-side'} key={party.id}><span className="case-party-icon"><UserRound size={17} /></span><div><span className="case-party-heading"><strong>{party.name}</strong><em className={isClientSide ? 'is-client-side' : 'is-opposing-side'}>{party.linked ? (isClientSide ? 'Your Client' : 'Opposing Party') : 'Additional Party'}</em></span><small>{party.role || 'Respondent'} · {party.detail || `Added ${formatDate(party.created_at)}`} {party.contact_details ? ` · ${party.contact_details}` : ''}</small></div>{!party.linked && <button aria-label={`Remove ${party.name}`} className="case-party-remove" disabled={isSaving} onClick={() => removeOpposingParty(party.id)} type="button"><X size={17} /></button>}</article>
      }) : renderEmpty('No parties recorded', 'Add a party from this page when needed.')}</div>{!showPartyForm && <button className="secondary-button case-add-party-button" onClick={() => { setPartyError(''); setShowPartyForm(true) }} type="button"><Plus size={17} />Add Another Party</button>}{showPartyForm && <form className="case-opposing-party-form" onSubmit={saveOpposingParty}><h3>Add Another Party</h3><p>Use this when someone joins the case after it was created.</p><label><span>Party Name *</span><input autoFocus onChange={(event) => setPartyForm((current) => ({ ...current, name: event.target.value }))} placeholder="Person, company or department" value={partyForm.name} /></label><label><span>Party Side *</span><select onChange={(event) => setPartyForm((current) => ({ ...current, side: event.target.value }))} value={partyForm.side}><option value="opposing">Opposing Side</option><option value="client">Client Side</option></select></label><label><span>Legal Role *</span><select onChange={(event) => setPartyForm((current) => ({ ...current, role: event.target.value }))} value={partyForm.role}><option>Respondent</option><option>Defendant</option><option>Plaintiff</option><option>Petitioner</option><option>Department</option><option>Other</option></select></label><label className="case-party-contact"><span>Contact Details (Optional)</span><input onChange={(event) => setPartyForm((current) => ({ ...current, contact_details: event.target.value }))} placeholder="Phone number or email" value={partyForm.contact_details} /></label><div className="case-party-form-actions"><button className="primary-button" disabled={isSaving} type="submit">Add Party</button><button className="secondary-button" disabled={isSaving} onClick={() => { setPartyError(''); setShowPartyForm(false) }} type="button">Cancel</button>{partyError && <small role="alert">{partyError}</small>}</div></form>}</ContentCard>
    }
    if (activeTab === 'Notes') return <ContentCard title="Case Notes" description="Personal observations, client instructions and important case remarks." action={<span className="case-note-count">{notes.length} {notes.length === 1 ? 'Note' : 'Notes'}</span>}><div className="case-notes-list">{notes.length ? notes.map((note) => <article key={note.id}><div className="case-note-heading"><div><strong><FileText size={14} /> {note.subject}</strong><small>{formatDateTime(note.communication_at || note.created_at)}{note.author_name ? ` · ${note.author_name}` : ''}</small></div><div className="case-note-actions"><button className="secondary-button local-action-flow" disabled={isSaving} onClick={() => openNoteForm(note)} type="button">Edit</button><button className="secondary-button local-action-flow" disabled={isSaving} onClick={() => deleteNote(note.id)} type="button">Delete</button></div></div><p>{note.body}</p></article>) : renderEmpty('No notes yet', 'Add a note to preserve observations and instructions for this case.')}</div>{!showNoteForm && <button className="primary-button case-add-note-button local-action-flow" onClick={() => openNoteForm()} type="button"><Plus size={17} />Add New Note</button>}{showNoteForm && <form className="case-note-form local-action-flow" onSubmit={saveNote}><h3>{editingNoteId ? 'Edit Case Note' : 'Add New Note'}</h3><label><span>Note Title</span><input autoFocus onChange={(event) => setNoteForm((current) => ({ ...current, subject: event.target.value }))} placeholder="e.g. Client Meeting" value={noteForm.subject} /></label><label><span>Note Details *</span><textarea onChange={(event) => setNoteForm((current) => ({ ...current, body: event.target.value }))} placeholder="Write your observations or instructions..." rows="4" value={noteForm.body} /></label><div className="case-note-form-actions"><button className="primary-button local-action-flow" aria-busy={isSaving} disabled={isSaving} type="submit">{isSaving ? 'Saving…' : editingNoteId ? 'Save Changes' : 'Save Note'}</button><button className="secondary-button local-action-flow" disabled={isSaving} onClick={closeNoteForm} type="button">Cancel</button>{noteError && <small role="alert">{noteError}</small>}</div></form>}</ContentCard>
    return <ContentCard title="Case History & Activity Timeline" description="Automatic record of case progress, hearings, tasks, documents and updates." action={<span className="case-history-count">{historyEntries.length} activit{historyEntries.length === 1 ? 'y' : 'ies'}</span>}><div className="case-history-controls"><div className="case-history-filters">{['All', 'Hearings', 'Tasks', 'Documents', 'Case Updates'].map((filter) => <button className={historyFilter === filter ? 'is-active' : ''} key={filter} onClick={() => setHistoryFilter(filter)} type="button">{filter}</button>)}</div><label className="case-history-search"><span className="sr-only">Search case history</span><input onChange={(event) => setHistorySearch(event.target.value)} placeholder="Search case history..." value={historySearch} /></label></div><div className="case-history-timeline">{visibleHistory.length ? visibleHistory.map((item) => <article key={item.id}><span className="case-history-dot" /><div className="case-history-card"><div><small>{formatDate(item.date)}</small><strong>{item.title}</strong><p>{item.detail}</p><button onClick={() => setActiveTab(item.tab)} type="button">Open {item.type} →</button></div><span className={`case-history-type is-${item.type.toLowerCase().replace(/\s+/g, '-')}`}>{item.type}</span></div></article>) : renderEmpty('No matching activity', 'Try another filter or search term.')}</div></ContentCard>
  }

  return <section className="add-case-page add-case-page--clean add-case-entry-page case-details-page" aria-label="Case details">
    <PageHeader backLabel="Back to Cases" backTo="/cases" eyebrow={`${caseItem.case_no || caseItem.case_number || `LW-C-${caseItem.id}`} · Case Details`} title={caseItem.name} description="" action={<div className="case-detail-header-actions">{caseItem.status !== 'Closed' && <label className="case-detail-status-select"><span className="sr-only">Case status</span><select disabled={isSaving} onChange={(event) => changeStatus(event.target.value)} value={caseItem.status || 'New'}>{caseStatuses.map((status) => <option key={status}>{status}</option>)}</select></label>}{caseItem.status === 'Closed' ? <button className="primary-button case-detail-reopen-button local-action-flow" disabled={isSaving} onClick={openReopenModal} type="button"><RotateCcw size={17} />Reopen Case</button> : <button className="primary-button case-detail-close-button" disabled={isSaving} onClick={() => setShowCloseModal(true)} type="button"><Check size={17} />Close Case</button>}<Link className="secondary-button" to={`/cases/edit/${caseItem.id}`}><Edit3 size={17} />Edit Case</Link></div>} />
    {caseItem.is_archived && <div className="case-archived-banner" role="status"><div><Archive size={18} /><div><strong>This case is archived</strong><p>It is hidden from active cases and the case counts. Its records are kept; restore it to work on it again.</p></div></div><button className="secondary-button local-action-flow" disabled={isSaving} onClick={restoreCase} type="button"><RotateCcw size={15} />Restore Case</button></div>}
    <div className="case-detail-meta-strip">{caseItem.is_archived && <span className="case-details-status is-pending">Archived</span>}<span className={`case-details-status is-${statusTone}`}>{caseItem.status || 'Open'}</span><span className="case-detail-stage">{caseItem.matter_status || 'Matter in progress'}</span><span><Landmark size={15} />{caseItem.court || 'Court not assigned'}</span><span><MapPin size={15} />{caseItem.city || 'City not specified'}</span><span><CalendarDays size={15} />Opened {formatDate(caseItem.start_date)}</span></div>
    <nav className="case-detail-tabs" aria-label="Case detail sections" role="tablist">{tabs.map((tab) => <button aria-selected={activeTab === tab} className={activeTab === tab ? 'is-active' : ''} key={tab} onClick={() => setActiveTab(tab)} role="tab" type="button">{tab}</button>)}</nav>
    <div className="case-detail-tab-panel" role="tabpanel">{renderTab()}</div>
    {notice && <div className="action-toast" role="status">{notice}</div>}
    {showHearingModal && <div className="action-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !isSaving) setShowHearingModal(false) }} role="presentation">
      <section aria-labelledby="add-hearing-title" aria-modal="true" className="action-modal add-hearing-modal" role="dialog">
        <form onSubmit={saveHearing}>
          <h2 id="add-hearing-title">Add Hearing</h2>
          <label className="close-case-field"><span className="close-case-label">Hearing Date <b>*</b></span><input min={todayInputValue()} onChange={(event) => setHearingForm((current) => ({ ...current, date: event.target.value }))} required type="date" value={hearingForm.date} /></label>
          <div className="close-case-field hearing-time-field">
            <label><span className="close-case-label">Time (Pakistan) {!hearingForm.timeNotFixed && <b>*</b>}</span><input disabled={hearingForm.timeNotFixed} onChange={(event) => setHearingForm((current) => ({ ...current, time: event.target.value }))} required={!hearingForm.timeNotFixed} type="time" value={hearingForm.timeNotFixed ? '' : hearingForm.time} /></label>
            <label className="hearing-time-not-fixed"><input checked={hearingForm.timeNotFixed} onChange={(event) => setHearingForm((current) => ({ ...current, timeNotFixed: event.target.checked }))} type="checkbox" />Time not fixed</label>
          </div>
          <label className="close-case-field"><span className="close-case-label">Court / Forum <b>*</b></span><input list="case-hearing-courts" onChange={(event) => setHearingForm((current) => ({ ...current, court: event.target.value }))} placeholder="Select or type a court" required value={hearingForm.court} /><datalist id="case-hearing-courts">{COURT_OPTIONS.map((court) => <option key={court} value={court} />)}</datalist>{caseItem.court && hearingForm.court === caseItem.court && <small className="hearing-field-hint">From this case</small>}</label>
          <label className="close-case-field"><span className="close-case-label">Reminder</span><select onChange={(event) => setHearingForm((current) => ({ ...current, reminder: event.target.value }))} value={hearingForm.reminder}>{hearingReminders.map((reminder) => <option key={reminder}>{reminder}</option>)}</select></label>
          <div className="close-case-field hearing-purpose-field">
            <span className="close-case-label">Purpose <em>(Optional)</em></span>
            <div className="hearing-purpose-select-control">
              
              <select onChange={(event) => setHearingForm((current) => ({ ...current, purpose: event.target.value }))} value={hearingForm.purpose}>
                <option value="">Select purpose</option>
                {availableHearingPurposes.map((purpose) => <option key={purpose}>{purpose}</option>)}
              </select>
              <button aria-expanded={addingPurpose} aria-label="Add new purpose" className="add-hearing-purpose-button" disabled={isSaving} onClick={() => setAddingPurpose((current) => !current)} title="Add purpose" type="button"><Plus size={16} /></button>
            </div>
            {addingPurpose && <div className="hearing-purpose-entry">
              <input aria-label="New hearing purpose" disabled={isSaving} maxLength={80} onChange={(event) => setNewPurpose(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); saveNewPurpose() } }} placeholder="Enter a purpose" value={newPurpose} />
              <button className="secondary-button" disabled={isSaving || !newPurpose.trim()} onClick={saveNewPurpose} type="button">Add</button>
            </div>}
          </div>
          <label className="close-case-field"><span className="close-case-label">Notes <em>(Optional)</em></span><textarea onChange={(event) => setHearingForm((current) => ({ ...current, notes: event.target.value }))} placeholder="Optional notes" rows="3" value={hearingForm.notes} /></label>
          {hearingError && <p className="hearing-form-error" role="alert">{hearingError}</p>}
          <div className="action-modal-actions"><button className="secondary-button" disabled={isSaving} onClick={() => setShowHearingModal(false)} type="button">Cancel</button><button className="primary-button local-action-flow" disabled={isSaving} type="submit">{isSaving ? 'Saving…' : 'Save'}</button></div>
        </form>
      </section>
    </div>}
    {showTaskModal && <div className="action-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !isSaving) setShowTaskModal(false) }} role="presentation"><section aria-labelledby="add-task-title" aria-modal="true" className="action-modal add-hearing-modal add-task-modal" role="dialog"><form onSubmit={saveTask}><h2 id="add-task-title">Add Task</h2><label className="close-case-field"><span className="close-case-label">Task <b>*</b></span><textarea className="case-task-description-input" onChange={(event) => { event.currentTarget.style.height = 'auto'; event.currentTarget.style.height = `${event.currentTarget.scrollHeight}px`; setTaskForm((current) => ({ ...current, description: event.target.value })) }} placeholder="e.g. Prepare written arguments" required rows="2" value={taskForm.description} /></label><label className="close-case-field"><span className="close-case-label">Due Date <b>*</b></span><input onChange={(event) => setTaskForm((current) => ({ ...current, dueDate: event.target.value }))} required type="date" value={taskForm.dueDate} /></label>{taskError && <p className="hearing-form-error" role="alert">{taskError}</p>}<div className="action-modal-actions"><button className="secondary-button" disabled={isSaving} onClick={() => setShowTaskModal(false)} type="button">Cancel</button><button className="primary-button local-action-flow" disabled={isSaving} type="submit">{isSaving ? 'Saving…' : 'Save Task'}</button></div></form></section></div>}
    {pendingDelete && <div className="action-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !isSaving) setPendingDelete(null) }} role="presentation"><section aria-labelledby="delete-case-record-title" aria-modal="true" className="action-modal close-case-modal" role="dialog"><div className="close-case-heading"><h2 id="delete-case-record-title">Delete {pendingDelete.type === 'hearing' ? 'Hearing' : 'Task'}?</h2><p className="close-case-intro">Are you sure you want to delete {pendingDelete.label}? This action cannot be undone.</p></div><div className="action-modal-actions"><button className="secondary-button" disabled={isSaving} onClick={() => setPendingDelete(null)} type="button">Cancel</button><button className="primary-button case-detail-close-button" disabled={isSaving} onClick={() => pendingDelete.type === 'hearing' ? deleteCaseHearing(pendingDelete.id) : deleteCaseTask(pendingDelete.id)} type="button"><Trash2 size={17} />{isSaving ? 'Deleting…' : 'Delete'}</button></div></section></div>}
    {showDocumentModal && <div className="action-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !isSaving) setShowDocumentModal(false) }} role="presentation"><section aria-labelledby="add-document-title" aria-modal="true" className="action-modal add-hearing-modal add-document-modal" role="dialog"><form onSubmit={saveDocument}><h2 id="add-document-title">Add Document</h2><p className="close-case-intro">Upload a document into one of this case’s Briefcase folders. It will be linked to this case automatically.</p><label className="close-case-field"><span className="close-case-label">Folder <b>*</b></span><span className="case-folder-select-control"><select onChange={(event) => setDocumentForm((current) => ({ ...current, folderId: event.target.value }))} required value={documentForm.folderId}><option value="" disabled>{briefcaseFolders.length ? 'Select folder' : 'No case folders available'}</option>{briefcaseFolders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}</select>{!briefcaseFolders.length && <Link aria-label="Create case folder" className="create-case-folder-button local-action-flow" title="Create folder" to={`/documents/create-folder?client=${encodeURIComponent(caseItem.client_detail?.id || caseItem.client || '')}&case=${encodeURIComponent(caseItem.id)}&returnTo=${encodeURIComponent(`/cases/view/${caseItem.id}`)}`}><Plus size={18} /></Link>}</span></label><label className="close-case-field"><span className="close-case-label">Document <b>*</b></span><input accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.xlsx,.xls" onChange={(event) => setDocumentForm((current) => ({ ...current, file: event.target.files?.[0] || null }))} required type="file" /></label>{documentError && <p className="hearing-form-error" role="alert">{documentError}</p>}<div className="action-modal-actions"><button className="secondary-button" disabled={isSaving} onClick={() => setShowDocumentModal(false)} type="button">Cancel</button><button className="primary-button local-action-flow" disabled={isSaving || !briefcaseFolders.length} type="submit">{isSaving ? 'Uploading…' : 'Upload & Link'}</button></div></form></section></div>}
    {showCloseModal && <div className="action-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !isSaving) setShowCloseModal(false) }} role="presentation"><section aria-labelledby="close-case-title" aria-modal="true" className="action-modal close-case-modal" role="dialog"><form onSubmit={closeCase}><header className="close-case-heading"><h2 id="close-case-title">Close Case</h2><p className="close-case-intro">Record how this case ended. Its documents, hearings, notes and history will be preserved.</p></header><label className="close-case-field"><span className="close-case-label">Closing Date <b>*</b></span><input max={todayInputValue()} onChange={(event) => setCloseForm((current) => ({ ...current, closingDate: event.target.value }))} required type="date" value={closeForm.closingDate} /></label><label className="close-case-field"><span className="close-case-label">Closing Reason <b>*</b></span><select onChange={(event) => setCloseForm((current) => ({ ...current, reason: event.target.value }))} required value={closeForm.reason}><option value="" disabled>Select closing reason</option><option>Decided</option><option>Settled</option><option>Withdrawn</option><option>Dismissed</option><option>Transferred</option><option>Other</option></select></label><label className="close-case-field"><span className="close-case-label">Final Outcome <b>*</b></span><select onChange={(event) => setCloseForm((current) => ({ ...current, outcome: event.target.value }))} required value={closeForm.outcome}><option value="" disabled>Select final outcome</option><option>Allowed</option><option>Dismissed</option><option>Settled</option><option>Withdrawn</option><option>Partly Allowed</option><option>Other</option></select></label><label className="close-case-field"><span className="close-case-label">Closing Notes <em>(Optional)</em></span><textarea onChange={(event) => setCloseForm((current) => ({ ...current, notes: event.target.value }))} placeholder="Final remarks or instructions..." rows="3" value={closeForm.notes} /></label><div className="action-modal-actions"><button className="secondary-button" disabled={isSaving} onClick={() => setShowCloseModal(false)} type="button">Cancel</button><button className="primary-button case-detail-close-button" disabled={isSaving} type="submit"><Check size={18} />{isSaving ? 'Closing Case…' : 'Confirm & Close Case'}</button></div></form></section></div>}
    {showReopenModal && <div className="action-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !isSaving) setShowReopenModal(false) }} role="presentation"><section aria-labelledby="reopen-case-title" aria-modal="true" className="action-modal close-case-modal reopen-case-modal" role="dialog"><form onSubmit={reopenCase}><header className="close-case-heading"><h2 id="reopen-case-title">Reopen Case</h2><p className="close-case-intro">The case will become active again. All previous records and closing details will remain in history.</p></header><label className="close-case-field"><span className="close-case-label">Reopening Date <b>*</b></span><input max={todayInputValue()} onChange={(event) => setReopenForm((current) => ({ ...current, reopeningDate: event.target.value }))} required type="date" value={reopenForm.reopeningDate} /></label><label className="close-case-field"><span className="close-case-label">Reason for Reopening <b>*</b></span><textarea onChange={(event) => setReopenForm((current) => ({ ...current, reason: event.target.value }))} placeholder="Why is this case being reopened?" required rows="4" value={reopenForm.reason} /></label>{reopenError && <p className="hearing-form-error" role="alert">{reopenError}</p>}<div className="action-modal-actions"><button className="secondary-button" disabled={isSaving} onClick={() => setShowReopenModal(false)} type="button">Cancel</button><button className="primary-button case-detail-reopen-button local-action-flow" disabled={isSaving} type="submit"><RotateCcw size={18} />{isSaving ? 'Reopening…' : 'Confirm Reopen'}</button></div></form></section></div>}
  </section>
}

export default CaseDetails
