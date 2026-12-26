import { Link } from 'react-router-dom'
import Sym from '../../components/Sym'
import { displayCaseNumber } from '../../utils/caseNumber'
import { formatDate } from '../../utils/datePreferences'
import { formatHearingTime, formatPakistanDateTime, hearingCourt } from '../../utils/pakistanTime'
import { currenciesOf, isPayable, joinDots, money, shortDate } from '../clients/clientData'
import { EmptyState, Panel, Timeline } from '../clients/ClientParts'
import { caseClient, caseDocuments, daysAway, historyIcon, isFutureHearing, isUpcoming, shortDay, typeLabel } from './caseData'
import { Chip, DateTile } from './CaseParts'

/** Up to eight hearings around today on one line. */
function HearingLine({ hearings }) {
  const first = hearings.findIndex(isUpcoming)
  const from = Math.max(0, Math.min((first < 0 ? hearings.length : first) - 4, hearings.length - 8))
  const shown = hearings.slice(from, from + 8)
  const kind = (hearing) => {
    const status = String(hearing.status || '').toLowerCase()
    if (status === 'completed') return 'done'
    if (['adjourned', 'postponed'].includes(status)) return 'adjourned'
    if (status === 'cancelled') return 'cancelled'
    return isUpcoming(hearing) ? 'scheduled' : 'open'
  }
  const count = (name) => hearings.filter((hearing) => kind(hearing) === name).length
  const legend = [['done', 'Completed'], ['adjourned', 'Adjourned'], ['scheduled', 'Scheduled'], ['open', 'No outcome yet'], ['cancelled', 'Cancelled']].filter(([name]) => count(name))
  return <>
    <ol className="cs-line">{shown.map((hearing) => <li className={`is-${kind(hearing)}`} key={hearing.id} title={joinDots(shortDate(hearing.hearing_datetime), hearing.purpose, hearing.status)}><span>{shortDay(hearing.hearing_datetime)}</span><i /></li>)}</ol>
    <ul className="cs-legend">{legend.map(([name, label]) => <li className={`is-${name}`} key={name}><i />{label} · {count(name)}</li>)}</ul>
  </>
}

function CaseOverview({ item, can, hearings, history, billing, onOpen, onAddHearing }) {
  const closed = item.status === 'Closed'
  const list = hearings.data || []
  const next = list.find(isUpcoming) || (!hearings.data && item.next_hearing) || null
  const stillSet = closed ? list.filter(isFutureHearing).length : 0
  const tasks = item.tasks || []
  const pending = tasks.filter((task) => !task.is_completed).length
  const overdue = tasks.filter((task) => task.is_overdue && !task.is_completed).length
  const owed = (billing.data || []).filter(isPayable)
  const totals = currenciesOf(owed).map((currency) => money(owed.filter((invoice) => invoice.currency === currency).reduce((sum, invoice) => sum + Number(invoice.balance_amount), 0), currency))
  const due = owed.map((invoice) => invoice.due_date).filter(Boolean).sort()[0]
  const late = owed.some((invoice) => invoice.is_overdue)

  const facts = [
    ['Client', caseClient(item) && (item.client && can.clients ? <Link to={`/clients/${item.client}`}>{caseClient(item)}</Link> : caseClient(item))],
    ['Case type', typeLabel(item.case_type)], ['Court / Forum', item.court],
    ['City / District', item.city], ['Case number', displayCaseNumber(item, '')], ['Stage', item.status],
    ['Opposing party', item.opposing_party], ['Judge / Bench / Officer', item.judge_bench_officer], ['Opposing counsel', item.opposing_counsel],
    ['Opening date', item.start_date && formatDate(item.start_date)],
    closed && ['Closed on', item.end_date && formatDate(item.end_date)], closed && ['Outcome', joinDots(item.closing_reason, item.final_outcome)],
  ].filter(Boolean)
  const references = [['Case number', item.case_number], ['FIR / Diary no.', item.fir_diary], ['Police station', item.police_station]].filter(([, value]) => value)
  const edit = (label) => <Link className="lw-link" to={`/cases/edit/${item.id}`}>{label}<Sym name="chevron_right" size={18} /></Link>
  const open = (tab, label) => <button className="lw-link" onClick={() => onOpen(tab)} type="button">{label}<Sym name="chevron_right" size={18} /></button>

  return (
    <div className="cl-overview lw-grid cs-overview">
      <div className="cs-column">
        <Panel action={edit('Edit')} title="Case information">
          <dl className="cl-facts is-plain cs-facts">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd className={value ? undefined : 'is-blank'}>{value || 'Not added'}</dd></div>)}{item.description && <div className="is-wide"><dt>Summary</dt><dd className="cs-summary">{item.description}</dd></div>}</dl>
        </Panel>
        <Panel action={edit(references.length ? 'Edit references' : 'Add reference')} detail="Diary, FIR and court case numbers" title="Filing & case references">
          {references.length ? <dl className="cs-tiles">{references.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl> : <p>No references yet. Add the case number, FIR or diary number when the case is filed.</p>}
        </Panel>
        <Panel action={history.data?.items.length > 0 && open('History', 'View history')} empty={!history.data?.items.length && <EmptyState icon="history" title="No activity yet" />} load={history} title="Recent activity">
          <Timeline items={(history.data?.items || []).slice(0, 5).map((entry) => ({ key: entry.id, icon: historyIcon(entry.action), title: entry.description, meta: joinDots(formatPakistanDateTime(entry.created_at), entry.actor_name) }))} />
        </Panel>
      </div>
      <div className="cs-column cs-aside">
        <section className="lw-card cs-glance">
          <h2>At a glance</h2>
          {can.hearings && (next ? <Link className="cs-next" to={`/court-deadlines/${next.id}/details`}><DateTile value={next.hearing_datetime} /><span><small>Next hearing</small><b>{joinDots(next.purpose || 'Hearing', next.time_not_fixed ? 'time not fixed' : formatHearingTime(next))}</b><small>{joinDots(hearingCourt(next), daysAway(next.hearing_datetime))}</small></span></Link>
            : <div className="cs-next"><span className="lw-file-icon"><Sym name="event" size={20} /></span><span><small>Next hearing</small><b>{closed ? 'Case closed' : hearings.error ? 'Couldn’t load hearings' : 'No hearing set'}</b></span></div>)}
          {stillSet > 0 && <p className="is-alert">This case is closed, but {stillSet === 1 ? 'a hearing is' : `${stillSet} hearings are`} still scheduled.</p>}
          <ul className="cs-glance-rows">
            <li><button onClick={() => onOpen('Tasks')} type="button"><Sym name="task_alt" size={20} /><span><small>Pending tasks</small><b>{pending} pending</b></span>{overdue > 0 && <Chip icon="error" tone="high">{overdue} overdue</Chip>}</button></li>
            <li><button onClick={() => onOpen('Documents')} type="button"><Sym name="folder_open" size={20} /><span><small>Documents</small><b>{caseDocuments(item).length} linked</b></span></button></li>
            {can.billing && <li><button onClick={() => onOpen('Billing')} type="button"><Sym name="account_balance_wallet" size={20} /><span><small>Outstanding</small><b>{billing.data ? totals.join(' + ') : billing.error ? 'Couldn’t load' : '…'}</b></span>{due && <Chip icon="event" tone={late ? 'high' : 'medium'}>{late ? 'Overdue' : `Due ${shortDay(due)}`}</Chip>}</button></li>}
          </ul>
          {can.hearings && !closed && <button className="lw-btn is-tonal cs-full" onClick={onAddHearing} type="button"><Sym name="add" size={20} />Add Hearing</button>}
        </section>
        {can.hearings && list.length > 0 && <section className="lw-card"><h2>Hearing timeline</h2><p>{list.length === 1 ? shortDate(list[0].hearing_datetime) : `${shortDate(list[0].hearing_datetime)} – ${shortDate(list.at(-1).hearing_datetime)}`}</p><HearingLine hearings={list} /></section>}
      </div>
    </div>
  )
}

export default CaseOverview
