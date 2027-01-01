import { useState } from 'react'
import { deleteHearing, updateHearing } from '../../services/hearingService'
import { Confirm } from '../case-management/CaseParts'
import { caseName, hasPassed, isHeard, isLater, isResolved, longDay, timeText } from './hearingData'
import RecordResult from './RecordResult'

const STATUS = {
  Completed: ['Mark completed', 'check_circle', 'Mark this hearing completed?', 'You can record what happened now or later.'],
  Adjourned: ['Mark adjourned', 'schedule', 'Mark this hearing adjourned?', 'No next date is set. Use “Record result” if you know the next date.'],
  Postponed: ['Mark postponed', 'update', 'Mark this hearing postponed?', 'No next date is set. Use “Edit” to move it to another date.'],
  Cancelled: ['Cancel hearing', 'block', 'Cancel this hearing?', 'It stays in your list as cancelled, and you can reopen it.'],
  Scheduled: ['Reopen hearing', 'undo', 'Reopen this hearing?', 'It goes back to your calendar as scheduled.'],
}

/** The menu and the dialogs of a hearing, shared by the list, the calendar and the hearing's page. */
function useHearingActions({ onDone, onDeleted = onDone }) {
  const [asked, setAsked] = useState(null)
  const ask = (kind) => (hearing) => setAsked({ kind, hearing })
  const close = () => setAsked(null)
  const statusItem = (status, hearing) => ({ label: STATUS[status][0], icon: STATUS[status][1], onClick: () => setAsked({ kind: 'status', status, hearing }) })

  const menu = (hearing, { page = false } = {}) => [
    { label: 'View details', icon: 'visibility', to: `/court-deadlines/${hearing.id}/details`, hidden: page },
    { label: 'Edit hearing', icon: 'edit', to: `/court-deadlines/${hearing.id}`, hidden: page },
    { label: isHeard(hearing) ? 'Edit result' : 'Record result', icon: 'gavel', onClick: () => ask('result')(hearing), hidden: hearing.status === 'Cancelled' || isLater(hearing) },
    { label: hearing.next_hearing ? 'Change next hearing' : 'Schedule next hearing', icon: 'event', onClick: () => ask('next')(hearing), hidden: !isHeard(hearing) && !(isLater(hearing) && hearing.status !== 'Cancelled') },
    // A hearing of a later day cannot be completed yet; the server refuses it too.
    ...(isResolved(hearing) ? ['Scheduled'] : [!isLater(hearing) && 'Completed', 'Adjourned', 'Postponed', 'Cancelled'].filter(Boolean)).map((status) => statusItem(status, hearing)),
    { label: 'Delete', icon: 'delete', danger: true, onClick: () => ask('delete')(hearing) },
  ]

  const hearing = asked?.hearing
  const about = hearing && `${caseName(hearing)}, ${longDay(hearing.hearing_datetime)}.`
  const note = () => {
    if (asked.status === 'Adjourned' && isLater(hearing)) return 'No next date is set. Use “Schedule next hearing” if you know the next date.'
    const early = asked.status === 'Completed' && !hasPassed(hearing) && !hearing.time_not_fixed
    return `${early ? `It is listed for ${timeText(hearing)} today, which has not come yet. ` : ''}${STATUS[asked.status][3]}`
  }
  const dialogs = asked && <>
    {['result', 'next'].includes(asked.kind) && <RecordResult hearing={hearing} nextOnly={asked.kind === 'next'} onClose={close} onDone={(text, next) => { close(); onDone(text, next) }} />}
    {asked.kind === 'status' && <Confirm cancelLabel="Go back" confirm={STATUS[asked.status][0]} onClose={close} run={async () => { await updateHearing(hearing.id, { status: asked.status }); onDone(asked.status === 'Scheduled' ? 'Hearing reopened.' : `Hearing marked ${asked.status.toLowerCase()}.`) }} title={STATUS[asked.status][2]}>{about} {note()}</Confirm>}
    {asked.kind === 'delete' && <Confirm busyLabel="Deleting…" confirm="Delete" onClose={close} run={async () => { await deleteHearing(hearing.id); onDeleted('Hearing deleted.') }} title="Delete this hearing?">{about} This cannot be undone. If it will not take place, you can cancel it instead.</Confirm>}
  </>
  return { menu, record: ask('result'), schedule: ask('next'), dialogs }
}

export default useHearingActions
