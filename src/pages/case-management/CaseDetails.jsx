import { useCallback, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import Sym from '../../components/Sym'
import { canAccessRoute } from '../../data/workspaceAccess'
import { fetchCaseNotes } from '../../services/caseCollaborationService'
import { fetchTasks } from '../../services/taskReminderService'
import { displayCaseNumber } from '../../utils/caseNumber'
import { formatDate } from '../../utils/datePreferences'
import { loadBilling, useLoad } from '../clients/clientData'
import { StageChip } from '../clients/ClientOverview'
import { Breadcrumb, EmptyState, MoreMenu } from '../clients/ClientParts'
import { CASE_STAGES } from '../dashboard/dashboardData'
import { caseDocuments, fetchCase, fetchCaseHearings, fetchHistory, shortDay, stageDates, typeLabel, updateCase } from './caseData'
import { CloseDialog, HearingDialog, ReopenDialog, TaskDialog } from './CaseDialogs'
import CaseDocuments from './CaseDocuments'
import CaseOverview from './CaseOverview'
import { Confirm, Snack } from './CaseParts'
import { CaseBilling, CaseHistory } from './CaseRecords'
import { CaseHearings, CaseNotes, CaseParties, CaseTasks } from './CaseWorkTabs'

function StageRow({ item, entries }) {
  const dates = stageDates(item, entries)
  const now = Math.max(0, CASE_STAGES.indexOf(item.status))
  return (
    <div className="cs-progress">
      <small>Stage {now + 1} of {CASE_STAGES.length}</small>
      <ol>{CASE_STAGES.map((stage, index) => {
        const isDone = index < now || item.status === 'Closed'
        const date = index <= now && dates[stage] ? shortDay(dates[stage]) : ''
        return <li aria-current={index === now ? 'step' : undefined} className={isDone ? 'is-done' : index === now ? 'is-current' : ''} key={stage}><i>{isDone ? <Sym name="check" size={18} /> : index + 1}</i><span><b>{stage}</b><small>{date ? (index === now && !isDone ? `Since ${date}` : date) : '—'}</small></span></li>
      })}</ol>
    </div>
  )
}

function CasePage({ id }) {
  const [params, setParams] = useSearchParams()
  const [dialog, setDialog] = useState(() => (params.get('add') === '1' ? { Hearings: 'hearing', Tasks: 'task' }[params.get('tab')] || '' : ''))
  const [snack, setSnack] = useState(null)
  const [changing, setChanging] = useState(false)
  const can = { hearings: canAccessRoute('court-deadlines'), tasks: canAccessRoute('calendar'), billing: canAccessRoute('billing'), clients: canAccessRoute('clients'), lex: canAccessRoute('ask-lex-ai') }

  const load = useLoad(() => fetchCase(id))
  const item = load.data
  const history = useLoad(() => fetchHistory(id))
  const hearings = useLoad(() => fetchCaseHearings(item), can.hearings && Boolean(item))
  // Priority, reminder and repeat are kept with the task's entry in Tasks.
  const records = useLoad(() => fetchTasks({ search: item.name }), can.tasks && Boolean(item?.tasks?.length))
  const billing = useLoad(() => loadBilling({ case: id }), can.billing)
  const notes = useLoad(() => fetchCaseNotes(id))

  const say = (text, action) => setSnack({ text, action: action || null })
  const hideSnack = useCallback(() => setSnack(null), [])
  const refresh = () => [load, history, can.hearings && hearings, can.tasks && records].filter(Boolean).forEach((part) => part.reload())
  const finished = (text) => { setDialog(''); refresh(); say(text) }

  if (!item) {
    return (
      <section aria-label="Case details" className="lw-dash cl-page">
        <Breadcrumb parent="Cases" to="/cases">Case</Breadcrumb>
        <section className="lw-card">{load.error
          ? <EmptyState action={<button className="lw-btn is-tonal" onClick={load.reload} type="button"><Sym name="refresh" size={20} />Try again</button>} icon="cloud_off" title="We couldn’t load this case">Check your internet connection and try again.</EmptyState>
          : <div aria-label="Loading case" className="lw-skeleton-rows" role="status">{[1, 2, 3, 4, 5].map((row) => <div key={row}><i /><span><b /><b /></span></div>)}</div>}</section>
      </section>
    )
  }

  const closed = item.status === 'Closed'
  const partyCount = [item.client_name || item.client, item.opposing_party, item.opposing_counsel].filter(Boolean).length + (item.opposing_parties || []).length
  const tabs = [
    ['Overview'], can.hearings && ['Hearings', hearings.data?.length], ['Tasks', item.tasks?.length || 0], ['Documents', caseDocuments(item).length],
    can.billing && ['Billing'], ['History'], ['Parties', partyCount], ['Notes', notes.data?.length],
  ].filter(Boolean)
  const tab = tabs.some(([name]) => name === params.get('tab')) ? params.get('tab') : 'Overview'
  const openTab = (name) => {
    setParams(name === 'Overview' ? {} : { tab: name }, { replace: true })
    if (name === 'History') history.reload()
  }

  const setStage = async (status, undo = true) => {
    if (status === 'Closed') { setDialog('close'); return }
    const before = item.status
    setChanging(true)
    try {
      await updateCase(id, { status })
      refresh()
      say(`Stage changed to ${status}.`, undo && { label: 'Undo', run: () => setStage(before, false) })
    } catch (error) {
      say(error.message)
    } finally {
      setChanging(false)
    }
  }
  const setArchived = async (value) => {
    await updateCase(id, { is_archived: value })
    refresh()
    say(value ? 'Case archived.' : 'Case restored.')
  }
  const tryRestore = () => setArchived(false).catch((error) => say(error.message))
  const shared = { item, refresh, say }

  return (
    <section aria-label="Case details" className="lw-dash cl-page cs-page">
      <Breadcrumb parent="Cases" to="/cases">{item.name}</Breadcrumb>
      {item.is_archived && <div className="cl-banner cs-draft" role="status"><Sym name="archive" size={20} /><p>This case is archived. It is hidden from your active cases; its records are kept.</p><button className="lw-btn is-tonal" onClick={tryRestore} type="button">Restore</button></div>}

      <header className="lw-card cl-hero">
        <div className="cl-hero-top">
          <div className="cl-hero-name"><p>{displayCaseNumber(item, 'Not filed yet')}</p><h1>{item.name}</h1></div>
          <div className="cl-actions">
            {closed ? <StageChip status="Closed" /> : <label className="cs-stage"><StageChip status={item.status} /><Sym name="arrow_drop_down" size={20} /><select aria-label="Case stage" disabled={changing} onChange={(event) => setStage(event.target.value)} value={item.status || 'New'}>{CASE_STAGES.map((stage) => <option key={stage}>{stage}</option>)}</select></label>}
            <button className="lw-btn is-outline" onClick={() => setDialog(closed ? 'reopen' : 'close')} type="button"><Sym name={closed ? 'lock_open' : 'check_circle'} size={20} />{closed ? 'Reopen Case' : 'Close Case'}</button>
            <Link className="lw-btn is-primary" to={`/cases/edit/${id}`}><Sym name="edit" size={20} />Edit Case</Link>
            <MoreMenu items={[
              { label: 'Ask Lex AI', icon: 'auto_awesome', to: `/ask-lex-ai?caseId=${id}`, hidden: !can.lex },
              { label: 'Add hearing', icon: 'event', onClick: () => setDialog('hearing'), hidden: closed || !can.hearings },
              { label: 'Add task', icon: 'add_task', onClick: () => setDialog('task'), hidden: closed || !can.tasks },
              item.is_archived ? { label: 'Restore', icon: 'unarchive', onClick: tryRestore } : { label: 'Archive', icon: 'archive', onClick: () => setDialog('archive') },
            ]} />
          </div>
        </div>
        <ul className="cs-meta">{[['flag', `Stage: ${item.status || 'New'}`], ['account_balance', item.court || 'Court not added'], ['location_on', item.city], ['calendar_month', item.start_date && `Opened ${formatDate(item.start_date)}`], ['category', typeLabel(item.case_type)]].filter(([, text]) => text).map(([icon, text]) => <li key={icon}><Sym name={icon} size={18} />{text}</li>)}</ul>
        <StageRow entries={history.data?.items} item={item} />
      </header>

      <div className="lw-tabs cl-tabs cl-detail-tabs">{tabs.map(([name, count]) => <button aria-pressed={tab === name} key={name} onClick={() => openTab(name)} type="button">{name}{count > 0 && <small>{count}</small>}</button>)}</div>

      {tab === 'Overview' && <CaseOverview billing={billing} can={can} hearings={hearings} history={history} item={item} onAddHearing={() => setDialog('hearing')} onOpen={openTab} />}
      {tab === 'Hearings' && <CaseHearings {...shared} hearings={hearings} onAdd={() => setDialog('hearing')} />}
      {tab === 'Tasks' && <CaseTasks {...shared} onAdd={() => setDialog('task')} records={records} />}
      {tab === 'Documents' && <CaseDocuments {...shared} />}
      {tab === 'Billing' && <CaseBilling billing={billing} item={item} />}
      {tab === 'History' && <CaseHistory history={history} item={item} onOpen={openTab} />}
      {tab === 'Parties' && <CaseParties {...shared} />}
      {tab === 'Notes' && <CaseNotes {...shared} notes={notes} />}

      {dialog === 'close' && <CloseDialog hearings={hearings.data || []} item={item} onClose={() => setDialog('')} onDone={finished} />}
      {dialog === 'reopen' && <ReopenDialog item={item} onClose={() => setDialog('')} onDone={finished} />}
      {dialog === 'hearing' && <HearingDialog item={item} onClose={() => setDialog('')} onDone={finished} />}
      {dialog === 'task' && <TaskDialog item={item} onClose={() => setDialog('')} onDone={finished} />}
      {dialog === 'archive' && <Confirm confirm="Archive case" onClose={() => setDialog('')} run={() => setArchived(true)} title="Archive this case?">{item.name} moves to Archived Cases. Hearings and tasks stay saved and you can restore it any time.</Confirm>}
      <Snack onClose={hideSnack} snack={snack} />
    </section>
  )
}

/** Each case gets a fresh page, so nothing of the last one is ever shown. */
function CaseDetails() {
  const { id } = useParams()
  return <CasePage id={id} key={id} />
}

export default CaseDetails
