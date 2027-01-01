import { useCallback, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Sym from '../../components/Sym'
import { fetchCustomCourts } from '../../services/hearingService'
import { countsOnItsDay, hearingCourt, pakistanToday } from '../../utils/pakistanTime'
import { Stat, StatSkeleton } from '../billing/BillingParts'
import { Snack } from '../case-management/CaseParts'
import { joinDots, plural, useLoad } from '../clients/clientData'
import { Breadcrumb, EmptyState, Segmented } from '../clients/ClientParts'
import useNarrow from '../clients/useNarrow'
import useRetry from '../clients/useRetry'
import Agenda from './Agenda'
import { addDays, byTime, can, chipOf, courtTones, dayOf, hasPassed, isResolved, loadClientNames, loadHearings, loadPreparation, timeText } from './hearingData'
import HearingList from './HearingList'
import OfficialCauseLists from './OfficialCauseLists'
import useHearingActions from './useHearingActions'

const VIEWS = [['list', 'My Hearings', 'gavel'], ['agenda', 'Agenda', 'calendar_month'], ['courts', 'Official Court Cause Lists', 'account_balance']]

function Stats({ load, preparation }) {
  if (load.loading) return <div aria-label="Loading figures" className="lw-stats" role="status">{[1, 2, 3, 4].map((item) => <StatSkeleton key={item} />)}</div>
  const lost = { value: '—', detail: 'Not available right now' }
  const today = pakistanToday()
  const hearings = [...(load.data || [])].sort(byTime)
  const inCourt = hearings.filter((hearing) => dayOf(hearing) === today && countsOnItsDay(hearing))
  const left = inCourt.filter((hearing) => !hearing.requires_review && !isResolved(hearing))
  const next = left.find((hearing) => !hearing.time_not_fixed) || left[0]
  const review = hearings.filter((hearing) => hearing.requires_review)
  // The same rule as the server's "upcoming": still on the calendar, up to seven days ahead.
  const coming = hearings.filter((hearing) => chipOf(hearing)[3] === 'scheduled' && hearing.status !== 'Follow up' && dayOf(hearing) >= today && dayOf(hearing) <= addDays(today, 7))
  const courts = new Set(coming.map((hearing) => hearingCourt(hearing))).size
  const tasks = preparation.data || []
  const soon = tasks.filter((task) => task.due_date <= today).length
  return (
    <div className="lw-stats">
      <Stat icon="gavel" label="Hearings Today" {...(!load.data ? lost : { value: inCourt.length, detail: next ? joinDots(`Next: ${timeText(next)}`, hearingCourt(next)) : inCourt.length ? (inCourt.every(hasPassed) ? 'All of today’s hearings are over' : 'Nothing left to attend today') : 'Nothing in court today' })} />
      <Stat icon="history" label="Past Hearings to Review" {...(!load.data ? lost : { value: review.length, detail: review.length ? 'Record results to keep cases current' : 'All results recorded' })} />
      {can.tasks() && <Stat icon="checklist" label="Pending Preparation" {...(!preparation.data ? { ...lost, detail: preparation.error ? lost.detail : 'Loading…' } : { value: tasks.length, detail: soon ? `${soon} due before tomorrow` : tasks.length ? 'None due before tomorrow' : 'Nothing to prepare' })} />}
      <Stat icon="event" label="Upcoming Hearings" {...(!load.data ? lost : { value: coming.length, detail: coming.length ? `Next 7 days · across ${plural(courts, 'court')}` : 'No hearings in the next 7 days' })} />
    </div>
  )
}

function CourtDeadlines() {
  const [params, setParams] = useSearchParams()
  const [snack, setSnack] = useState(null)
  const view = VIEWS.some(([key]) => key === params.get('view')) ? params.get('view') : 'list'
  const load = useLoad(loadHearings)
  const names = useLoad(loadClientNames, can.cases())
  const preparation = useLoad(loadPreparation, can.tasks())
  const customCourts = useLoad(fetchCustomCourts)
  const retryIn = useRetry(load)
  const narrow = useNarrow()

  const hearings = useMemo(() => load.data || [], [load.data])
  const clients = names.data || new Map()
  const toneOf = useMemo(() => courtTones(hearings), [hearings])
  const hideSnack = useCallback(() => setSnack(null), [])
  const refresh = () => { load.reload(); if (can.tasks()) preparation.reload() }
  const actions = useHearingActions({ onDone: (text) => { refresh(); setSnack({ text }) } })
  const open = (values) => setParams(values, { replace: true })

  const failed = <section className="lw-card"><EmptyState action={<button className="lw-btn is-primary" onClick={refresh} type="button"><Sym name="refresh" size={20} />Try again</button>} icon="cloud_off" title="We couldn’t load your hearings">Check your internet connection and try again. Your data is safe.</EmptyState></section>
  const waiting = <section aria-label="Loading hearings" className="lw-card lw-skeleton-rows" role="status">{[1, 2, 3, 4, 5, 6].map((row) => <div key={row}><i /><span><b /><b /></span></div>)}</section>

  return (
    <section aria-label="Hearings and calendar" className="lw-dash cl-page bf-page bl-page hr-page">
      <header className="cl-head">
        <div><Breadcrumb parent="Dashboard" to="/dashboard">Hearings &amp; Calendar</Breadcrumb><h1>Hearings &amp; Calendar</h1><p>Every court date, its preparation and its result in one place.</p></div>
        <div className="cl-actions">
          <a aria-label="How Hearings & Calendar works" className="lw-icon-btn" href="/watch-guides/court-deadline-management" rel="noreferrer" target="_blank" title="Guide"><Sym name="help" /></a>
          {view !== 'courts' && <button className="lw-btn is-outline" onClick={() => open({ view: 'courts' })} type="button"><Sym name="account_balance" size={20} />Official cause lists</button>}
          <Link className="lw-btn is-primary" to="/court-deadlines/new"><Sym name="add" size={20} />Add Hearing</Link>
        </div>
      </header>

      {view !== 'courts' && <Stats load={load} preparation={preparation} />}
      <Segmented label="Section" name="hearing-section" onChange={(next) => open(next === 'list' ? {} : { view: next })} options={VIEWS.map(([key, text, icon]) => [key, narrow && key === 'courts' ? 'Cause lists' : text, icon])} value={view} />

      {view === 'courts' ? <OfficialCauseLists hearings={hearings} />
        : load.loading ? waiting
          : !load.data ? failed
            : view === 'agenda' ? <Agenda actions={actions} hearings={hearings} initial={params.get('show')} onChanged={() => preparation.reload()} say={(text, error) => setSnack({ text, error })} />
              : <HearingList actions={actions} clients={clients} customCourts={(customCourts.data || []).map((court) => court.name)} hearings={hearings} onAgenda={(show) => open({ view: 'agenda', show })} onSync={() => open({ view: 'courts' })} onTab={(tab) => open(tab === 'all' ? {} : { tab })} tab={params.get('tab') || 'all'} toneOf={toneOf} />}

      {actions.dialogs}
      {load.error && view !== 'courts' ? <div className="lw-snack" role="alert"><span>Couldn’t reach the server.{retryIn > 0 && ` Retrying in ${retryIn} s.`}</span><button onClick={refresh} type="button">Retry</button></div> : <Snack onClose={hideSnack} snack={snack} />}
    </section>
  )
}

export default CourtDeadlines
