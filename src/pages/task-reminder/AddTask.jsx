import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  FileText,
  Loader2,
  Save,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'
import { showSuccessToast } from '../../utils/appToast'
import { isFirmWorkspace } from '../../data/workspaceAccess'
import useCaseOptions from '../../hooks/useCaseOptions'
import { createTask, fetchTask, fetchTaskUsers, updateTask } from '../../services/taskReminderService'
import { fetchHearings } from '../../services/hearingService'
import { REPEAT_OPTIONS, TASK_TYPES } from './taskOptions'
import { formatDateTime } from '../../utils/datePreferences'

const sections = [
  ['task-basic', 'Task Details', FileText],
]

const taskTypeOptions = TASK_TYPES.map(({ label, value }) => [label, value])

const validTaskTypes = new Set(taskTypeOptions.map(([, value]) => value))
const toValidTaskType = (value) => validTaskTypes.has(value) ? value : 'general'

const hasValue = (value) => value !== null && value !== undefined && String(value).trim().length > 0

const statusFromFields = (fields) => {
  const filledFields = fields.filter(hasValue).length
  if (filledFields === fields.length) return 'Completed'
  if (filledFields > 0) return 'In progress'
  return 'Not started'
}

const initialTaskForm = {
  title: '',
  taskType: 'general',
  priority: 'Medium',
  notes: '',
  client: '',
  case: '',
  courtForum: '',
  caseNo: '',
  dueDate: '',
  dueTime: '',
  reminder: '1 day before',
  customReminderDays: '',
  repeat: 'none',
  assignedLawyer: '',
  supportStaff: '',
  status: 'Pending',
  notify: 'Lawyer only',
  internalNote: '',
  hearing: '',
}

const taskFormFromParams = (searchParams) => ({
  ...initialTaskForm,
  title: searchParams.get('title') || '',
  taskType: toValidTaskType(searchParams.get('taskType')),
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
  // Where to go after saving, e.g. back to the case the task was edited from.
  // Only paths inside the app are accepted.
  const returnTo = /^\/(?!\/)/.test(searchParams.get('returnTo') || '') ? searchParams.get('returnTo') : '/calendar'
  const isViewMode = taskId && searchParams.get('mode') === 'view'
  const isEditMode = Boolean(taskId) && !isViewMode
  const isLawFirmWorkspace = isFirmWorkspace()
  const visibleSections = sections
  const { cases, casesLoading, casesError } = useCaseOptions()
  const [openSection, setOpenSection] = useState('task-basic')
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [savingError, setSavingError] = useState('')
  const [taskForm, setTaskForm] = useState(() => taskFormFromParams(searchParams))
  const [users, setUsers] = useState([])
  const [recordLoading, setRecordLoading] = useState(Boolean(taskId))
  const [hearings, setHearings] = useState([])

  const sectionStatuses = useMemo(() => {
    return {
      'task-basic': statusFromFields([taskForm.title, taskForm.taskType, taskForm.dueDate]),
    }
  }, [taskForm])
  const clientOptions = useMemo(() => {
    const unique = new Map()
    cases.forEach((caseItem) => {
      const client = caseItem.client_detail || caseItem.client
      const id = client?.id || caseItem.client_id || (typeof client === 'number' ? client : null)
      if (id) unique.set(String(id), client?.name || client?.display_name || caseItem.client_name || `Client ${id}`)
    })
    return [...unique.entries()]
  }, [cases])

  useEffect(() => {
    fetchHearings().then(setHearings).catch(() => setHearings([]))
  }, [])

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
        dueDate: task.due_date || '', dueTime: task.due_time ? String(task.due_time).slice(0, 5) : '', reminder: task.reminders?.join(',') === '3,1,0' ? 'multiple' : task.reminder || '1 day before', customReminderDays: task.custom_reminder_days ?? '', repeat: task.repeat || 'none',
        assignedLawyer: task.assigned?.id || task.assigned_lawyer?.id || task.assigned_id || task.assigned ? String(task.assigned?.id || task.assigned_lawyer?.id || task.assigned_id || task.assigned) : '', supportStaff: task.support?.id || task.support_staff?.id || task.support_id || task.support ? String(task.support?.id || task.support_staff?.id || task.support_id || task.support) : '',
        status: task.status || 'Pending', notify: task.notify || 'Lawyer only', internalNote: task.internal_note || '',
        hearing: task.hearing_id ? String(task.hearing_id) : '',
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
        client: selectedCase?.client_detail?.id ? String(selectedCase.client_detail.id) : selectedCase?.client_id ? String(selectedCase.client_id) : current.client,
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
    task_type: toValidTaskType(taskForm.taskType),
    description: taskForm.notes.trim(),
    client_id: toNullableId(taskForm.client),
    case_id: toNullableId(taskForm.case),
    hearing_id: taskForm.taskType === 'hearing_prep' ? toNullableId(taskForm.hearing) : null,
    court_forum: taskForm.courtForum.trim(),
    case_number: taskForm.caseNo.trim(),
    due_date: taskForm.dueDate.trim(),
    due_time: taskForm.dueTime.trim() || null,
    reminder: taskForm.reminder || '1 day before',
    reminders: taskForm.reminder === 'multiple' ? [3, 1, 0] : undefined,
    custom_reminder_days: taskForm.reminder === 'custom' && taskForm.customReminderDays !== '' ? Number(taskForm.customReminderDays) : null,
    repeat: taskForm.repeat || 'none',
    priority: taskForm.priority || 'Medium',
    status: taskForm.status || 'Pending',
    assigned: isLawFirmWorkspace ? toNullableId(taskForm.assignedLawyer) : null,
    support: isLawFirmWorkspace ? toNullableId(taskForm.supportStaff) : null,
    notify: taskForm.notify || 'Lawyer only',
    internal_note: taskForm.internalNote.trim(),
  })

  const getMissingRequiredSection = () => {
    if (!taskForm.title || !taskForm.taskType || !taskForm.dueDate || (taskForm.reminder === 'custom' && taskForm.customReminderDays === '')) return 'task-basic'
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

    handleConfirm()
  }

  const handleConfirm = async () => {
    if (flow === 'saving') return
    setFlow('saving')
    try {
      if (isEditMode) await updateTask(taskId, getTaskPayload())
      else await createTask(getTaskPayload())
      showSuccessToast(`Task ${isEditMode ? 'updated' : 'created'} successfully.`)
      navigate(returnTo)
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

  const requestLeave = () => {}

  const saveAndLeave = () => {
    setFlow('saving')
    const saveRequest = isEditMode ? updateTask(taskId, getTaskPayload()) : createTask(getTaskPayload())
    saveRequest
      .then(() => window.setTimeout(() => navigate(leaveTarget ?? returnTo), 650))
      .catch((error) => {
        setSavingError(error.message || 'Unable to save task.')
        setFlow('idle')
      })
  }

  const leaveWithoutSaving = () => {
    navigate(leaveTarget ?? returnTo)
  }

  return (
    <section className="add-case-page add-case-page--clean add-case-entry-page add-case-reference-page add-task-page" aria-label="Add task workspace">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back local-action-flow" onClick={(event) => requestLeave(event, returnTo)} to={returnTo}><ArrowLeft size={14} />{returnTo.startsWith('/cases/') ? 'Back to Case' : 'Back to Tasks'}</Link>
          <h1>{isViewMode ? 'Task Details' : isEditMode ? 'Edit Task' : 'Add Task'}</h1>
          <p>{isViewMode ? 'Review the complete task record.' : isEditMode ? `Update task details, schedule${isLawFirmWorkspace ? ', and assignment' : ''}.` : 'Create a task, reminder, hearing preparation, or filing deadline.'}</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="AddTask" />
        </div>
      </header>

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
                  <label className="case-wide"><span>Task Title *</span><input name="title" onChange={updateTaskInput} placeholder="e.g. Prepare interim application" required value={taskForm.title} /></label>
                  <div className="case-wide task-type-picker"><span>Task Type</span><div>{taskTypeOptions.map(([label, value]) => <button className={taskForm.taskType === value ? 'is-selected' : ''} key={value} onClick={() => setTaskForm((current) => ({ ...current, taskType: value }))} type="button">{label}</button>)}</div></div>
                  <label><span>Related Case <em>(Optional)</em></span><select disabled={casesLoading} name="case" onChange={updateTaskInput} value={taskForm.case}><option value="">{casesLoading ? 'Loading cases...' : 'Select case'}</option>{cases.map((item) => <option key={item.id} value={String(item.id)}>{item.name || item.case_no || `Case ${item.id}`}</option>)}</select>
                  {casesError && <small role="alert">{casesError}</small>}</label>
                  <label><span>Client <em>(Optional)</em></span><select name="client" onChange={updateTaskInput} value={taskForm.client}><option value="">No client selected</option>{clientOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
                  <label><span>Priority</span><select name="priority" onChange={updateTaskInput} value={taskForm.priority}><option>High</option><option>Medium</option><option>Low</option></select></label>
                  {taskForm.taskType === 'hearing_prep' && <label><span>Related Hearing <em>(Optional)</em></span><select name="hearing" onChange={updateTaskInput} value={taskForm.hearing}><option value="">Select hearing</option>{hearings.map((hearing) => <option key={hearing.id} value={hearing.id}>{hearing.case_title || hearing.case_name || `Hearing ${hearing.id}`} · {hearing.hearing_datetime ? formatDateTime(hearing.hearing_datetime, '', { timeZone: 'Asia/Karachi' }) : ''}</option>)}</select></label>}
                  {isLawFirmWorkspace && <><label><span>Assigned Lawyer *</span><select name="assignedLawyer" onChange={updateTaskInput} required value={taskForm.assignedLawyer}><option value="" disabled>Select lawyer</option>{users.map((user) => <option key={user.id} value={String(user.id)}>{user.name || user.full_name || user.email}</option>)}</select></label><label><span>Support Staff</span><select name="supportStaff" onChange={updateTaskInput} value={taskForm.supportStaff}><option value="">Select staff</option>{users.map((user) => <option key={user.id} value={String(user.id)}>{user.name || user.full_name || user.email}</option>)}</select></label></>}
                  <label><span>Due Date *</span><input name="dueDate" onChange={updateTaskInput} required type="date" value={taskForm.dueDate} /></label>
                  <label><span>Due Time <em>(Optional)</em></span><input name="dueTime" onChange={updateTaskInput} type="time" value={taskForm.dueTime} /></label>
                  <label className="case-wide"><span>Notes <em>(Optional)</em></span><textarea name="notes" onChange={updateTaskInput} placeholder="Any additional instructions..." value={taskForm.notes} /></label>
                  <label className="case-wide task-reminder-schedule">
                    <span>Reminder Schedule</span><small>Receive alerts before your task is due. Times use Pakistan Standard Time.</small>
                    <div className="task-reminder-options">{[['None', 'none'], ['1 day before', '1 day before'], ['On due date', 'same day'], ['3 days + 1 day + due date', 'multiple'], ['Custom', 'custom']].map(([label, value]) => <button className={taskForm.reminder === value ? 'is-selected' : ''} key={label} onClick={() => setTaskForm((current) => ({ ...current, reminder: value }))} type="button">{label}</button>)}</div>
                    {taskForm.reminder === 'custom' && <div className="task-custom-reminder"><span>Custom reminder (days before due date) *</span><input min="0" max="3650" name="customReminderDays" onChange={updateTaskInput} placeholder="e.g. 2" required step="1" type="number" value={taskForm.customReminderDays} /></div>}
                  </label>
                  <label><span>Repeat</span><select name="repeat" onChange={updateTaskInput} value={taskForm.repeat}>{REPEAT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
                </div>
              )}
            </SectionCard>
          ))}
          </fieldset>
        </form>
      </section>

      <footer className="client-sticky-footer add-case-reference-footer">
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, returnTo)} to={returnTo}><ArrowLeft size={15} />Back</Link>
        <span>
          <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, returnTo)} to={returnTo}>Cancel</Link>
          {!isViewMode && <button className="secondary-button" disabled={flow === 'saving'} form="add-task-form" type="submit"><Save size={16} />{flow === 'saving' ? 'Saving...' : 'Save Task'}</button>}
          {isViewMode ? <Link className="primary-button local-action-flow" to={`/calendar/new?task=${taskId}&mode=edit`}>Edit Task <ArrowRight size={16} /></Link> : <button className="primary-button local-action-flow" disabled={flow === 'saving'} form="add-task-form" type="submit">{flow === 'saving' ? 'Saving...' : isEditMode ? 'Save Changes' : 'Create Task'} <ArrowRight size={16} /></button>}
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
