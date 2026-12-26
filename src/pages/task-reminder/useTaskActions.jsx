import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { completeTask, deleteTask, reopenTask, updateTask } from '../../services/taskReminderService'
import { plural } from '../clients/clientData'
import { can, dayText, editPath, isDone, nameOf, rescheduleBody } from './taskData'
import { Reschedule } from './TaskParts'

const UNDO_TIME = 8000

/** The server deletes for good, so a deletion is only sent once there is no more Undo. */
function useDeletions({ reload, say }) {
  const [gone, setGone] = useState([])
  const waiting = useRef(new Map())
  const latest = useRef(null)
  const send = async (tasks) => {
    clearTimeout(waiting.current.get(tasks))
    waiting.current.delete(tasks)
    const results = await Promise.allSettled(tasks.map((task) => deleteTask(task.id)))
    // "Not found" means it is deleted already.
    const kept = tasks.filter((task, index) => results[index].status === 'rejected' && results[index].reason?.status !== 404)
    if (kept.length) {
      setGone((ids) => ids.filter((id) => !kept.some((task) => task.id === id)))
      say({ text: kept.length === 1 ? `“${nameOf(kept[0])}” could not be deleted. It is still in your list.` : `${plural(kept.length, 'task')} could not be deleted. They are still in your list.`, error: true })
    }
    if (kept.length < tasks.length) reload()
  }
  useEffect(() => { latest.current = send })
  // Leaving the page ends the time for Undo.
  useEffect(() => {
    const list = waiting.current
    const flush = () => [...list.keys()].forEach((tasks) => latest.current(tasks))
    window.addEventListener('pagehide', flush)
    return () => { window.removeEventListener('pagehide', flush); flush() }
  }, [])
  const remove = (tasks) => {
    setGone((ids) => [...ids, ...tasks.map((task) => task.id)])
    waiting.current.set(tasks, setTimeout(() => latest.current(tasks), UNDO_TIME))
    say({
      text: tasks.length === 1 ? `Task deleted: ${nameOf(tasks[0])}` : `${plural(tasks.length, 'task')} deleted`,
      action: { label: 'Undo', run: () => {
        if (!waiting.current.has(tasks)) { say({ text: 'It is too late to undo. The task has been deleted.', error: true }); return }
        clearTimeout(waiting.current.get(tasks))
        waiting.current.delete(tasks)
        setGone((ids) => ids.filter((id) => !tasks.some((task) => task.id === id)))
      } },
    })
  }
  return { gone, remove }
}

/** Everything that can be done with tasks, one or many. "say" shows a message at the bottom of the page. */
export default function useTaskActions({ reload, say, onOpen, onPick }) {
  const navigate = useNavigate()
  const [busy, setBusy] = useState([])
  const [moving, setMoving] = useState(null)
  const { gone, remove } = useDeletions({ reload, say })

  /** One request per task, five at a time. Says what happened and gives the tasks that worked. */
  const run = async (tasks, work, message, undo) => {
    if (!tasks.length) return []
    const ids = tasks.map((task) => task.id)
    setBusy((current) => [...current, ...ids])
    const results = []
    for (let index = 0; index < tasks.length; index += 5) results.push(...await Promise.allSettled(tasks.slice(index, index + 5).map(work)))
    const worked = tasks.filter((task, index) => results[index].status === 'fulfilled')
    await reload()
    setBusy((current) => current.filter((id) => !ids.includes(id)))
    if (worked.length === tasks.length) say({ text: message(worked), action: undo && { label: 'Undo', run: () => undo(worked) } })
    else {
      const reason = results.find((result) => result.status === 'rejected').reason.message
      say({ text: tasks.length === 1 ? reason : `${plural(tasks.length - worked.length, 'task')} of ${tasks.length} could not be changed. ${reason}`, error: true })
    }
    return worked
  }
  const count = (tasks, one, many) => (tasks.length === 1 ? one : `${plural(tasks.length, 'task')} ${many}`)

  /** Reopening always gives "Pending", so work in progress is put back in a second step. */
  const reopenAs = async (task, status) => {
    await reopenTask(task.id)
    if (status === 'In Progress') await updateTask(task.id, { status })
  }
  const reopen = (tasks) => run(tasks, (task) => reopenAs(task, 'Pending'), (done) => count(done, 'Task reopened.', 'reopened.'))
  const complete = (tasks) => run(
    tasks.filter((task) => !isDone(task)), (task) => completeTask(task.id), (done) => count(done, `Done: ${nameOf(done[0])}`, 'marked complete.'),
    (done) => run(done, (task) => reopenAs(task, task.work_status), (list) => count(list, 'Task is open again.', 'are open again.')),
  )
  const move = (task, status) => {
    if (status === 'Completed') return isDone(task) ? undefined : complete([task])
    return run([task], () => (isDone(task) ? reopenAs(task, status) : updateTask(task.id, { status })), () => `Moved to ${status}: ${nameOf(task)}`)
  }

  const actions = {
    busy, gone, complete, reopen, move, remove,
    toggle: (task) => (isDone(task) ? reopen([task]) : complete([task])),
    setPriority: (tasks, priority) => run(tasks, (task) => updateTask(task.id, { priority }), (done) => count(done, `Priority is now ${priority}.`, `changed to ${priority} priority.`)),
    reschedule: (tasks, after) => setMoving({ tasks, after }),
    menu: (task) => [
      { label: 'View details', icon: 'visibility', onClick: () => onOpen(task), hidden: !onOpen },
      { label: 'Edit task', icon: 'edit', onClick: () => navigate(editPath(task)) },
      { label: 'Mark complete', icon: 'check_circle', onClick: () => complete([task]), hidden: isDone(task) },
      { label: 'Reopen', icon: 'undo', onClick: () => reopen([task]), hidden: !isDone(task) },
      { label: 'Start work', icon: 'progress_activity', onClick: () => move(task, 'In Progress'), hidden: isDone(task) || task.work_status === 'In Progress' },
      { label: 'Move back to Pending', icon: 'radio_button_unchecked', onClick: () => move(task, 'Pending'), hidden: isDone(task) || task.work_status !== 'In Progress' },
      { label: 'Reschedule', icon: 'event', onClick: () => actions.reschedule([task]), hidden: isDone(task) },
      { label: 'Select', icon: 'checklist', onClick: () => onPick(task), hidden: !onPick },
      { label: 'Open case', icon: 'work', to: `/cases/${task.case_id}`, hidden: !task.case_id || !can.cases() },
      { label: 'Delete task', icon: 'delete', onClick: () => remove([task]), danger: true },
    ],
    dialogs: moving && <Reschedule
      onClose={() => setMoving(null)}
      run={async (date) => {
        await run(moving.tasks, (task) => updateTask(task.id, rescheduleBody(task, date)), (done) => count(done, `Moved to ${dayText(date)}.`, `moved to ${dayText(date)}.`))
        moving.after?.()
      }}
      tasks={moving.tasks}
    />,
  }
  return actions
}
