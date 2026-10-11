import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  FileText,
  Loader2,
  MessageSquareText,
  Mic,
  Paperclip,
  Save,
  UsersRound,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'
import useCaseOptions from '../../hooks/useCaseOptions'
import useClientOptions from '../../hooks/useClientOptions'

const sections = [
  ['communication-client', 'Client & Case', 'Link this note to the correct matter.', UsersRound, 'In progress'],
  ['communication-details', 'Communication Details', 'Capture what happened and what is next.', MessageSquareText, 'Not started'],
  ['communication-follow-up', 'Follow-up', 'Optional task and reminder.', FileText, 'Not started'],
  ['communication-attachments', 'Attachments & Voice', 'Attach files or record voice notes.', Paperclip, 'Not started'],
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

function AddCommunicationNote() {
  const formRef = useRef(null)
  const navigate = useNavigate()
  const location = useLocation()
  const { clients, clientsLoading, clientsError } = useClientOptions()
  const { cases, casesLoading, casesError } = useCaseOptions()
  const source = location.state?.source ?? 'case'
  const [openSections, setOpenSections] = useState(['communication-client', 'communication-attachments'])
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)

  const toggleSection = (section) => {
    setOpenSections((current) => {
      if (current.includes(section)) return current.filter((item) => item !== section)
      return [...current.slice(-1), section]
    })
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

  const handleSubmit = (event) => {
    event.preventDefault()

    if (!formRef.current?.reportValidity()) {
      formRef.current?.querySelector(':invalid')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }

    setFlow('confirm')
  }

  const processAction = () => {
    setFlow('saving')
    window.setTimeout(() => setFlow('success'), 750)
  }

  const saveAndLeave = () => {
    setFlow('saving')
    window.setTimeout(() => navigate(leaveTarget ?? '/communications'), 650)
  }

  const resetFlow = () => {
    formRef.current?.reset()
    setOpenSections(['communication-client', 'communication-attachments'])
    setFlow('idle')
  }

  return (
    <section className="add-case-page add-case-page--clean add-case-entry-page add-case-reference-page communication-form-page communication-reference-page" aria-label="Add communication note workspace">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back local-action-flow" onClick={(event) => requestLeave(event, '/communications')} state={{ source, preserveListState: true }} to="/communications"><ArrowLeft size={14} />Back to Communication Logs</Link>
          <h1>Add Note</h1>
          <p>Record a client communication, internal note, instruction, follow-up, or legal strategy note.</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="AddCommunicationNote" />
          <button className="primary-button local-action-flow" form="communication-note-form" type="submit"><Save size={16} />Save Note <ArrowRight size={16} /></button>
        </div>
      </header>

      <nav className="add-case-progress" aria-label="Add note progress">
        {sections.map((section, index) => (
          <button className={index === 0 ? 'is-active' : ''} key={section[0]} onClick={() => toggleSection(section[0])} type="button">
            <span>{index + 1}</span>
            <strong>{section[1]}</strong>
            <small>{section[4]}</small>
          </button>
        ))}
      </nav>

      <section className="case-create-shell">
        <form aria-label="Add communication note form" className="case-create-form client-short-form" id="communication-note-form" ref={formRef} onSubmit={handleSubmit}>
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
              {id === 'communication-client' && (
                <div className="form-grid case-form-grid">
                  <label><span>Client *</span><select defaultValue="" disabled={clientsLoading} name="client" required><option value="" disabled>{clientsLoading ? 'Loading clients...' : 'Select client'}</option>{clients.map((client) => <option key={client.id} value={String(client.id)}>{client.name || client.display_name || `Client ${client.id}`}</option>)}</select>{clientsError && <small role="alert">{clientsError}</small>}</label>
                  <label><span>Case *</span><select defaultValue="" disabled={casesLoading} name="case" required><option value="" disabled>{casesLoading ? 'Loading cases...' : 'Select case'}</option>{cases.map((caseItem) => <option key={caseItem.id} value={String(caseItem.id)}>{caseItem.name || caseItem.case_no || `Case ${caseItem.id}`}</option>)}</select>{casesError && <small role="alert">{casesError}</small>}</label>
                  <label><span>Owner *</span><select defaultValue="Sara Malik" required><option>Sara Malik</option><option>Omar Raza</option><option>Hina Shah</option><option>Bilal Noor</option></select></label>
                  <label><span>Visibility</span><select defaultValue="Internal only"><option>Internal only</option><option>Client visible update</option><option>Partner only</option></select></label>
                </div>
              )}

              {id === 'communication-details' && (
                <div className="form-grid case-form-grid">
                  <label><span>Type *</span><select defaultValue="" required><option value="" disabled>Select type</option><option>Client call</option><option>Meeting note</option><option>Email note</option><option>WhatsApp note</option><option>Client instruction</option><option>Internal note</option><option>Research note</option></select></label>
                  <label><span>Status</span><select defaultValue="Follow-up required"><option>Follow-up required</option><option>Waiting client</option><option>Completed</option><option>For partner review</option></select></label>
                  <label><span>Date *</span><input required type="date" /></label>
                  <label><span>Time</span><input type="time" /></label>
                  <label className="case-wide"><span>Subject *</span><input placeholder="Short title for this note" required /></label>
                  <label className="case-wide"><span>Note *</span><textarea placeholder="Write call summary, client instructions, internal strategy, promised next steps, or research notes..." required /></label>
                </div>
              )}

              {id === 'communication-follow-up' && (
                <>
                  <div className="option-grid">
                    <label><input defaultChecked type="checkbox" />Create follow-up task</label>
                    <label><input type="checkbox" />Notify responsible lawyer</label>
                    <label><input type="checkbox" />Send client update</label>
                    <label><input defaultChecked type="checkbox" />Keep audit record</label>
                  </div>
                  <div className="form-grid case-form-grid">
                    <label><span>Follow-up Date</span><input type="date" /></label>
                    <label><span>Reminder</span><select defaultValue="1 day before"><option>Same day</option><option>1 day before</option><option>3 days before</option><option>7 days before</option></select></label>
                  </div>
                </>
              )}

              {id === 'communication-attachments' && (
                <label className="case-upload client-upload">
                  <Paperclip size={22} />
                  <strong>Attach documents, screenshots, or audio</strong>
                  <span>PDF, DOCX, JPG, PNG, MP3, M4A supported.</span>
                  <input multiple type="file" />
                </label>
              )}
            </SectionCard>
          ))}
        </form>
      </section>

      <footer className="client-sticky-footer add-case-reference-footer">
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/communications')} state={{ source, preserveListState: true }} to="/communications">Cancel</Link>
        <span>
          <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/communications')} state={{ source, preserveListState: true }} to="/communications"><ArrowLeft size={15} />Back</Link>
          <button className="secondary-button" type="button"><Mic size={16} />Record Voice Note</button>
          <button className="primary-button local-action-flow" form="communication-note-form" type="submit"><Save size={16} />Save Note</button>
        </span>
      </footer>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Communication note action status" aria-modal="true" role="dialog">
            {flow === 'confirm' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon"><CircleHelp size={21} /></span>
                  <div><strong>Save Note?</strong><p>Please confirm the note information before saving this note.</p></div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button>
                  <button className="primary-button local-action-flow" onClick={processAction} type="button">Save Note</button>
                </div>
              </>
            )}
            {flow === 'saving' && (
              <div className="action-modal-heading">
                <span className="action-modal-icon is-loading"><Loader2 size={21} /></span>
                <div><strong>Saving Note...</strong><p>Please wait while Legal World saves the note.</p></div>
                <div className="action-loading-bar"><span /></div>
              </div>
            )}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span>
                  <div><strong>Note Saved Successfully</strong><p>The communication note has been saved.</p></div>
                </div>
                <div className="action-modal-actions">
                  <Link className="secondary-button local-action-flow" state={{ source, preserveListState: true }} to="/communications">Open Note</Link>
                  <button className="secondary-button local-action-flow" onClick={resetFlow} type="button">Add Another Note</button>
                  <Link className="primary-button local-action-flow" state={{ source, preserveListState: true }} to="/communications">Go to Communication Logs</Link>
                </div>
              </>
            )}
            {flow === 'leave' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span>
                  <div><strong>Unsaved Note Information</strong><p>You have unsaved note details.</p></div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button>
                  <button className="secondary-button local-action-flow" onClick={() => navigate(leaveTarget ?? '/communications')} type="button">Leave Without Saving</button>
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

export default AddCommunicationNote
