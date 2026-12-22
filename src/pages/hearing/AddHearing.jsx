import { pakistanDateKey, pakistanDateTimeValue, pakistanTimeValue, pakistanToday } from '../../utils/pakistanTime'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  FileText,
  Gavel,
  Loader2,
  Plus,
  Save,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { showSuccessToast } from '../../utils/appToast'
import WatchGuide from '../../components/WatchGuide'
import { COURT_OPTIONS } from '../../data/courtOptions'
import { isFirmWorkspace } from '../../data/workspaceAccess'
import {
  createHearing,
  createCustomCourt,
  fetchHearing,
  fetchHearingCases,
  fetchHearingClashes,
  fetchCustomCourts,
  updateHearing,
} from '../../services/hearingService'
import { hearingCaseTitle } from '../../utils/hearingCaseTitle'

const getSections = () => [
  ['hearing-court', 'Hearing Details', Gavel],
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
const customPurposesStorageKey = 'legal-world-hearing-purposes'
const reminders = ['Same day', '1 day before', '3 days before', '7 days before']
const hearingDraftStorageKey = 'legal-world:add-hearing-draft'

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
  reminder: '',
  preparationStatus: 'Pending',
}

function SectionCard({ id, index, title, status, icon: Icon, isOpen, onToggle, children }) {
  return (
    <section className={`case-card client-accordion add-case-ref-accordion ${isOpen ? 'is-open' : ''}`} id={id}>
      <button aria-expanded={isOpen} className="client-accordion-head" onClick={onToggle} type="button">
        <span className="case-card-title">
          <span><Icon size={18} /></span>
          <div><h2>{index}. {title}</h2></div>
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
  const [searchParams] = useSearchParams()
  const isDetailMode = Boolean(id)
  const isLawFirm = isFirmWorkspace()
  const sections = getSections()
  const [openSection, setOpenSection] = useState('hearing-court')
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [savingError, setSavingError] = useState('')
  // Set as soon as a save starts, so a quick second click cannot send a
  // second request before the "saving" state has rendered.
  const savingRef = useRef(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [detailLoading, setDetailLoading] = useState(false)
  const [savedHearingId, setSavedHearingId] = useState(id || '')
  const [hearingForm, setHearingForm] = useState(() => {
    if (!id) {
      try {
        const saved = JSON.parse(window.localStorage.getItem(hearingDraftStorageKey) || '{}')
        if (saved?.form && typeof saved.form === 'object') return { ...initialHearingForm, ...saved.form }
      } catch {
        // Ignore a stale or malformed browser draft.
      }
    }
    return { ...initialHearingForm, hearingDate: id ? '' : (searchParams.get('date') || '') }
  })
  const [draftSaved, setDraftSaved] = useState(false)
  const [initialSnapshot, setInitialSnapshot] = useState(initialHearingForm)
  const [customPurposes, setCustomPurposes] = useState(readCustomPurposes)
  const [newPurpose, setNewPurpose] = useState('')
  const [addingPurpose, setAddingPurpose] = useState(false)
  const [customCourts, setCustomCourts] = useState([])
  const [newCourt, setNewCourt] = useState('')
  const [addingCourt, setAddingCourt] = useState(false)
  const [courtError, setCourtError] = useState('')
  const [hearingClashes, setHearingClashes] = useState([])

  const [caseOptions, setCaseOptions] = useState([])
  const [casesLoading, setCasesLoading] = useState(false)
  const [casesLoaded, setCasesLoaded] = useState(false)
  const [casesError, setCasesError] = useState('')
  const [caseSearch, setCaseSearch] = useState('')

  const sectionStatuses = useMemo(() => {
    return {
      'hearing-court': statusFromFields([
        hearingForm.caseId,
        hearingForm.court,
        hearingForm.hearingDate,
      ]),
    }
  }, [hearingForm])

  const selectedCase = useMemo(
    () => caseOptions.find((item) => String(item.id) === String(hearingForm.caseId)),
    [caseOptions, hearingForm.caseId],
  )

  const hearingPurposes = useMemo(
    () => [...new Set([...purposes, ...customPurposes, hearingForm.purpose].filter(Boolean))],
    [customPurposes, hearingForm.purpose],
  )

  const hearingCourts = useMemo(
    () => [...new Set([...courts, ...customCourts.map((court) => court.name), hearingForm.court].filter(Boolean))],
    [customCourts, hearingForm.court],
  )

  const pastHearingWarning = useMemo(() => {
    if (!hearingForm.hearingDate) return ''
    if (!hearingForm.hearingTime) {
      return hearingForm.hearingDate < pakistanToday()
        ? 'This past hearing will be saved as a case-history record for review.'
        : ''
    }
    const hearingAt = new Date(pakistanDateTimeValue(hearingForm.hearingDate, hearingForm.hearingTime))
    return hearingAt < new Date()
      ? 'This hearing time has passed. It will be saved as a case-history record for review.'
      : ''
  }, [hearingForm.hearingDate, hearingForm.hearingTime])

  useEffect(() => {
    if (!hearingForm.hearingDate || !hearingForm.hearingTime) {
      setHearingClashes([])
      return undefined
    }
    let active = true
    const timer = window.setTimeout(() => {
      fetchHearingClashes({ date: hearingForm.hearingDate, time: hearingForm.hearingTime, excludeId: id })
        .then((matches) => { if (active) setHearingClashes(matches) })
        .catch(() => { if (active) setHearingClashes([]) })
    }, 250)
    return () => { active = false; window.clearTimeout(timer) }
  }, [hearingForm.hearingDate, hearingForm.hearingTime, id])

  const loadCustomCourts = async () => {
    try {
      setCustomCourts(await fetchCustomCourts())
    } catch (error) {
      setCourtError(error.message || 'Unable to load custom courts.')
    }
  }

  const saveNewCourt = async () => {
    const name = newCourt.trim().replace(/\s+/g, ' ')
    if (!name) return
    setCourtError('')
    try {
      const court = await createCustomCourt(name)
      setCustomCourts((current) => current.some((item) => item.id === court.id) ? current : [...current, court].sort((first, second) => first.name.localeCompare(second.name)))
      setHearingForm((current) => ({ ...current, court: court.name }))
      setNewCourt('')
      setAddingCourt(false)
    } catch (error) {
      setCourtError(error.message || 'Unable to add this court.')
    }
  }

  useEffect(() => { loadCustomCourts() }, [])

  const saveNewPurpose = () => {
    const value = newPurpose.trim().replace(/\s+/g, ' ')
    if (!value) return

    const existingPurpose = hearingPurposes.find((purpose) => purpose.toLocaleLowerCase() === value.toLocaleLowerCase())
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

  const updateHearingInput = (event) => {
    const { name, value } = event.target
    if (fieldErrors[name]) setFieldErrors((current) => ({ ...current, [name]: '' }))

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

  const loadCaseOptions = useCallback(async (force = false) => {
    if (casesLoading || (casesLoaded && !force)) return
    setCasesLoading(true)
    setCasesError('')
    try {
      const items = await fetchHearingCases({
        archived: false,
        page_size: 200,
        client: hearingForm.client || undefined,
      })
      setCaseOptions((Array.isArray(items) ? items : []).filter((item) => !item.is_archived))
      setCasesLoaded(true)
    } catch (error) {
      setCasesError(error.message || 'Unable to load cases.')
    } finally {
      setCasesLoading(false)
    }
  }, [casesLoading, casesLoaded, hearingForm.client])

  // Load the cases as soon as the form opens. Loading them on the first click
  // opened the native list before the request finished, so it was empty and
  // the required Case field could never be filled.
  useEffect(() => {
    if (casesLoaded || casesLoading || casesError) return undefined
    const timeoutId = window.setTimeout(() => { void loadCaseOptions() }, 0)
    return () => window.clearTimeout(timeoutId)
  }, [casesLoaded, casesLoading, casesError, loadCaseOptions])

  const visibleCaseOptions = useMemo(() => {
    // Active cases only: closed matters do not get new hearings (the case of
    // the hearing being edited stays, so the edit can still be saved).
    const activeCases = caseOptions.filter((item) => String(item.status || '').toLowerCase() !== 'closed')
    const term = caseSearch.trim().toLowerCase()
    const matches = term
      ? activeCases.filter((item) => [item.name, item.case_number, item.case_no, item.client_detail?.name, item.client_name, item.court]
        .some((value) => String(value || '').toLowerCase().includes(term)))
      : activeCases
    // Keep the chosen case in the list while searching for another one.
    if (selectedCase && !matches.includes(selectedCase)) return [selectedCase, ...matches]
    return matches
  }, [caseOptions, caseSearch, selectedCase])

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
        caseTitle: hearingCaseTitle(data),
        court: data.court_forum || '',
        city: data.city || '',
        caseNo: data.case_number || data.case_detail?.case_number || '',
        judgeBench: data.judge_bench_officer || '',
        hearingDate: pakistanDateKey(data.hearing_datetime),
        hearingTime: data.time_not_fixed ? '' : pakistanTimeValue(data.hearing_datetime),
        purpose: data.purpose || '',
        causeListNo: data.cause_list_no || '',
        hearingNotes: data.notes || '',
        appearingLawyer: data.appearing_lawyer?.id ? String(data.appearing_lawyer.id) : '',
        supportStaff: data.support_staff?.id ? String(data.support_staff.id) : '',
        reminder: data.reminder || '',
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
    } catch {
      setSavingError('Could not load this hearing. Check your connection and try again.')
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
      hearing_datetime: pakistanDateTimeValue(hearingDate, hearingTime),
      time_not_fixed: !hearingForm.hearingTime.trim(),
      purpose: hearingForm.purpose,
      notes: hearingForm.hearingNotes.trim(),
      cause_list_no: hearingForm.causeListNo.trim(),
      reminder: hearingForm.reminder || '',
      preparation_status: hearingForm.preparationStatus || 'Pending',
      ...(isLawFirm && {
        appearing_lawyer_id: hearingForm.appearingLawyer ? Number(hearingForm.appearingLawyer) : null,
        support_staff_id: hearingForm.supportStaff ? Number(hearingForm.supportStaff) : null,
      }),
    }
  }

  // Required fields, in the order they appear, with the message shown under each.
  const requiredHearingFields = [
    ['caseId', 'Choose a case.'],
    ['court', 'Choose a court.'],
    ['hearingDate', 'Choose a hearing date.'],
  ]

  const getMissingRequiredSection = () => {
    if (requiredHearingFields.some(([field]) => !hearingForm[field])) return 'hearing-court'
    return ''
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    setSavingError('')

    const missingSection = getMissingRequiredSection()
    if (missingSection) {
      // Say what is missing instead of stopping silently.
      const errors = Object.fromEntries(requiredHearingFields.filter(([field]) => !hearingForm[field]))
      setFieldErrors(errors)
      setSavingError(`Hearing not saved: ${Object.values(errors).join(' ')}`)
      jumpToSection(missingSection)
      const firstMissing = requiredHearingFields.find(([field]) => errors[field])?.[0]
      window.requestAnimationFrame(() => formRef.current?.querySelector(`[name="${firstMissing}"]`)?.focus())
      return
    }
    setFieldErrors({})

    handleConfirm()
  }

  const persistHearing = async () => {
    const payload = toPayload()
    return isDetailMode ? updateHearing(id, payload) : createHearing(payload)
  }

  const saveDraft = () => {
    if (isDetailMode) {
      setSavingError('Use Save Hearing to update an existing hearing.')
      return
    }
    window.localStorage.setItem(hearingDraftStorageKey, JSON.stringify({ form: hearingForm, savedAt: new Date().toISOString() }))
    setDraftSaved(true)
    showSuccessToast('Hearing draft saved. It will reopen when you return.')
  }

  const handleConfirm = async () => {
    if (!formRef.current || savingRef.current) return

    savingRef.current = true
    setFlow('saving')
    try {
      const response = await persistHearing()
      if (!isDetailMode) window.localStorage.removeItem(hearingDraftStorageKey)
      setSavedHearingId(String(response?.id || savedHearingId || id || ''))
      setInitialSnapshot(hearingForm)
      showSuccessToast(`Hearing ${isDetailMode ? 'updated' : 'created'} successfully.`)
      navigate('/court-deadlines', { replace: true })
    } catch {
      setSavingError('Could not save the hearing. Check your connection and try again.')
      setFlow('idle')
    } finally {
      savingRef.current = false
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

  const requestLeave = () => {}

  const saveAndLeave = async () => {
    if (savingRef.current) return
    savingRef.current = true
    setFlow('saving')
    try {
      await persistHearing()
      window.setTimeout(() => navigate(leaveTarget ?? '/court-deadlines'), 650)
    } catch {
      setSavingError('Could not save the hearing. Check your connection and try again.')
      setFlow('idle')
    } finally {
      savingRef.current = false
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
          <p>{isLawFirm ? 'Add a court date with case, court, reminder, preparation notes, and the responsible lawyer.' : 'Add a court date with case, court, reminder and notes.'}</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="AddHearing" />
        </div>
      </header>

      <section className="case-create-shell">
        <form aria-label="Add hearing form" className="case-create-form client-short-form" id="add-hearing-form" noValidate ref={formRef} onSubmit={handleSubmit}>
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
                  <div className="hearing-case-field"><label htmlFor="hearing-case-select"><span>Case *</span></label>
                    <input aria-label="Search cases" className="hearing-case-search" disabled={detailLoading || casesLoading || Boolean(casesError)} onChange={(event) => setCaseSearch(event.target.value)} placeholder="Search by case, number or client" type="search" value={caseSearch} />
                    <select disabled={detailLoading || casesLoading} id="hearing-case-select" name="caseId" onChange={updateHearingInput} required value={hearingForm.caseId}>
                      <option value="" disabled>{casesLoading ? 'Loading cases...' : visibleCaseOptions.length || caseSearch ? (visibleCaseOptions.length ? 'Select case' : 'No case matches your search') : 'No active cases. Create a case first.'}</option>
                      {visibleCaseOptions.map((item) => <option key={item.id} value={String(item.id)}>{[item.name || `Case ${item.id}`, item.case_number, item.client_detail?.name].filter(Boolean).join(' · ')}</option>)}
                    </select>
                    {fieldErrors.caseId && <small className="case-field-error" role="alert">{fieldErrors.caseId}</small>}
                    {casesError && <small role="alert">{casesError} <button className="link-button" onClick={() => { setCasesError(''); setCasesLoaded(false) }} type="button">Retry</button></small>}
                  </div>
                  <div className="hearing-purpose-field hearing-court-field"><span>Court *</span><div className="hearing-purpose-select-control"><select aria-describedby={fieldErrors.court ? 'hearing-court-error' : undefined} aria-invalid={Boolean(fieldErrors.court)} disabled={detailLoading} name="court" onChange={updateHearingInput} value={hearingForm.court}>
                    <option value="" disabled>Select court</option>
                    {hearingCourts.map((court) => <option key={court}>{court}</option>)}
                  </select><button aria-expanded={addingCourt} aria-label="Add new court" className="add-hearing-purpose-button" disabled={detailLoading} onClick={() => { setCourtError(''); setAddingCourt((current) => !current) }} title="Add court" type="button"><Plus size={16} /></button></div>{fieldErrors.court && <small className="case-field-error" id="hearing-court-error" role="alert">{fieldErrors.court}</small>}{addingCourt && <div className="hearing-purpose-entry"><input aria-label="New court name" disabled={detailLoading} maxLength={220} onChange={(event) => setNewCourt(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); saveNewCourt() } }} placeholder="Enter court name" value={newCourt} /><button className="secondary-button" disabled={detailLoading || !newCourt.trim()} onClick={saveNewCourt} type="button">Add</button></div>}{courtError && <small role="alert">{courtError}</small>}</div>
                  <label><span>Case Number <em>(Optional)</em></span><input disabled={detailLoading} name="caseNo" onChange={updateHearingInput} placeholder="e.g. Civil Suit 148/2026" value={hearingForm.caseNo} /></label>
                  <label><span>Hearing Date *</span><input disabled={detailLoading} name="hearingDate" onChange={updateHearingInput} required type="date" value={hearingForm.hearingDate} />{fieldErrors.hearingDate && <small className="case-field-error" role="alert">{fieldErrors.hearingDate}</small>}</label>
                  <label><span>Time (Pakistan) <em>(leave empty if not fixed)</em></span><input disabled={detailLoading} name="hearingTime" onChange={updateHearingInput} type="time" value={hearingForm.hearingTime} />{!hearingForm.hearingTime && <small className="is-time-not-fixed">Saved as “Time not fixed”</small>}</label>
                  {pastHearingWarning && <p className="hearing-past-warning" role="status"><AlertTriangle aria-hidden="true" size={16} />{pastHearingWarning}</p>}
                  {hearingClashes.length > 0 && <p className="hearing-clash-warning" role="status"><AlertTriangle aria-hidden="true" size={16} />You have another hearing at this time: {hearingClashes.map((hearing) => `${hearing.case_title} (${hearing.court_forum || 'court not specified'})`).join(', ')}.</p>}
                  <div className="hearing-purpose-field">
                    <span>Purpose <em>(Optional)</em></span>
                    <div className="hearing-purpose-select-control">
                      
                      <select disabled={detailLoading} name="purpose" onChange={updateHearingInput} value={hearingForm.purpose}>
                        <option value="">Select purpose</option>
                        {hearingPurposes.map((purpose) => <option key={purpose}>{purpose}</option>)}
                      </select>
                      <button aria-expanded={addingPurpose} aria-label="Add new purpose" className="add-hearing-purpose-button" disabled={detailLoading} onClick={() => setAddingPurpose((current) => !current)} title="Add purpose" type="button"><Plus size={16} /></button>
                    </div>
                    {addingPurpose && <div className="hearing-purpose-entry">
                      <input aria-label="New hearing purpose" disabled={detailLoading} maxLength={80} onChange={(event) => setNewPurpose(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); saveNewPurpose() } }} placeholder="Enter a purpose" value={newPurpose} />
                      <button className="secondary-button" disabled={detailLoading || !newPurpose.trim()} onClick={saveNewPurpose} type="button">Add</button>
                    </div>}
                  </div>
                  <label><span>Reminders <em>(optional; choose one or more)</em></span><select disabled={detailLoading} multiple name="reminder" onChange={(event) => setHearingForm((current) => ({ ...current, reminder: Array.from(event.target.selectedOptions).map((option) => option.value).filter(Boolean).join(', ') }))} size={5} value={hearingForm.reminder ? hearingForm.reminder.split(', ') : ['']}><option value="">No reminder</option>{reminders.map((item) => <option key={item} value={item}>{item}</option>)}</select><small className="is-time-not-fixed">{hearingForm.reminder || 'No reminder selected'}</small></label>
                  <label className="case-wide"><span>Preparation Notes <em>(Optional)</em></span><textarea disabled={detailLoading} name="hearingNotes" onChange={updateHearingInput} placeholder="e.g. Prepare arguments, review order, bring case file..." value={hearingForm.hearingNotes} /></label>
                  <p className="hearing-quick-entry-note">Further information—bench, judge, cause-list number, preparation checklist, order and next hearing—is available after you save this hearing.</p>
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
          <button className="secondary-button" disabled={detailLoading} onClick={saveDraft} type="button"><Save size={16} />{draftSaved ? 'Draft Saved' : 'Save Draft'}</button>
          <button aria-busy={flow === 'saving'} className="primary-button local-action-flow" disabled={detailLoading || flow === 'saving'} form="add-hearing-form" type="submit"><FileText size={16} />{flow === 'saving' ? 'Saving…' : 'Save Hearing'}</button>
        </span>
      </footer>

      {savingError && <div className="action-toast action-toast-error" role="alert"><AlertTriangle size={16} /><span>{savingError}</span></div>}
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
                  <button className="primary-button local-action-flow" disabled={flow === 'saving'} onClick={handleConfirm} type="button">Save Hearing</button>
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
