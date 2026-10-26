import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  FileText,
  Loader2,
  Save,
  ScanSearch,
  ShieldAlert,
  UserRound,
  Users,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'
import { createConflictCheck, fetchConflictCheck, fetchConflictLawyers, fetchConflictReviewers, finalizeConflictDecision } from '../../services/conflictCheckService'

const sections = [
  ['conflict-matter', 'Matter Details', FileText],
  ['conflict-parties', 'Parties', Users],
  ['conflict-identity', 'Identity Details', UserRound],
  ['conflict-scope', 'Search Scope', ScanSearch],
  ['conflict-result', 'Result & Decision', ShieldAlert],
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
      <div className="client-accordion-body" hidden={!isOpen}>{children}</div>
    </section>
  )
}

function RunConflictCheck() {
  const formRef = useRef(null)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const linkedCheckId = searchParams.get('check')
  const [openSection, setOpenSection] = useState('conflict-matter')
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [savingError, setSavingError] = useState('')
  const [result, setResult] = useState(null)
  const [reviewers, setReviewers] = useState([])
  const [lawyers, setLawyers] = useState([])
  const [lawyersLoading, setLawyersLoading] = useState(true)
  const [lawyersError, setLawyersError] = useState('')
  const [formVersion, setFormVersion] = useState(0)

  const sectionStatuses = useMemo(() => {
    const fieldValue = (name) => {
      const field = formRef.current?.elements.namedItem(name)
      if (!field) return ''
      if (field.type === 'checkbox') return field.checked
      return field.value
    }

    return {
      'conflict-matter': statusFromFields([
        fieldValue('clientName'),
        fieldValue('clientType'),
        fieldValue('matterType'),
        fieldValue('responsibleLawyer'),
        fieldValue('summary'),
      ]),
      'conflict-parties': statusFromFields([
        fieldValue('opposingParty'),
        fieldValue('relatedPersons'),
        fieldValue('relatedCompaniesList'),
        fieldValue('referral'),
      ]),
      'conflict-identity': statusFromFields([
        fieldValue('clientCnic'),
        fieldValue('opposingCnic'),
        fieldValue('ntn'),
        fieldValue('registration'),
        fieldValue('city'),
        fieldValue('policeStation'),
      ]),
      'conflict-scope': statusFromFields([
        fieldValue('existingClients'),
        fieldValue('opposingParties'),
        fieldValue('closedMatters'),
        fieldValue('relatedCompanies'),
        fieldValue('restrictedContacts'),
        fieldValue('portalRecords'),
      ]),
      'conflict-result': statusFromFields([
        result,
        fieldValue('decision'),
        fieldValue('reviewer'),
        fieldValue('notes'),
      ]),
    }
  }, [formVersion, result])

  useEffect(() => {
    fetchConflictReviewers().then(setReviewers).catch(() => setReviewers([]))
    fetchConflictLawyers({ page_size: 200 })
      .then(setLawyers)
      .catch((error) => {
        setLawyers([])
        setLawyersError(error.message || 'Unable to load lawyers.')
      })
      .finally(() => setLawyersLoading(false))
    setFormVersion((current) => current + 1)
  }, [])

  useEffect(() => {
    if (!linkedCheckId) return
    let cancelled = false
    fetchConflictCheck(linkedCheckId)
      .then((check) => {
        if (cancelled) return
        setResult(check)
        setOpenSection('conflict-result')
      })
      .catch((error) => {
        if (!cancelled) setSavingError(error.message || 'Unable to open the assigned conflict review.')
      })
    return () => { cancelled = true }
  }, [linkedCheckId])

  const toggleSection = (section) => setOpenSection((current) => (current === section ? '' : section))
  const jumpToSection = (section) => {
    setOpenSection(section)
    window.requestAnimationFrame(() => {
      document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }
  const scrollToFirstError = () => formRef.current?.querySelector(':invalid')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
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
    setFlow('saving')
    try {
      const values = new FormData(formRef.current)
      const created = await createConflictCheck({
        client_name: String(values.get('clientName') || '').trim(),
        client_type: String(values.get('clientType') || 'Individual'),
        matter_type: String(values.get('matterType') || '').trim(),
        opposing_party: String(values.get('opposingParty') || '').trim(),
        client_cnic: String(values.get('clientCnic') || '').trim(),
        opposing_cnic: String(values.get('opposingCnic') || '').trim(),
        ntn: String(values.get('ntn') || '').trim(),
        seck_or_registration: String(values.get('registration') || '').trim(),
        city: String(values.get('city') || '').trim(),
        police_station: String(values.get('policeStation') || '').trim(),
        short_summary: String(values.get('summary') || '').trim(),
        related_persons: String(values.get('relatedPersons') || '').trim(),
        related_companies_list: String(values.get('relatedCompaniesList') || '').trim(),
        previous_counsel_or_referral: String(values.get('referral') || '').trim(),
        reason_notes: String(values.get('notes') || '').trim(),
        existing_clients: values.get('existingClients') === 'on',
        opposing_parties: values.get('opposingParties') === 'on',
        closed_matters: values.get('closedMatters') === 'on',
        related_companies: values.get('relatedCompanies') === 'on',
        restricted_contacts: values.get('restrictedContacts') === 'on',
        client_portal_records: values.get('portalRecords') === 'on',
      })
      setResult(created)
      setOpenSection('conflict-result')
      setFlow('success')
    } catch (error) {
      setSavingError(error.message || 'Unable to save conflict check.')
      setFlow('idle')
    }
  }
  const handleDecision = async () => {
    if (!result) {
      formRef.current?.requestSubmit()
      return
    }
    const values = new FormData(formRef.current)
    const decision = String(values.get('decision') || '')
    if (!decision) {
      setSavingError('Select a decision before saving the review.')
      setOpenSection('conflict-result')
      return
    }
    setFlow('saving')
    setSavingError('')
    try {
      const updated = await finalizeConflictDecision(result.id, {
        decision,
        reviewer_id: values.get('reviewer') || null,
        reason_notes: String(values.get('notes') || '').trim(),
      })
      setResult(updated)
      setFlow('success')
    } catch (error) {
      setSavingError(error.message || 'Unable to save conflict decision.')
      setFlow('idle')
    }
  }
  const hasUnsavedChanges = () => {
    const form = formRef.current
    if (!form) return false
    return Array.from(form.elements).some((field) => {
      if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)) return false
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
  const saveAndLeave = () => {
    setFlow('saving')
    window.setTimeout(() => navigate(leaveTarget ?? '/conflict-check'), 650)
  }
  const leaveWithoutSaving = () => navigate(leaveTarget ?? '/conflict-check')

  return (
    <section className="add-case-page add-case-page--clean add-case-entry-page add-case-reference-page conflict-run-page" aria-label="Run conflict check workspace">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back local-action-flow" onClick={(event) => requestLeave(event, '/conflict-check')} to="/conflict-check"><ArrowLeft size={14} />Back to Conflict Check</Link>
          <h1>Run Conflict Check</h1>
          <p>Screen parties before accepting a new client or matter.</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="RunConflictCheck" />
        </div>
      </header>

      <nav className="add-case-progress conflict-run-progress" aria-label="Run conflict check progress">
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
        <form aria-label="Run conflict check form" className="case-create-form client-short-form" id="run-conflict-form" onChange={() => setFormVersion((current) => current + 1)} ref={formRef} onSubmit={handleSubmit}>
          {sections.map(([id, title, Icon], index) => (
            <SectionCard icon={Icon} id={id} index={index + 1} isOpen={openSection === id} key={id} onToggle={() => toggleSection(id)} status={sectionStatuses[id]} title={title}>
              {id === 'conflict-matter' && (
                <div className="form-grid case-form-grid">
                  <label><span>Prospective Client *</span><input name="clientName" placeholder="Client name" required /></label>
                  <label><span>Client Type</span><select defaultValue="Individual" name="clientType"><option>Individual</option><option>Company</option><option>Government body</option><option>Law firm referral</option></select></label>
                  <label><span>Matter Type *</span><select defaultValue="" name="matterType" required><option value="" disabled>Select matter</option><option>Civil</option><option>Criminal</option><option>Family</option><option>Property</option><option>Corporate</option><option>Tax</option><option>Service</option></select></label>
                  <label><span>Responsible Lawyer</span><select defaultValue="" disabled={lawyersLoading} name="responsibleLawyer"><option value="">{lawyersLoading ? 'Loading lawyers...' : 'Select lawyer'}</option>{lawyers.map((lawyer) => <option key={lawyer.id} value={lawyer.id}>{lawyer.name || lawyer.full_name || lawyer.email}</option>)}</select>{lawyersError && <small role="alert">{lawyersError}</small>}</label>
                  <label className="case-wide"><span>Short Summary</span><textarea name="summary" placeholder="Brief facts and relief requested..." /></label>
                </div>
              )}
              {id === 'conflict-parties' && (
                <div className="form-grid case-form-grid">
                  <label><span>Opposing Party *</span><input name="opposingParty" placeholder="Name / company / department" required /></label>
                  <label><span>Related Persons</span><input name="relatedPersons" placeholder="Family, directors, partners, witnesses" /></label>
                  <label><span>Related Companies</span><input name="relatedCompaniesList" placeholder="Group companies, employers, vendors" /></label>
                  <label><span>Previous Counsel / Referral</span><input name="referral" placeholder="Optional" /></label>
                </div>
              )}
              {id === 'conflict-identity' && (
                <div className="form-grid case-form-grid">
                  <label><span>Client CNIC</span><input name="clientCnic" placeholder="42101-0000000-0" /></label>
                  <label><span>Opposing CNIC</span><input name="opposingCnic" placeholder="If known" /></label>
                  <label><span>NTN / STRN</span><input name="ntn" placeholder="For companies or tax matters" /></label>
                  <label><span>SECP / Registration No.</span><input name="registration" placeholder="For companies" /></label>
                  <label><span>City</span><input name="city" placeholder="Karachi, Lahore, Islamabad..." /></label>
                  <label><span>Police Station / Court</span><input name="policeStation" placeholder="If relevant" /></label>
                </div>
              )}
              {id === 'conflict-scope' && (
                <>
                  <div className="option-grid">
                    <label><input defaultChecked name="existingClients" type="checkbox" />Existing clients</label>
                    <label><input defaultChecked name="opposingParties" type="checkbox" />Opposing parties</label>
                    <label><input defaultChecked name="closedMatters" type="checkbox" />Closed matters</label>
                    <label><input defaultChecked name="relatedCompanies" type="checkbox" />Related companies</label>
                    <label><input defaultChecked name="restrictedContacts" type="checkbox" />Restricted contacts</label>
                    <label><input name="portalRecords" type="checkbox" />Client portal records</label>
                  </div>
                  <div className="case-inline-actions">
                    <button className="primary-button local-action-flow" type="submit"><ScanSearch size={16} />Run Conflict Check</button>
                    <small className="case-status-dot">Ready to search</small>
                  </div>
                </>
              )}
              {id === 'conflict-result' && (
                <>
                  <div className="data-table conflict-match-table" aria-label="Possible conflict matches">
                    <div className="data-row data-head"><span>Match</span><span>Relationship</span><span>Source</span><span>Risk</span></div>
                    {!result && <p className="cases-table-placeholder">Run the check to search the firm’s clients and cases.</p>}
                    {result && result.matches?.length === 0 && <p className="cases-table-placeholder"><CheckCircle2 size={16} /> No matching firm records found.</p>}
                    {result?.matches?.map((match, index) => (
                      <div className="data-row" key={`${match.source_type}-${match.source_id}-${index}`}><strong>{match.name}</strong><span>{match.relationship}</span><span>{match.source}</span><span>{match.risk}</span></div>
                    ))}
                  </div>
                  {result && <p className="case-status-dot">Result: {result.risk} · {result.matches?.length || 0} possible match{result.matches?.length === 1 ? '' : 'es'} · {result.check_id}</p>}
                  <div className="conflict-decision-grid">
                    <label><span>Decision</span><select defaultValue="" name="decision"><option value="" disabled>Select decision</option><option value="Approved">Approve</option><option value="Partner Review">Needs partner review</option><option value="Hold">Hold / obtain written consent</option><option value="Decline">Decline matter</option></select></label>
                    <label><span>Reviewer</span><select defaultValue="" name="reviewer"><option value="">Select reviewer</option>{reviewers.map((lawyer) => <option key={lawyer.id} value={lawyer.id}>{lawyer.name || lawyer.full_name || lawyer.email}</option>)}</select></label>
                    <label className="case-wide"><span>Reason / Notes</span><textarea name="notes" placeholder="Record why the matter is approved, reviewed, or declined..." /></label>
                  </div>
                </>
              )}
            </SectionCard>
          ))}
        </form>
      </section>

      <footer className="client-sticky-footer add-case-reference-footer">
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/conflict-check')} to="/conflict-check"><ArrowLeft size={15} />Back</Link>
        <span>
          <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/conflict-check')} to="/conflict-check">Cancel</Link>
          <button className="secondary-button" type="button"><Save size={16} />Save Report</button>
          <button className="primary-button local-action-flow" onClick={handleDecision} type="button"><CheckCircle2 size={16} />{result ? 'Save Decision' : 'Run Check'}</button>
        </span>
      </footer>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Conflict check action status" aria-modal="true" role="dialog">
            {flow === 'confirm' && (
              <>
                <div className="action-modal-heading"><span className="action-modal-icon"><CircleHelp size={21} /></span><div><strong>Run Check?</strong><p>Please confirm the conflict check information before continuing.</p></div></div>
                <div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="primary-button local-action-flow" onClick={handleConfirm} type="button">Run Check</button></div>
              </>
            )}
            {flow === 'saving' && <div className="action-modal-heading"><span className="action-modal-icon is-loading"><Loader2 size={21} /></span><div><strong>Running Check...</strong><p>Please wait while Legal World checks possible conflicts.</p></div><div className="action-loading-bar"><span /></div></div>}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading"><span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span><div><strong>Conflict Check Completed</strong><p>{result ? `${result.risk}: ${result.matches?.length || 0} possible match${result.matches?.length === 1 ? '' : 'es'} found.` : 'The conflict report has been prepared for review.'}</p></div></div>
                <div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Review Result</button><button className="secondary-button local-action-flow" onClick={() => { formRef.current?.reset(); setResult(null); setFormVersion((current) => current + 1); setOpenSection('conflict-matter'); setFlow('idle') }} type="button">Run Another Check</button><Link className="primary-button local-action-flow" to="/conflict-check">Go to Register</Link></div>
              </>
            )}
            {flow === 'leave' && (
              <>
                <div className="action-modal-heading"><span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span><div><strong>Unsaved Conflict Check</strong><p>You have unsaved conflict check details.</p></div></div>
                <div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="secondary-button local-action-flow" onClick={leaveWithoutSaving} type="button">Leave Without Saving</button><button className="primary-button local-action-flow" onClick={saveAndLeave} type="button">Save & Leave</button></div>
              </>
            )}
          </section>
        </div>
      )}
      {savingError && <p className="action-toast" role="alert">{savingError}</p>}
    </section>
  )
}

export default RunConflictCheck
