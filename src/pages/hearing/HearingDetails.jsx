import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Dialog from '../../components/Dialog'
import Sym from '../../components/Sym'
import { downloadHearingOrder, fetchHearing, fetchHearingActivity, fetchHearings, updateHearing } from '../../services/hearingService'
import { completeTask, createTask, fetchDefaultPriority, fetchTasks, reopenTask } from '../../services/taskReminderService'
import { showSuccessToast } from '../../utils/appToast'
import { formatPakistanDateTime, hearingCourt } from '../../utils/pakistanTime'
import { Path } from '../briefcase/BriefcaseParts'
import { caseClient, caseDocuments, fetchCase, typeLabel } from '../case-management/caseData'
import { Chips, DateTile, Snack } from '../case-management/CaseParts'
import { StageChip } from '../clients/ClientOverview'
import { joinDots, useLoad } from '../clients/clientData'
import { EmptyState, MoreMenu, Panel, Timeline } from '../clients/ClientParts'
import { FileIcon } from '../briefcase/BriefcaseParts'
import { addDays, byTime, can, caseName, caseNumber, dayOf, fromToday, heldText, isHeard, isLater, isOpenTask, isResolved, longDay, parseResult, prepDay, REMINDERS, reminderDays, resultLine, shortDate, splitReminders, timeText } from './hearingData'
import { HearingChip } from './HearingList'
import { CauseListLink } from './OfficialCauseLists'
import useHearingActions from './useHearingActions'

/** "starts in 2 h 40 min" on the day itself, else "3 weeks from today". */
function startsIn(hearing, now) {
  if (hearing.time_not_fixed || isResolved(hearing)) return ''
  const minutes = Math.round((new Date(hearing.hearing_datetime) - now) / 60_000)
  if (minutes < 0 || minutes >= 1440) return ''
  return `starts in ${minutes >= 60 ? `${Math.floor(minutes / 60)} h ` : ''}${minutes % 60} min`
}

function ReminderDialog({ hearing, onClose, onDone }) {
  const [chosen, setChosen] = useState(() => splitReminders(hearing.reminder))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const save = async () => {
    setBusy(true)
    try {
      onDone(await updateHearing(hearing.id, { reminder: chosen.join(', ') }))
    } catch (reason) {
      setError(reason.message)
      setBusy(false)
    }
  }
  return (
    <Dialog busy={busy} footer={<button className="lw-btn is-primary" disabled={busy} type="submit">{busy ? 'Saving…' : 'Save'}</button>} onClose={onClose} onSubmit={save} title="Hearing reminders">
      <div className="lx-field"><span>Remind me</span><Chips label="Reminders" onPick={(text) => setChosen(text ? REMINDERS.filter((item) => (item === text) !== chosen.includes(item)) : [])} options={[['', 'No reminder'], ...REMINDERS]} value={chosen.length ? chosen : ['']} /></div>
      {error && <p className="is-alert" role="alert">{error}</p>}
    </Dialog>
  )
}

function Checklist({ hearing, say }) {
  // The tasks list has no hearing filter, so this hearing's own steps are picked out here.
  const load = useLoad(() => fetchTasks({ task_type: 'hearing_prep' }).then((tasks) => tasks.filter((task) => String(task.hearing_id) === String(hearing.id)).sort((a, b) => a.id - b.id)))
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const tasks = load.data || []
  const done = tasks.filter((task) => !isOpenTask(task)).length
  const percent = tasks.length ? Math.round((done / tasks.length) * 100) : 0
  const run = async (work) => {
    setBusy(true)
    try { await work(); load.reload() } catch (error) { say(error.message, true) }
    setBusy(false)
  }
  const add = (event) => {
    event.preventDefault()
    const text = title.trim().replace(/\s+/g, ' ')
    if (text && !busy) run(async () => {
      await createTask({ title: text, task_type: 'hearing_prep', hearing_id: hearing.id, case_id: hearing.case_id || null, client_id: hearing.client_id || null, due_date: prepDay(dayOf(hearing)), reminder: 'none', repeat: 'none', priority: await fetchDefaultPriority() })
      setTitle('')
    })
  }
  return (
    <Panel detail={tasks.length ? `${done} of ${tasks.length} done` : 'What has to be ready before the hearing'} load={load} title="Preparation checklist">
      {tasks.length > 0 && <div className="lw-usage"><p><span>Ready for hearing</span><b>{percent}%</b></p><div aria-label="Ready for hearing" aria-valuemax={100} aria-valuemin={0} aria-valuenow={percent} role="progressbar"><i style={{ width: `${percent}%` }} /></div></div>}
      <ul className="cs-list hr-steps">{tasks.map((task) => (
        <li className={isOpenTask(task) ? undefined : 'is-done'} key={task.id}>
          <input aria-label={task.title} checked={!isOpenTask(task)} disabled={busy} onChange={() => run(() => (isOpenTask(task) ? completeTask(task.id) : reopenTask(task.id)))} type="checkbox" />
          <span className="cs-main"><Link to={`/calendar/new?task=${task.id}&mode=view`}><b>{task.title}</b></Link><small className={task.is_overdue && isOpenTask(task) ? 'is-alert' : undefined}>{joinDots(!isOpenTask(task) ? 'Done' : task.is_overdue ? `Overdue · ${shortDate(task.due_date)}` : `Due ${shortDate(task.due_date)}`, task.assigned_lawyer?.name || task.lawyer)}</small></span>
        </li>
      ))}</ul>
      <form className="hr-add" onSubmit={add}><Sym name="add" size={20} /><input aria-label="Add a preparation step" maxLength={280} onChange={(event) => setTitle(event.target.value)} placeholder="Add a preparation step and press Enter" value={title} />{title.trim() && <button className="lw-btn is-tonal" disabled={busy} type="submit">Add</button>}</form>
    </Panel>
  )
}

function HearingPage({ id }) {
  const navigate = useNavigate()
  const [snack, setSnack] = useState(null)
  const [reminding, setReminding] = useState(false)
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(timer)
  }, [])

  const load = useLoad(() => fetchHearing(id))
  const hearing = load.data
  const history = useLoad(() => fetchHearingActivity(id))
  const matter = useLoad(() => fetchCase(hearing.case_id), Boolean(hearing?.case_id) && can.cases())
  const others = useLoad(() => fetchHearings({ case: caseName(hearing) }).then((list) => list.filter((item) => String(item.case_id) === String(hearing.case_id) && item.id !== hearing.id)), Boolean(hearing?.case_id))

  const say = useCallback((text, error, action) => setSnack({ text, error, action }), [])
  const hideSnack = useCallback(() => setSnack(null), [])
  const refresh = () => { load.reload(); history.reload(); if (hearing?.case_id) others.reload() }
  const actions = useHearingActions({
    onDone: (text, next) => { refresh(); say(text, false, next && next.id !== hearing.next_hearing?.id && { label: 'Open', run: () => navigate(`/court-deadlines/${next.id}/details`) }) },
    onDeleted: (text) => { showSuccessToast(text); navigate('/court-deadlines', { replace: true }) },
  })

  if (!hearing) {
    return (
      <section aria-label="Hearing" className="lw-dash cl-page bf-page hr-page">
        <Path steps={[['Hearings & Calendar', '/court-deadlines']]}>Hearing</Path>
        <section className="lw-card">{load.error
          ? <EmptyState action={<button className="lw-btn is-tonal" onClick={load.reload} type="button"><Sym name="refresh" size={20} />Try again</button>} icon="cloud_off" title="We couldn’t load this hearing">It may have been deleted, or the connection was lost.</EmptyState>
          : <div aria-label="Loading hearing" className="lw-skeleton-rows" role="status">{[1, 2, 3, 4, 5].map((row) => <div key={row}><i /><span><b /><b /></span></div>)}</div>}</section>
      </section>
    )
  }

  const item = matter.data
  const heard = isHeard(hearing)
  const resolved = isResolved(hearing)
  const later = isLater(hearing)
  const result = parseResult(hearing.outcome)
  const next = hearing.next_hearing
  const court = hearingCourt(hearing)
  const day = dayOf(hearing)
  const when = resolved && hearing.status !== 'Cancelled' ? joinDots(heldText(hearing), next && `${hearing.status === 'Adjourned' ? 'adjourned to' : 'next hearing'} ${longDay(next.hearing_datetime)}`)
    : joinDots(fromToday(day), timeText(hearing) + (hearing.time_not_fixed ? '' : ' (PKT)'), startsIn(hearing, now))
  const facts = [
    ['Court', joinDots(court, hearing.city)], ['Bench / court room', hearing.bench], ['Judge', hearing.judge_bench_officer], ['Cause-list number', hearing.cause_list_no],
    ['Hearing date & time', joinDots(longDay(hearing.hearing_datetime), timeText(hearing))], ['Opposing counsel', item?.opposing_counsel],
    ...(hearing.appearing_lawyer || hearing.lawyer ? [['Appearing lawyer', hearing.appearing_lawyer?.name || hearing.lawyer]] : []),
  ]
  const reminders = splitReminders(hearing.reminder)
  const earlier = (others.data || []).filter((other) => new Date(other.hearing_datetime) < new Date(hearing.hearing_datetime)).sort(byTime).reverse()
  const files = item ? caseDocuments(item) : []
  const download = async () => {
    try {
      const url = URL.createObjectURL(await downloadHearingOrder(hearing.id))
      const link = document.createElement('a')
      link.href = url
      link.download = 'court-order.pdf'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) { say(error.message, true) }
  }
  const events = [
    ...(history.data || []).map((entry) => ({ key: entry.id, icon: /next/i.test(entry.action) ? 'event' : 'edit', title: entry.action, body: entry.reason, meta: joinDots(formatPakistanDateTime(entry.created_at), entry.actor) })),
    { key: 'added', icon: 'add', title: 'Hearing added', meta: formatPakistanDateTime(hearing.created_at) },
  ]
  const recordButton = (look) => <button className={`lw-btn ${look}`} onClick={() => actions.record(hearing)} type="button"><Sym name="gavel" size={20} />Record result</button>
  const scheduleButton = (look) => <button className={`lw-btn ${look}`} onClick={() => actions.schedule(hearing)} type="button"><Sym name="event" size={20} />{next ? 'Change next hearing' : 'Schedule next hearing'}</button>

  return (
    <section aria-label="Hearing" className="lw-dash cl-page bf-page hr-page">
      <header className="cl-head">
        <div><Path steps={[['Hearings & Calendar', '/court-deadlines']]}>Hearing</Path><h1>{caseName(hearing)}</h1><p>{joinDots(caseNumber(hearing), item && caseClient(item) && `Client: ${caseClient(item)}`, item && typeLabel(item.case_type))}</p></div>
        <div className="cl-actions">
          <Link className="lw-btn is-outline" to={`/court-deadlines/${hearing.id}`}><Sym name="edit" size={20} />Edit</Link>
          {hearing.status === 'Cancelled' ? <Link className="lw-btn is-primary" to={`/court-deadlines/${hearing.id}`}><Sym name="event" size={20} />Reschedule</Link> : resolved ? scheduleButton('is-primary') : !later && recordButton('is-primary')}
          <MoreMenu items={actions.menu(hearing, { page: true })} />
        </div>
      </header>

      <section className="lw-card">
        <div className="hr-hero"><DateTile value={hearing.hearing_datetime} /><div><span className="hr-when"><HearingChip hearing={hearing} /><small>{when}</small></span><h2>{hearing.purpose || 'Purpose not set'}</h2></div><span className="cl-actions"><CauseListLink court={court} />{!resolved && scheduleButton('is-tonal')}</span></div>
        <dl className="cl-facts">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd className={value ? undefined : 'is-blank'}>{value || 'Not added'}</dd></div>)}</dl>
        {hearing.notes && <div className="hr-notes"><small>Preparation notes</small><p>{hearing.notes}</p></div>}
      </section>

      <div className="cl-overview lw-grid">
        <div className="cs-column">
          <Panel action={heard && <button className="lw-link" onClick={() => actions.record(hearing)} type="button"><Sym name="edit" size={18} />Edit</button>} detail={heard ? '' : 'Fill this in after the hearing. It updates the case timeline.'} title="Result & order">
            {hearing.outcome || heard ? <>
              <dl className="cs-tiles hr-tiles">
                <div><dt>What happened</dt><dd>{result.type || (hearing.outcome ? 'See the note' : hearing.status)}</dd></div>
                <div><dt>Next hearing</dt><dd>{next ? longDay(next.hearing_datetime) : 'Not set'}</dd></div>
              </dl>
              {result.note && <div className="hr-notes"><small>Order / short note</small><p>{result.note}</p></div>}
              {!hearing.outcome && <p className="hr-gap">No result was written down. Choose Edit to add what happened.</p>}
            </> : <div className="hr-about"><Sym name="gavel" size={20} /><span><b>No result yet</b><small>{resolved ? `This hearing was ${hearing.status === 'Completed' ? 'marked completed' : hearing.status.toLowerCase()}${later && hearing.status !== 'Cancelled' ? ' before its date' : ''}.` : later ? `Once it has been held on ${longDay(hearing.hearing_datetime)}, choose Record result to log the order and the next date.` : hearing.requires_review ? 'This hearing is over. Record what happened to keep the case current.' : `After ${hearing.time_not_fixed ? 'the hearing' : timeText(hearing)}, choose Record result to log the order and the next date.`}</small></span>{!resolved && !later && recordButton('is-tonal')}</div>}
            {hearing.has_court_order && <button className="lw-btn is-outline hr-gap" onClick={download} type="button"><Sym name="picture_as_pdf" size={20} />Download court order</button>}
            {next && <Link className="cs-next" to={`/court-deadlines/${next.id}/details`}><DateTile value={next.hearing_datetime} /><span><small>Next hearing · {next.status}</small><b>{longDay(next.hearing_datetime)}</b></span><Sym name="chevron_right" size={20} /></Link>}
          </Panel>

          {can.tasks() && <Checklist hearing={hearing} say={say} />}
          <Panel load={history} title="History"><Timeline items={events} /></Panel>
        </div>

        <div className="cs-column cs-aside">
          <Panel action={!isResolved(hearing) && <button aria-label="Change reminders" className="lw-icon-btn is-tonal" onClick={() => setReminding(true)} title="Change reminders" type="button"><Sym name={reminders.length ? 'edit' : 'add'} size={20} /></button>} title="Reminders">
            {reminders.length ? <ul className="cl-checks">{[...reminders].reverse().map((text) => {
              const date = addDays(day, -reminderDays(text))
              const passed = date < dayOf({ hearing_datetime: now })
              return <li key={text}><Sym name="notifications" size={20} /><span><b>{text}</b><small>{shortDate(date)}{passed && ' · date passed'}</small></span></li>
            })}</ul> : <p>No reminder is set for this hearing.</p>}
          </Panel>
          {hearing.case_id && can.cases() && <Panel load={matter} title="Linked case">{item && <><p className="hr-case-name"><b>{item.name}</b></p><StageChip status={item.status} /><p className="hr-gap">{joinDots(item.case_number, item.court)}</p><Link className="lw-link hr-gap" to={`/cases/view/${item.id}`}>Open case<Sym name="arrow_forward" size={18} /></Link></>}</Panel>}
          {item && <Panel detail="From the linked case" title="Case documents">
            {files.length ? <ul className="lw-files">{files.slice(0, 4).map((file) => <li key={`${file.briefcase_file_id || 'own'}-${file.id}`}><FileIcon name={file.description || ''} /><Link to={`/cases/view/${item.id}?tab=Documents`}><b>{file.description || 'Document'}</b></Link></li>)}</ul> : <p>No documents are linked to this case yet.</p>}
            <Link className="lw-link hr-gap" to={`/cases/view/${item.id}?tab=Documents`}>{files.length ? 'All case documents' : 'Add documents'}<Sym name="arrow_forward" size={18} /></Link>
          </Panel>}
          {hearing.case_id && <Panel load={others} title="Previous hearings">
            {earlier.length ? <ul className="hr-earlier">{earlier.slice(0, 5).map((other) => <li key={other.id}><Link to={`/court-deadlines/${other.id}/details`}><b>{longDay(other.hearing_datetime)}</b><small>{joinDots(other.purpose, resultLine(other) || (other.requires_review ? 'Needs result' : other.status))}</small></Link><Sym name="chevron_right" size={20} /></li>)}</ul> : <p>This is the first hearing recorded for the case.</p>}
          </Panel>}
        </div>
      </div>

      {reminding && <ReminderDialog hearing={hearing} onClose={() => setReminding(false)} onDone={() => { setReminding(false); refresh(); say('Reminders saved.') }} />}
      {actions.dialogs}
      <Snack onClose={hideSnack} snack={snack} />
    </section>
  )
}

function HearingDetails() {
  const { id } = useParams()
  return <HearingPage id={id} key={id} />
}

export default HearingDetails
