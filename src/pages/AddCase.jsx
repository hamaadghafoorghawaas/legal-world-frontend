import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Landmark,
  Loader2,
  Save,
  Upload,
  Users,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import WatchGuide from '../components/WatchGuide'

const caseTypes = [
  'Civil',
  'Criminal',
  'Family',
  'Property',
  'Constitutional',
  'Corporate',
  'Banking',
  'Tax',
  'Labor',
  'Service',
  'Rent',
  'Consumer',
  'Customs',
  'NAB/FIA',
  'Other',
]

const courts = [
  'Supreme Court of Pakistan',
  'High Court',
  'District & Sessions Court',
  'Civil Court',
  'Family Court',
  'Banking Court',
  'Anti-Terrorism Court',
  'Labor Court',
  'Consumer Court',
  'SECP Tribunal',
  'FBR/Tax Tribunal',
  'NAB Court',
  'Other Tribunal',
]

const teams = ['Responsible lawyer', 'Partner', 'Associate', 'Paralegal', 'Clerk']

const sections = [
  ['case-conflict', 'Client & Conflict Check', 'Search and select client and check for conflicts of interest.', Users, 'In progress'],
  ['case-info', 'Case Information', 'Not started', Landmark, 'Not started'],
  ['case-court', 'Court, Police & Filing', 'Not started', Users, 'Not started'],
  ['case-parties', 'Parties & Team', 'Not started', Users, 'Not started'],
  ['case-hearing', 'Hearings & Tasks', 'Not started', CalendarClock, 'Not started'],
  ['case-documents', 'Documents & Files', 'Not started', Upload, 'Not started'],
  ['case-billing', 'Billing & Approval', 'Not started', Save, 'Not started'],
]

function SectionCard({ id, index, title, description, status, icon: Icon, isOpen, onToggle, children }) {
  return (
    <section className={`case-card client-accordion add-case-ref-accordion ${isOpen ? 'is-open' : ''}`} id={id}>
      <button aria-expanded={isOpen} className="client-accordion-head" onClick={onToggle} type="button">
        <span className="case-card-title">
          <span><Icon size={18} /></span>
          <div><h2>{index}. {title}</h2><p>{description}</p></div>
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

function AddCase() {
  const formRef = useRef(null)
  const navigate = useNavigate()
  const [openSections, setOpenSections] = useState(['case-conflict', 'case-documents'])
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)

  const toggleSection = (section) => {
    setOpenSections((current) => {
      if (current.includes(section)) return current.filter((item) => item !== section)

      return [...current.slice(-1), section]
    })
  }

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

  const handleConfirm = () => {
    setFlow('saving')
    window.setTimeout(() => setFlow('success'), 750)
  }

  const resetFlow = () => {
    formRef.current?.reset()
    setOpenSections(['case-conflict', 'case-documents'])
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

  const saveAndLeave = () => {
    setFlow('saving')
    window.setTimeout(() => navigate(leaveTarget ?? '/cases'), 650)
  }

  const leaveWithoutSaving = () => {
    navigate(leaveTarget ?? '/cases')
  }

  return (
    <section className="add-case-page add-case-page--clean add-case-entry-page add-case-reference-page" aria-label="Add case workspace">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back local-action-flow" onClick={(event) => requestLeave(event, '/cases')} to="/cases"><ArrowLeft size={14} />Back to Cases</Link>
          <h1>Add Case</h1>
          <p>Open a matter with client, court, parties, hearings, tasks, documents, billing, and approvals in one place.</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="AddCase" />
          <Link className="secondary-button" to="/cases/draft-saved"><Save size={16} />Save Draft</Link>
        </div>
      </header>

      <nav className="add-case-progress" aria-label="Add case progress">
        {sections.map((section, index) => (
          <button className={index === 0 ? 'is-active' : ''} key={section[0]} onClick={() => toggleSection(section[0])} type="button">
            <span>{section[4] === 'Completed' ? <CheckCircle2 size={14} /> : index + 1}</span>
            <strong>{section[1]}</strong>
            <small>{section[4]}</small>
          </button>
        ))}
      </nav>

      <section className="case-create-shell">
        <form aria-label="Add case form" className="case-create-form client-short-form" id="add-case-form" ref={formRef} onSubmit={handleSubmit}>
          {sections.map(([id, title, description, Icon, status], index) => (
            <SectionCard
              description={description}
              icon={Icon}
              id={id}
              index={index + 1}
              isOpen={openSections.includes(id)}
              key={id}
              onToggle={() => toggleSection(id)}
              status={status}
              title={title}
            >
              {id === 'case-conflict' && (
                <div className="form-grid case-form-grid">
                  <label className="case-client-select">
                    <span>Select Client *</span>
                    <select defaultValue="" required>
                      <option value="" disabled>Select existing client</option>
                      <option>Ahmed Khan</option>
                      <option>Apex Textiles Pvt Ltd</option>
                      <option>New client</option>
                    </select>
                  </label>
                  <label>
                    <span>Client Type *</span>
                    <select defaultValue="Individual" required>
                      <option>Individual</option>
                      <option>Company</option>
                      <option>Law firm client</option>
                      <option>Government body</option>
                    </select>
                  </label>
                  <label>
                    <span>Phone</span>
                    <input placeholder="+92 300 1234567" />
                  </label>
                  <label className="case-wide">
                    <span>Email</span>
                    <input placeholder="client@example.com" />
                  </label>
                  <label className="case-wide">
                    <span>Conflict Parties</span>
                    <input placeholder="Add opposing party, companies, directors, etc." />
                  </label>
                </div>
              )}

              {id === 'case-info' && (
                <div className="form-grid case-form-grid">
                  <label className="case-wide">
                    <span>Case Title *</span>
                    <input placeholder="Enter case title" required />
                  </label>
                  <label>
                    <span>Case Type *</span>
                    <select defaultValue="" required>
                      <option value="" disabled>Select case type</option>
                      {caseTypes.map((type) => <option key={type}>{type}</option>)}
                    </select>
                  </label>
                  <label>
                    <span>Priority</span>
                    <select defaultValue="Normal">
                      <option>Urgent</option>
                      <option>High</option>
                      <option>Normal</option>
                      <option>Low</option>
                    </select>
                  </label>
                  <label>
                    <span>Opening Date *</span>
                    <input required type="date" />
                  </label>
                  <label>
                    <span>Limitation Date</span>
                    <input type="date" />
                  </label>
                  <label className="case-wide">
                    <span>Summary</span>
                    <textarea placeholder="Brief facts, relief required, urgent risks, and client instructions..." />
                  </label>
                </div>
              )}

              {id === 'case-court' && (
                <div className="form-grid case-form-grid">
                  <label>
                    <span>Court / Forum *</span>
                    <select defaultValue="" required>
                      <option value="" disabled>Select forum</option>
                      {courts.map((court) => <option key={court}>{court}</option>)}
                    </select>
                  </label>
                  <label>
                    <span>City *</span>
                    <input placeholder="Select city" required />
                  </label>
                  <label>
                    <span>Case Number</span>
                    <input placeholder="CP-148/2026" />
                  </label>
                  <label>
                    <span>FIR / Diary Number</span>
                    <input placeholder="Enter if applicable" />
                  </label>
                  <label>
                    <span>Judge / Bench / Officer</span>
                    <input placeholder="Enter name" />
                  </label>
                  <label>
                    <span>Police Station</span>
                    <input placeholder="Enter police station (if any)" />
                  </label>
                </div>
              )}

              {id === 'case-parties' && (
                <div className="form-grid case-parties-grid">
                  <label>
                    <span>Opposing Party</span>
                    <input placeholder="Name / company / department" />
                  </label>
                  <label>
                    <span>Opposing Counsel</span>
                    <input placeholder="Advocate name" />
                  </label>
                  {teams.map((team) => (
                    <label key={team}>
                      <span>{team}</span>
                      <select defaultValue="">
                        <option value="" disabled>Select team member</option>
                        <option>Sara Malik</option>
                        <option>Omar Raza</option>
                        <option>Hina Shah</option>
                        <option>Bilal Noor</option>
                      </select>
                    </label>
                  ))}
                </div>
              )}

              {id === 'case-hearing' && (
                <div className="form-grid case-form-grid">
                  <label>
                    <span>Next Hearing Date</span>
                    <input type="date" />
                  </label>
                  <label>
                    <span>Hearing Purpose</span>
                    <input placeholder="Notice, arguments, evidence..." />
                  </label>
                  <label className="case-wide">
                    <span>First Task</span>
                    <input placeholder="Prepare vakalatnama / draft petition" />
                  </label>
                  <label>
                    <span>Task Due Date</span>
                    <input type="date" />
                  </label>
                  <label>
                    <span>Reminder</span>
                    <select defaultValue="3 days before">
                      <option>Same day</option>
                      <option>1 day before</option>
                      <option>3 days before</option>
                      <option>7 days before</option>
                    </select>
                  </label>
                </div>
              )}

              {id === 'case-documents' && (
                <div className="case-upload">
                  <Upload size={24} />
                  <strong>Drag & drop files here</strong>
                  <span>or click to browse</span>
                  <small>Supported: PDF, DOC, DOCX, JPG, PNG</small>
                  <button className="case-purple-button" type="button">Choose Files</button>
                </div>
              )}

              {id === 'case-billing' && (
                <div className="form-grid case-form-grid">
                  <label>
                    <span>Fee Arrangement *</span>
                    <select defaultValue="" required>
                      <option value="" disabled>Select fee type</option>
                      <option>Fixed fee</option>
                      <option>Hourly</option>
                      <option>Retainer</option>
                      <option>Stage-based</option>
                      <option>Pro bono</option>
                    </select>
                  </label>
                  <label>
                    <span>Advance / Retainer</span>
                    <input placeholder="PKR amount" />
                  </label>
                  <label>
                    <span>Approval Required?</span>
                    <select defaultValue="Yes">
                      <option>Yes</option>
                      <option>No</option>
                    </select>
                  </label>
                  <label>
                    <span>Matter Status</span>
                    <select defaultValue="Draft">
                      <option>Draft</option>
                      <option>Ready for approval</option>
                      <option>Open matter</option>
                    </select>
                  </label>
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
          <button className="primary-button local-action-flow" form="add-case-form" type="submit">Create Case <ArrowRight size={16} /></button>
        </span>
      </footer>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Case action status" aria-modal="true" role="dialog">
            {flow === 'confirm' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon"><CircleHelp size={21} /></span>
                  <div>
                    <strong>Create Case?</strong>
                    <p>Please confirm that the case information is correct before creating the case.</p>
                  </div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button>
                  <button className="primary-button local-action-flow" onClick={handleConfirm} type="button">Create Case</button>
                </div>
              </>
            )}
            {flow === 'saving' && (
              <div className="action-modal-heading">
                <span className="action-modal-icon is-loading"><Loader2 size={21} /></span>
                <div>
                  <strong>Creating Case...</strong>
                  <p>Please wait while Legal World creates the case.</p>
                </div>
                <div className="action-loading-bar"><span /></div>
              </div>
            )}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span>
                  <div>
                    <strong>Case Created Successfully</strong>
                    <p>The case has been successfully created and is ready for management.</p>
                  </div>
                </div>
                <div className="action-modal-actions">
                  <Link className="secondary-button local-action-flow" to="/cases/opened">Open Case</Link>
                  <button className="secondary-button local-action-flow" onClick={resetFlow} type="button">Add Another Case</button>
                  <Link className="primary-button local-action-flow" to="/cases">Go to Cases List</Link>
                </div>
              </>
            )}
            {flow === 'leave' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span>
                  <div>
                    <strong>Unsaved Case Information</strong>
                    <p>You have unsaved case information.</p>
                  </div>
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

export default AddCase
