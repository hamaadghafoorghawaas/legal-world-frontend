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
import useClientOptions from '../../hooks/useClientOptions'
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

const initialTaskForm = {
  title: '',
  taskType: '',
  priority: 'Medium',
  notes: '',
  client: '',
  case: '',
  courtForum: '',
  caseNo: '',
  dueDate: '',
  dueTime: '',
  reminder: '1 day before',
  repeat: 'No repeat',
  assignedLawyer: '',
  supportStaff: '',
  status: 'Pending',
  notify: 'Lawyer only',
  internalNote: '',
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
  const { clients, clientsLoading, clientsError } = useClientOptions()
  const [openSection, setOpenSection] = useState('task-basic')
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [savingError, setSavingError] = useState('')
  const [taskForm, setTaskForm] = useState(initialTaskForm)

  const updateTaskInput = (event) => {
    const { name, value } = event.target
    setTaskForm((current) => ({ ...current, [name]: value }))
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

  const getTaskPayload = () => ({
    title: taskForm.title.trim() || 'Task',
    task_type: taskForm.taskType || 'Document review',
    description: taskForm.notes.trim(),
    client: toNullableId(taskForm.client),
    case_id: toNullableId(taskForm.case),
    due_date: taskForm.dueDate.trim(),
    due_time: taskForm.dueTime.trim() || null,
    reminder: taskForm.reminder || '1 day before',
    repeat: taskForm.repeat || 'No repeat',
    priority: taskForm.priority || 'Medium',
    status: taskForm.status || 'Pending',
    assigned: toNullableId(taskForm.assignedLawyer),
    support: toNullableId(taskForm.supportStaff),
    notify: taskForm.notify || 'Lawyer only',
    internal_note: taskForm.internalNote.trim(),
  })

  const getMissingRequiredSection = () => {
    if (!taskForm.title || !taskForm.taskType) return 'task-basic'
    if (!taskForm.client || !taskForm.case) return 'task-matter'
    if (!taskForm.dueDate) return 'task-schedule'
    if (!taskForm.assignedLawyer) return 'task-assign'
    return ''
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    setSavingError('')

    const missingSection = getMissingRequiredSection()
    if (missingSection) {
      jumpToSection(missingSection)
      window.requestAnimationFrame(() => formRef.current?.reportValidity())
      return
    }

    if (!formRef.current?.reportValidity()) {
      scrollToFirstError()
      return
    }

    setFlow('confirm')
  }

  const handleConfirm = async () => {
    setFlow('saving')
    try {
      await createTask(getTaskPayload())
      setFlow('success')
    } catch (error) {
      setSavingError(error.message || 'Unable to save task.')
      setFlow('idle')
    }
  }

  const resetFlow = () => {
    formRef.current?.reset()
    setTaskForm(initialTaskForm)
    setOpenSection('task-basic')
    setFlow('idle')
  }

  const hasUnsavedChanges = () => {
    return Object.entries(initialTaskForm).some(([key, value]) => taskForm[key] !== value)
  }

  const requestLeave = (event, target) => {
    if (!hasUnsavedChanges()) return
    event.preventDefault()
    setLeaveTarget(target)
    setFlow('leave')
  }

  const saveAndLeave = () => {
    setFlow('saving')
    createTask(getTaskPayload())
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
                  <label className="case-wide"><span>Task Title *</span><input name="title" onChange={updateTaskInput} placeholder="Prepare interim application" required value={taskForm.title} /></label>
                  <label><span>Task Type *</span><select name="taskType" onChange={updateTaskInput} required value={taskForm.taskType}><option value="" disabled>Select type</option><option>Legal drafting</option><option>Client meeting</option><option>Court filing</option><option>Hearing preparation</option><option>Document review</option><option>Payment follow-up</option></select></label>
                  <label><span>Priority</span><select name="priority" onChange={updateTaskInput} value={taskForm.priority}><option>High</option><option>Medium</option><option>Low</option></select></label>
                  <label className="case-wide"><span>Notes</span><textarea name="notes" onChange={updateTaskInput} placeholder="Short instructions for the lawyer or team..." value={taskForm.notes} /></label>
                </div>
              )}

              {id === 'task-matter' && (
                <div className="form-grid case-form-grid">
                  <label><span>Client *</span><select disabled={clientsLoading} name="client" onChange={updateTaskInput} required value={taskForm.client}><option value="" disabled>{clientsLoading ? 'Loading clients...' : 'Select client'}</option>{clients.map((client) => <option key={client.id} value={String(client.id)}>{client.name || client.display_name || `Client ${client.id}`}</option>)}</select>{clientsError && <small role="alert">{clientsError}</small>}</label>
                  <label><span>Case *</span><select name="case" onChange={updateTaskInput} required value={taskForm.case}><option value="" disabled>Select case</option><option>Khan v Federation</option><option>Apex Textiles Advisory</option><option>Estate of Rahman</option><option>John Doe v Police</option></select></label>
                  <label><span>Court / Forum</span><input name="courtForum" onChange={updateTaskInput} placeholder="High Court, Sessions Court..." value={taskForm.courtForum} /></label>
                  <label><span>Case No.</span><input name="caseNo" onChange={updateTaskInput} placeholder="CP-148/2026" value={taskForm.caseNo} /></label>
                </div>
              )}

              {id === 'task-schedule' && (
                <div className="form-grid case-form-grid">
                  <label><span>Due Date *</span><input name="dueDate" onChange={updateTaskInput} required type="date" value={taskForm.dueDate} /></label>
                  <label><span>Due Time</span><input name="dueTime" onChange={updateTaskInput} type="time" value={taskForm.dueTime} /></label>
                  <label><span>Reminder</span><select name="reminder" onChange={updateTaskInput} value={taskForm.reminder}><option>Same day</option><option>1 day before</option><option>3 days before</option><option>7 days before</option></select></label>
                  <label><span>Repeat</span><select name="repeat" onChange={updateTaskInput} value={taskForm.repeat}><option>No repeat</option><option>Daily</option><option>Weekly</option><option>Monthly</option></select></label>
                </div>
              )}

              {id === 'task-assign' && (
                <div className="form-grid case-form-grid">
                  <label><span>Assigned Lawyer *</span><select name="assignedLawyer" onChange={updateTaskInput} required value={taskForm.assignedLawyer}><option value="" disabled>Select lawyer</option><option>Adv. Ahmad Khan</option><option>Sara Malik</option><option>Omar Raza</option><option>Hina Shah</option></select></label>
                  <label><span>Support Staff</span><select name="supportStaff" onChange={updateTaskInput} value={taskForm.supportStaff}><option value="" disabled>Select staff</option><option>Paralegal</option><option>Clerk</option><option>Accounts</option></select></label>
                  <label><span>Status</span><select name="status" onChange={updateTaskInput} value={taskForm.status}><option>Pending</option><option>Scheduled</option><option>In Progress</option></select></label>
                  <label><span>Notify</span><select name="notify" onChange={updateTaskInput} value={taskForm.notify}><option>Lawyer only</option><option>Team</option><option>Client also</option></select></label>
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
                    <textarea name="internalNote" onChange={updateTaskInput} placeholder="Add any note for your team..." value={taskForm.internalNote} />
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
