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
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'
import { isFirmWorkspace } from '../../data/workspaceAccess'
import useCaseOptions from '../../hooks/useCaseOptions'
import useClientOptions from '../../hooks/useClientOptions'
import { createTask, fetchTask, fetchTaskUsers, updateTask } from '../../services/taskReminderService'

const sections = [
  ['task-basic', 'Task Details', FileText],
  ['task-matter', 'Client & Case', Gavel],
  ['task-schedule', 'Date & Reminder', AlarmClock],
  ['task-assign', 'Assign', UserRound],
  // ['task-review', 'Final Review', CheckCircle2],
]

const reviewItems = [
  ['Task Details', 'task-basic', FileText],
  ['Matter Link', 'task-matter', Gavel],
  ['Reminder', 'task-schedule', AlarmClock],
  ['Assignee', 'task-assign', UserRound],
]

const hasValue = (value) => value !== null && value !== undefined && String(value).trim().length > 0

const statusFromFields = (fields) => {
  const filledFields = fields.filter(hasValue).length
  if (filledFields === fields.length) return 'Completed'
  if (filledFields > 0) return 'In progress'
  return 'Not started'
}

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
  assignedLawyer: '',
  supportStaff: '',
  status: 'Pending',
  notify: 'Lawyer only',
  internalNote: '',
}

const taskFormFromParams = (searchParams) => ({
  ...initialTaskForm,
  title: searchParams.get('title') || '',
  taskType: searchParams.get('taskType') || '',
  client: searchParams.get('client') || '',
  case: searchParams.get('case') || '',
  courtForum: searchParams.get('courtForum') || '',
  caseNo: searchParams.get('caseNo') || '',
  dueDate: searchParams.get('dueDate') || '',
  assignedLawyer: searchParams.get('assignedLawyer') || '',
})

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
  const [searchParams] = useSearchParams()
  const taskId = searchParams.get('task')
  const isViewMode = taskId && searchParams.get('mode') === 'view'
  const isEditMode = Boolean(taskId) && !isViewMode
  const isLawFirmWorkspace = isFirmWorkspace()
  const visibleSections = isLawFirmWorkspace ? sections : sections.filter(([id]) => id !== 'task-assign')
  const { clients, clientsLoading, clientsError } = useClientOptions()
  const { cases, casesLoading, casesError } = useCaseOptions()
  const [openSection, setOpenSection] = useState('task-basic')
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [savingError, setSavingError] = useState('')
  const [taskForm, setTaskForm] = useState(() => taskFormFromParams(searchParams))
  const [users, setUsers] = useState([])
  const [recordLoading, setRecordLoading] = useState(Boolean(taskId))

  const sectionStatuses = useMemo(() => {
    const statuses = {
      'task-basic': statusFromFields([taskForm.title, taskForm.taskType, taskForm.priority, taskForm.notes]),
      'task-matter': statusFromFields([taskForm.client, taskForm.case, taskForm.courtForum, taskForm.caseNo]),
      'task-schedule': statusFromFields([taskForm.dueDate, taskForm.dueTime, taskForm.reminder]),
      ...(isLawFirmWorkspace ? { 'task-assign': statusFromFields([taskForm.assignedLawyer, taskForm.supportStaff, taskForm.status, taskForm.notify]) } : {}),
    }
    const reviewStatuses = Object.values(statuses)
    statuses['task-review'] = reviewStatuses.every((status) => status === 'Completed')
      ? 'Completed'
      : reviewStatuses.some((status) => status !== 'Not started')
        ? 'In progress'
        : 'Not started'
    return statuses
  }, [isLawFirmWorkspace, taskForm])

  useEffect(() => {
    if (!isLawFirmWorkspace) return
    fetchTaskUsers()
      .then(setUsers)
      .catch((error) => setSavingError(error.message || 'Unable to load task options.'))
  }, [isLawFirmWorkspace])

  useEffect(() => {
    if (!taskId) return
    fetchTask(taskId)
      .then((task) => setTaskForm({
        title: task.title || '', taskType: task.task_type || '', priority: task.priority || 'Medium', notes: task.description || '',
        client: task.client_id ? String(task.client_id) : '', case: task.case_id ? String(task.case_id) : '', courtForum: task.court_forum || '', caseNo: task.case_number || '',
        dueDate: task.due_date || '', dueTime: task.due_time ? String(task.due_time).slice(0, 5) : '', reminder: ['Daily', 'Weekly', 'Monthly'].includes(task.repeat) ? task.repeat : task.reminder || '1 day before',
        assignedLawyer: task.assigned?.id || task.assigned_lawyer?.id || task.assigned_id || task.assigned ? String(task.assigned?.id || task.assigned_lawyer?.id || task.assigned_id || task.assigned) : '', supportStaff: task.support?.id || task.support_staff?.id || task.support_id || task.support ? String(task.support?.id || task.support_staff?.id || task.support_id || task.support) : '',
        status: task.status || 'Pending', notify: task.notify || 'Lawyer only', internalNote: task.internal_note || '',
      }))
      .catch((error) => setSavingError(error.message || 'Unable to load task.'))
      .finally(() => setRecordLoading(false))
  }, [taskId])

  const updateTaskInput = (event) => {
    const { name, value } = event.target
    if (name === 'case') {
      const selectedCase = cases.find((caseItem) => String(caseItem.id) === String(value))
      setTaskForm((current) => ({
        ...current,
        case: value,
        courtForum: selectedCase?.court || current.courtForum,
        caseNo: selectedCase?.case_number || selectedCase?.case_no || current.caseNo,
      }))
      return
    }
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
    client_id: toNullableId(taskForm.client),
    case_id: toNullableId(taskForm.case),
    court_forum: taskForm.courtForum.trim(),
    case_number: taskForm.caseNo.trim(),
    due_date: taskForm.dueDate.trim(),
    due_time: taskForm.dueTime.trim() || null,
    reminder: taskForm.reminder || '1 day before',
    priority: taskForm.priority || 'Medium',
    status: taskForm.status || 'Pending',
    assigned: isLawFirmWorkspace ? toNullableId(taskForm.assignedLawyer) : null,
    support: isLawFirmWorkspace ? toNullableId(taskForm.supportStaff) : null,
    notify: taskForm.notify || 'Lawyer only',
    internal_note: taskForm.internalNote.trim(),
  })

  const getMissingRequiredSection = () => {
    if (!taskForm.title || !taskForm.taskType) return 'task-basic'
    if (!taskForm.client) return 'task-matter'
    if (!taskForm.dueDate) return 'task-schedule'
    if (isLawFirmWorkspace && !taskForm.assignedLawyer) return 'task-assign'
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
      if (isEditMode) await updateTask(taskId, getTaskPayload())
      else await createTask(getTaskPayload())
      setFlow('success')
    } catch (error) {
      setSavingError(error.message || 'Unable to save task.')
      setFlow('idle')
    }
  }

  const resetFlow = () => {
    formRef.current?.reset()
    setTaskForm(taskFormFromParams(searchParams))
    setOpenSection('task-basic')
    setFlow('idle')
  }

  const hasUnsavedChanges = () => {
    return Object.entries(initialTaskForm).some(([key, value]) => taskForm[key] !== value)
  }

  const requestLeave = (event, target) => {
    if (isViewMode) return
    if (!hasUnsavedChanges()) return
    event.preventDefault()
    setLeaveTarget(target)
    setFlow('leave')
  }

  const saveAndLeave = () => {
    setFlow('saving')
    const saveRequest = isEditMode ? updateTask(taskId, getTaskPayload()) : createTask(getTaskPayload())
    saveRequest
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
          <h1>{isViewMode ? 'Task Details' : isEditMode ? 'Edit Task' : 'Add Task'}</h1>
          <p>{isViewMode ? 'Review the complete task record.' : isEditMode ? `Update task details, schedule${isLawFirmWorkspace ? ', and assignment' : ''}.` : 'Create a task, reminder, hearing preparation, or filing deadline.'}</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="AddTask" />
        </div>
      </header>

      <nav className="add-case-progress add-task-progress" aria-label="Add task progress">
        {visibleSections.map(([id, title], index) => {
          const status = sectionStatuses[id]
          return <button className={[openSection === id ? 'is-active' : '', status === 'Completed' ? 'is-complete' : ''].filter(Boolean).join(' ')} key={id} onClick={() => jumpToSection(id)} type="button">
            <span>{status === 'Completed' ? <CheckCircle2 size={14} /> : index + 1}</span>
            <strong>{title}</strong>
            <small>{status}</small>
          </button>
        })}
      </nav>

      <section className="case-create-shell">
        {recordLoading && <p className="cases-table-placeholder">Loading task...</p>}
        <form aria-label="Task form" className="case-create-form client-short-form" id="add-task-form" ref={formRef} onSubmit={handleSubmit}>
          <fieldset disabled={Boolean(isViewMode) || recordLoading} style={{ border: 0, margin: 0, padding: 0 }}>
          {visibleSections.map(([id, title, Icon], index) => (
            <SectionCard
              icon={Icon}
              id={id}
              index={index + 1}
              isOpen={openSection === id}
              key={id}
              onToggle={() => toggleSection(id)}
              status={sectionStatuses[id]}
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
                  <label><span>Case</span><select disabled={casesLoading} name="case" onChange={updateTaskInput} value={taskForm.case}><option value="">{casesLoading ? 'Loading cases...' : 'Select case'}</option>{cases.map((item) => <option key={item.id} value={String(item.id)}>{item.name || item.case_no || `Case ${item.id}`}</option>)}</select>{casesError && <small role="alert">{casesError}</small>}</label>
                  <label><span>Court / Forum</span><input name="courtForum" onChange={updateTaskInput} placeholder="High Court, Sessions Court..." value={taskForm.courtForum} /></label>
                  <label><span>Case No.</span><input name="caseNo" onChange={updateTaskInput} placeholder="CP-148/2026" value={taskForm.caseNo} /></label>
                </div>
              )}

              {id === 'task-schedule' && (
                <div className="form-grid case-form-grid">
                  <label><span>Due Date *</span><input name="dueDate" onChange={updateTaskInput} required type="date" value={taskForm.dueDate} /></label>
                  <label><span>Due Time</span><input name="dueTime" onChange={updateTaskInput} type="time" value={taskForm.dueTime} /></label>
                  <label className="case-wide task-reminder-schedule">
                    <span>Reminder schedule</span>
                    <select name="reminder" onChange={updateTaskInput} value={taskForm.reminder}>
                      <option value="Same day">On the due date</option>
                      <option value="1 day before">Once, 1 day before</option>
                      <option value="3 days before">Once, 3 days before</option>
                      <option value="7 days before">Once, 7 days before</option>
                      <option value="Daily">Daily until the due date</option>
                      <option value="Weekly">Weekly until the due date</option>
                      <option value="Monthly">Monthly until the due date</option>
                    </select>
                    <small>Legal World will send reminders on this schedule and stop after the due date.</small>
                  </label>
                </div>
              )}

              {id === 'task-assign' && (
                <div className="form-grid case-form-grid">
                  <label><span>Assigned Lawyer *</span><select name="assignedLawyer" onChange={updateTaskInput} required value={taskForm.assignedLawyer}><option value="" disabled>Select lawyer</option>{users.map((user) => <option key={user.id} value={String(user.id)}>{user.name || user.full_name || user.email}</option>)}</select></label>
                  <label><span>Support Staff</span><select name="supportStaff" onChange={updateTaskInput} value={taskForm.supportStaff}><option value="">Select staff</option>{users.map((user) => <option key={user.id} value={String(user.id)}>{user.name || user.full_name || user.email}</option>)}</select></label>
                  <label><span>Status</span><select name="status" onChange={updateTaskInput} value={taskForm.status}><option>Pending</option><option>Scheduled</option><option>In Progress</option></select></label>
                  <label><span>Notify</span><select name="notify" onChange={updateTaskInput} value={taskForm.notify}><option>Lawyer only</option><option>Team</option><option>Client also</option></select></label>
                </div>
              )}

              {id === 'task-review' && (
                <>
                  <div className="case-final-checks task-final-checks">
                    {reviewItems.map(([label, sectionId, ReviewIcon]) => (
                      <div key={label}><span><ReviewIcon size={16} /></span><strong>{label}</strong><small>{sectionStatuses[sectionId]}</small></div>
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
          </fieldset>
        </form>
      </section>

      <footer className="client-sticky-footer add-case-reference-footer">
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/calendar')} to="/calendar"><ArrowLeft size={15} />Back</Link>
        <span>
          <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/calendar')} to="/calendar">Cancel</Link>
          {!isViewMode && <button className="secondary-button" form="add-task-form" type="submit"><Save size={16} />Save Task</button>}
          {isViewMode ? <Link className="primary-button local-action-flow" to={`/calendar/new?task=${taskId}&mode=edit`}>Edit Task <ArrowRight size={16} /></Link> : <button className="primary-button local-action-flow" form="add-task-form" type="submit">{isEditMode ? 'Save Changes' : 'Create Task'} <ArrowRight size={16} /></button>}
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
                    <strong>{isEditMode ? 'Save Task Changes?' : 'Create Task?'}</strong>
                    <p>Please confirm the task information before {isEditMode ? 'saving these changes' : 'creating this task'}.</p>
                  </div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button>
                  <button className="primary-button local-action-flow" onClick={handleConfirm} type="button">{isEditMode ? 'Save Changes' : 'Create Task'}</button>
                </div>
              </>
            )}
            {flow === 'saving' && (
              <div className="action-modal-heading">
                <span className="action-modal-icon is-loading"><Loader2 size={21} /></span>
                <div>
                  <strong>{isEditMode ? 'Saving Task...' : 'Creating Task...'}</strong>
                  <p>Please wait while Legal World {isEditMode ? 'updates' : 'creates'} the task.</p>
                </div>
                <div className="action-loading-bar"><span /></div>
              </div>
            )}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span>
                  <div>
                    <strong>Task {isEditMode ? 'Updated' : 'Created'} Successfully</strong>
                    <p>The task has been {isEditMode ? 'updated' : 'created and assigned'} successfully.</p>
                  </div>
                </div>
                <div className="action-modal-actions">
                  <Link className="secondary-button local-action-flow" to="/calendar">Open Task</Link>
                  {!isEditMode && <button className="secondary-button local-action-flow" onClick={resetFlow} type="button">Add Another Task</button>}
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
