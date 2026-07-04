import {
  AlarmClock,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  FileText,
  Gavel,
  Loader2,
  Save,
  UserRound,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'
import { createTask } from '../../services/taskReminderService'

const sections = [
  ['task-basic', 'Task Details', FileText, 'In progress'],
  ['task-matter', 'Client & Case', Gavel, 'Not started'],
  ['task-schedule', 'Date & Reminder', AlarmClock, 'Not started'],
  ['task-assign', 'Assign', UserRound, 'Not started'],
  ['task-review', 'Final Review', CheckCircle2, 'Not started'],
]

const reviewItems = [
  ['Task Details', 'Not completed', FileText],
  ['Matter Link', 'Not selected', Gavel],
  ['Reminder', 'Not set', AlarmClock],
  ['Assignee', 'Not assigned', UserRound],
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

const toNullableId = (value) => {
  const numeric = Number(value)
  return Number.isFinite(numeric) && numeric > 0 ? numeric : null
}

function AddTask() {
  const formRef = useRef(null)
  const navigate = useNavigate()
  const [openSection, setOpenSection] = useState('task-basic')
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [savingError, setSavingError] = useState('')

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
      await createTask({
        title: String(values.get('title') || 'Task').trim(),
        task_type: String(values.get('taskType') || 'Document review'),
        description: String(values.get('notes') || '').trim(),
        client_id: toNullableId(values.get('client')),
        case_id: toNullableId(values.get('case')),
        due_date: String(values.get('dueDate') || '').trim(),
        due_time: String(values.get('dueTime') || '').trim() || null,
        reminder: String(values.get('reminder') || '1 day before'),
        repeat: String(values.get('repeat') || 'No repeat'),
        priority: String(values.get('priority') || 'Medium'),
        status: String(values.get('status') || 'Pending'),
        assigned: toNullableId(values.get('assignedLawyer')),
        support: toNullableId(values.get('supportStaff')),
        notify: String(values.get('notify') || 'Lawyer only'),
        internal_note: String(values.get('internalNote') || '').trim(),
      })
      setFlow('success')
    } catch (error) {
      setSavingError(error.message || 'Unable to save task.')
      setFlow('idle')
    }
  }

  const resetFlow = () => {
    formRef.current?.reset()
    setOpenSection('task-basic')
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
    const values = new FormData(formRef.current)
    createTask({
      title: String(values.get('title') || 'Task').trim(),
      task_type: String(values.get('taskType') || 'Document review'),
      description: String(values.get('notes') || '').trim(),
      client_id: toNullableId(values.get('client')),
      case_id: toNullableId(values.get('case')),
      due_date: String(values.get('dueDate') || '').trim(),
      due_time: String(values.get('dueTime') || '').trim() || null,
      reminder: String(values.get('reminder') || '1 day before'),
      repeat: String(values.get('repeat') || 'No repeat'),
      priority: String(values.get('priority') || 'Medium'),
      status: String(values.get('status') || 'Pending'),
      assigned: toNullableId(values.get('assignedLawyer')),
      support: toNullableId(values.get('supportStaff')),
      notify: String(values.get('notify') || 'Lawyer only'),
      internal_note: String(values.get('internalNote') || '').trim(),
    })
      .then(() => window.setTimeout(() => navigate(leaveTarget ?? '/calendar'), 650))
      .catch((error) => {
        setSavingError(error.message || 'Unable to save task.')
        setFlow('idle')
      })
  }

  const leaveWithoutSaving = () => {
    navigate(leaveTarget ?? '/calendar')
  }

  return (
    <section className="add-case-page add-case-page--clean add-case-entry-page add-case-reference-page add-task-page" aria-label="Add task workspace">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back local-action-flow" onClick={(event) => requestLeave(event, '/calendar')} to="/calendar"><ArrowLeft size={14} />Back to Tasks</Link>
          <h1>Add Task</h1>
          <p>Create a task, reminder, hearing preparation, or filing deadline.</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="AddTask" />
        </div>
      </header>

      <nav className="add-case-progress add-task-progress" aria-label="Add task progress">
        {sections.map(([id, title, , status], index) => (
          <button className={openSection === id ? 'is-active' : ''} key={id} onClick={() => jumpToSection(id)} type="button">
            <span>{status === 'Completed' ? <CheckCircle2 size={14} /> : index + 1}</span>
            <strong>{title}</strong>
            <small>{status}</small>
          </button>
        ))}
      </nav>

      <section className="case-create-shell">
        <form aria-label="Add task form" className="case-create-form client-short-form" id="add-task-form" ref={formRef} onSubmit={handleSubmit}>
          {sections.map(([id, title, Icon, status], index) => (
            <SectionCard
              icon={Icon}
              id={id}
              index={index + 1}
              isOpen={openSection === id}
              key={id}
              onToggle={() => toggleSection(id)}
              status={status}
              title={title}
            >
              {id === 'task-basic' && (
                <div className="form-grid case-form-grid">
                  <label className="case-wide"><span>Task Title *</span><input name="title" placeholder="Prepare interim application" required /></label>
                  <label><span>Task Type *</span><select defaultValue="" name="taskType" required><option value="" disabled>Select type</option><option>Legal drafting</option><option>Client meeting</option><option>Court filing</option><option>Hearing preparation</option><option>Document review</option><option>Payment follow-up</option></select></label>
                  <label><span>Priority</span><select defaultValue="Medium" name="priority"><option>High</option><option>Medium</option><option>Low</option></select></label>
                  <label className="case-wide"><span>Notes</span><textarea name="notes" placeholder="Short instructions for the lawyer or team..." /></label>
                </div>
              )}

              {id === 'task-matter' && (
                <div className="form-grid case-form-grid">
                  <label><span>Client *</span><select defaultValue="" name="client" required><option value="" disabled>Select client</option><option>Ahmed Khan</option><option>Apex Textiles</option><option>Rahman Family</option><option>John Doe</option></select></label>
                  <label><span>Case *</span><select defaultValue="" name="case" required><option value="" disabled>Select case</option><option>Khan v Federation</option><option>Apex Textiles Advisory</option><option>Estate of Rahman</option><option>John Doe v Police</option></select></label>
                  <label><span>Court / Forum</span><input name="courtForum" placeholder="High Court, Sessions Court..." /></label>
                  <label><span>Case No.</span><input name="caseNo" placeholder="CP-148/2026" /></label>
                </div>
              )}

              {id === 'task-schedule' && (
                <div className="form-grid case-form-grid">
                  <label><span>Due Date *</span><input name="dueDate" required type="date" /></label>
                  <label><span>Due Time</span><input name="dueTime" type="time" /></label>
                  <label><span>Reminder</span><select defaultValue="1 day before" name="reminder"><option>Same day</option><option>1 day before</option><option>3 days before</option><option>7 days before</option></select></label>
                  <label><span>Repeat</span><select defaultValue="No repeat" name="repeat"><option>No repeat</option><option>Daily</option><option>Weekly</option><option>Monthly</option></select></label>
                </div>
              )}

              {id === 'task-assign' && (
                <div className="form-grid case-form-grid">
                  <label><span>Assigned Lawyer *</span><select defaultValue="" name="assignedLawyer" required><option value="" disabled>Select lawyer</option><option>Adv. Ahmad Khan</option><option>Sara Malik</option><option>Omar Raza</option><option>Hina Shah</option></select></label>
                  <label><span>Support Staff</span><select defaultValue="" name="supportStaff"><option value="" disabled>Select staff</option><option>Paralegal</option><option>Clerk</option><option>Accounts</option></select></label>
                  <label><span>Status</span><select defaultValue="Pending" name="status"><option>Pending</option><option>Scheduled</option><option>In Progress</option></select></label>
                  <label><span>Notify</span><select defaultValue="Lawyer only" name="notify"><option>Lawyer only</option><option>Team</option><option>Client also</option></select></label>
                </div>
              )}

              {id === 'task-review' && (
                <>
                  <div className="case-final-checks task-final-checks">
                    {reviewItems.map(([label, statusText, ReviewIcon]) => (
                      <div key={label}><span><ReviewIcon size={16} /></span><strong>{label}</strong><small>{statusText}</small></div>
                    ))}
                  </div>
                  <label className="case-final-notes">
                    <span>Internal Note (Optional)</span>
                    <textarea name="internalNote" placeholder="Add any note for your team..." />
                  </label>
                </>
              )}
            </SectionCard>
          ))}
        </form>
      </section>

      <footer className="client-sticky-footer add-case-reference-footer">
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/calendar')} to="/calendar"><ArrowLeft size={15} />Back</Link>
        <span>
          <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/calendar')} to="/calendar">Cancel</Link>
          <button className="secondary-button" type="button"><Save size={16} />Save Draft</button>
          <button className="primary-button local-action-flow" form="add-task-form" type="submit">Create Task <ArrowRight size={16} /></button>
        </span>
      </footer>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Task action status" aria-modal="true" role="dialog">
            {flow === 'confirm' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon"><CircleHelp size={21} /></span>
                  <div>
                    <strong>Create Task?</strong>
                    <p>Please confirm the task information before creating this task.</p>
                  </div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button>
                  <button className="primary-button local-action-flow" onClick={handleConfirm} type="button">Create Task</button>
                </div>
              </>
            )}
            {flow === 'saving' && (
              <div className="action-modal-heading">
                <span className="action-modal-icon is-loading"><Loader2 size={21} /></span>
                <div>
                  <strong>Creating Task...</strong>
                  <p>Please wait while Legal World creates the task.</p>
                </div>
                <div className="action-loading-bar"><span /></div>
              </div>
            )}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span>
                  <div>
                    <strong>Task Created Successfully</strong>
                    <p>The task has been created and assigned successfully.</p>
                  </div>
                </div>
                <div className="action-modal-actions">
                  <Link className="secondary-button local-action-flow" to="/calendar">Open Task</Link>
                  <button className="secondary-button local-action-flow" onClick={resetFlow} type="button">Add Another Task</button>
                  <Link className="primary-button local-action-flow" to="/calendar">Go to Tasks List</Link>
                </div>
              </>
            )}
            {flow === 'leave' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span>
                  <div>
                    <strong>Unsaved Task Information</strong>
                    <p>You have unsaved task details.</p>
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
      {savingError && <p className="action-toast" role="alert">{savingError}</p>}
    </section>
  )
}

export default AddTask
