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
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'
import { createConflictCheck } from '../../services/conflictCheckService'

const sections = [
  ['conflict-matter', 'Matter Details', FileText, 'In progress'],
  ['conflict-parties', 'Parties', Users, 'Not started'],
  ['conflict-identity', 'Identity Details', UserRound, 'Not started'],
  ['conflict-scope', 'Search Scope', ScanSearch, 'Not started'],
  ['conflict-result', 'Result & Decision', ShieldAlert, 'Not started'],
]

const possibleMatches = [
  ['Ahmed Khan', 'Existing client', 'Civil case', 'Medium'],
  ['Rahman Family', 'Previous opposing party', 'Property matter', 'High'],
  ['Nova Suppliers', 'Past corporate file', 'Commercial advice', 'Low'],
]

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

function RunConflictCheck() {
  const formRef = useRef(null)
  const navigate = useNavigate()
  const [openSection, setOpenSection] = useState('conflict-matter')
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [savingError, setSavingError] = useState('')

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
      await createConflictCheck({
        check_id: `CC-${Date.now()}`,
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
        decision: String(values.get('decision') || 'Review'),
        reason_notes: String(values.get('notes') || '').trim(),
        existing_clients: values.get('existingClients') === 'on',
        opposing_parties: values.get('opposingParties') === 'on',
        closed_matters: values.get('closedMatters') === 'on',
        related_companies: values.get('relatedCompanies') === 'on',
        restricted_contacts: values.get('restrictedContacts') === 'on',
        client_portal_records: values.get('portalRecords') === 'on',
      })
      setFlow('success')
    } catch (error) {
      setSavingError(error.message || 'Unable to save conflict check.')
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
        {sections.map(([id, title, , status], index) => (
          <button className={openSection === id ? 'is-active' : ''} key={id} onClick={() => jumpToSection(id)} type="button">
            <span>{status === 'Completed' ? <CheckCircle2 size={14} /> : index + 1}</span>
            <strong>{title}</strong>
            <small>{status}</small>
          </button>
        ))}
      </nav>

      <section className="case-create-shell">
        <form aria-label="Run conflict check form" className="case-create-form client-short-form" id="run-conflict-form" ref={formRef} onSubmit={handleSubmit}>
          {sections.map(([id, title, Icon, status], index) => (
            <SectionCard icon={Icon} id={id} index={index + 1} isOpen={openSection === id} key={id} onToggle={() => toggleSection(id)} status={status} title={title}>
              {id === 'conflict-matter' && (
                <div className="form-grid case-form-grid">
                  <label><span>Prospective Client *</span><input name="clientName" placeholder="Client name" required /></label>
                  <label><span>Client Type</span><select defaultValue="Individual" name="clientType"><option>Individual</option><option>Company</option><option>Government body</option><option>Law firm referral</option></select></label>
                  <label><span>Matter Type *</span><select defaultValue="" name="matterType" required><option value="" disabled>Select matter</option><option>Civil</option><option>Criminal</option><option>Family</option><option>Property</option><option>Corporate</option><option>Tax</option><option>Service</option></select></label>
                  <label><span>Responsible Lawyer</span><select defaultValue=""><option value="" disabled>Select lawyer</option><option>Adv. Ahmad Khan</option><option>Sara Malik</option><option>Omar Raza</option></select></label>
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
                    {possibleMatches.map(([match, relation, source, risk]) => (
                      <div className="data-row" key={match}><strong>{match}</strong><span>{relation}</span><span>{source}</span><span>{risk}</span></div>
                    ))}
                  </div>
                  <div className="conflict-decision-grid">
                    <label><span>Decision</span><select defaultValue="" name="decision"><option value="" disabled>Select decision</option><option>Clear to proceed</option><option>Needs partner review</option><option>Decline matter</option><option>Obtain written consent</option></select></label>
                    <label><span>Reviewer</span><select defaultValue="" name="reviewer"><option value="" disabled>Select reviewer</option><option>Adv. Ahmad Khan</option><option>Sara Malik</option><option>Omar Raza</option></select></label>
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
          <button className="primary-button local-action-flow" form="run-conflict-form" type="submit"><CheckCircle2 size={16} />Approve Decision</button>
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
                <div className="action-modal-heading"><span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span><div><strong>Conflict Check Completed</strong><p>The conflict report has been prepared for review.</p></div></div>
                <div className="action-modal-actions"><Link className="secondary-button local-action-flow" to="/conflict-check">Open Report</Link><button className="secondary-button local-action-flow" onClick={() => { formRef.current?.reset(); setOpenSection('conflict-matter'); setFlow('idle') }} type="button">Run Another Check</button><Link className="primary-button local-action-flow" to="/conflict-check">Go to Conflict Check</Link></div>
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
