import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Sym from '../../components/Sym'
import { getCurrentWorkspace, isFirmWorkspace, ROLES } from '../../data/workspaceAccess'
import { hearingCourt, pakistanToday } from '../../utils/pakistanTime'
import { Pager } from '../briefcase/BriefcaseParts'
import { Chip, DateTile } from '../case-management/CaseParts'
import { joinDots, plural } from '../clients/clientData'
import { EmptyState, MoreMenu, PillSelect, Segmented, Tabs } from '../clients/ClientParts'
import useNarrow from '../clients/useNarrow'
import HearingCharts from './HearingCharts'
import { benchLine, byTime, caseName, caseNumber, chipOf, clashIds, dayOf, groupsBy, isHeard, lawyerOf, longDay, resultGroups, resultLine, shortDate, timeGroups, timeText, weekOf } from './hearingData'

const STATUSES = [['', 'All statuses'], ['review', 'Needs result'], ['Scheduled', 'Scheduled'], ['Completed', 'Completed'], ['Adjourned', 'Adjourned'], ['Postponed', 'Postponed'], ['Cancelled', 'Cancelled']]
const hasStatus = (hearing, status) => {
  if (!status) return true
  if (status === 'review') return Boolean(hearing.requires_review)
  if (status === 'Scheduled') return !hearing.requires_review && chipOf(hearing)[3] === 'scheduled'
  return hearing.status === status
}

export const HearingChip = ({ hearing }) => {
  const [label, tone, icon] = chipOf(hearing)
  return <Chip icon={icon} tone={tone}>{label}</Chip>
}

/** The one thing to do next with this hearing. */
/** In a table it is plain text; "card" gives it a grey button and an icon. */
export function NextStep({ hearing, onRecord, className = '', card }) {
  const page = `/court-deadlines/${hearing.id}/details`
  const link = (label, to, icon) => <Link className={`lw-btn ${card ? 'is-tonal' : 'is-text'} ${className}`} to={to}>{card && <Sym name={icon} size={18} />}{label}</Link>
  if (hearing.requires_review) return <button className={`lw-btn is-tonal ${className}`} onClick={() => onRecord(hearing)} type="button"><Sym name="gavel" size={18} />Record result</button>
  if (hearing.status === 'Cancelled') return link('Reschedule', `/court-deadlines/${hearing.id}`, 'event')
  if (isHeard(hearing)) return link('View result', page, 'visibility')
  return dayOf(hearing) === pakistanToday() ? link('Prepare', page, 'checklist') : link('View', page, 'visibility')
}

function HearingList({ hearings, clients, toneOf, actions, tab, onTab, onAgenda, customCourts, onSync }) {
  const narrow = useNarrow()
  const [search, setSearch] = useState('')
  const [court, setCourt] = useState('')
  const [status, setStatus] = useState('')
  const [lawyer, setLawyer] = useState('')
  const [view, setView] = useState('list')
  const [size, setSize] = useState(25)
  const [page, setPage] = useState(1)
  const today = pakistanToday()
  const week = weekOf(today)

  const isFirm = isFirmWorkspace()
  // A lawyer in a firm only sees their own hearings, so grouping by lawyer says nothing.
  const byLawyer = isFirm && String(getCurrentWorkspace().roleKey || '').trim().toLowerCase() !== ROLES.lawyer
  const isPending = (hearing) => hearing.requires_review || (dayOf(hearing) >= today && chipOf(hearing)[3] === 'scheduled')
  const inTab = {
    all: () => true,
    today: (hearing) => dayOf(hearing) === today,
    week: (hearing) => week.includes(dayOf(hearing)),
    courts: isPending,
    lawyers: isPending,
    results: (hearing) => hearing.requires_review || isHeard(hearing) || String(hearing.outcome || '').trim() !== '',
  }
  const nameOfLawyer = (hearing) => lawyerOf(hearing) || 'No lawyer assigned'
  const tabs = [
    ['all', 'All', hearings.length], ['today', 'Today', hearings.filter(inTab.today).length], ['week', 'This Week', hearings.filter(inTab.week).length],
    ['courts', 'Court Wise', new Set(hearings.filter(isPending).map((hearing) => hearingCourt(hearing))).size],
    byLawyer && ['lawyers', 'Lawyer Wise', new Set(hearings.filter(isPending).map(nameOfLawyer)).size],
    ['results', 'Hearing Results', hearings.filter(inTab.results).length],
  ].filter(Boolean)
  const active = tabs.some(([key]) => key === tab) ? tab : 'all'

  const clientOf = (hearing) => clients.get(String(hearing.case_id)) || ''
  const words = search.trim().toLowerCase()
  const shown = hearings.filter((hearing) => inTab[active](hearing) && hasStatus(hearing, status)
    && (!court || hearingCourt(hearing) === court) && (!lawyer || nameOfLawyer(hearing) === lawyer)
    && (!words || [caseName(hearing), caseNumber(hearing), clientOf(hearing), hearingCourt(hearing), benchLine(hearing), hearing.purpose].join(' ').toLowerCase().includes(words)))

  const courtCount = plural(new Set(shown.map((hearing) => hearingCourt(hearing))).size, 'court')
  const heading = {
    all: ['All hearings', `${plural(shown.length, 'hearing')} · items that need you first, then by date`],
    today: ['Today’s court appearances', `${longDay(today)} · ${plural(shown.length, 'hearing')} in order of time`],
    week: ['This week', `${shortDate(week[0])} – ${longDay(week[6])} · ${plural(shown.length, 'hearing')}`],
    courts: ['Hearings by court', `Upcoming and needs-result hearings, grouped by court · ${courtCount}`],
    lawyers: ['Hearings by lawyer', 'Upcoming and needs-result hearings, grouped by lawyer'],
    results: ['Hearing results', 'Past hearings: record what happened so the case and next date stay current'],
  }[active]
  const groups = {
    today: () => (shown.length ? [{ key: 'today', rows: [...shown].sort(byTime) }] : []),
    courts: () => groupsBy(shown, (hearing) => hearingCourt(hearing), toneOf),
    lawyers: () => groupsBy(shown, nameOfLawyer),
    results: () => resultGroups(shown),
  }[active]?.() || timeGroups(shown)

  // Pages count hearings, not groups; a group can go on over the next page.
  const pages = Math.max(1, Math.ceil(shown.length / size))
  const at = Math.min(page, pages)
  const visible = []
  let passed = 0
  for (const group of groups) {
    const rows = group.rows.slice(Math.max(0, (at - 1) * size - passed), Math.max(0, at * size - passed))
    passed += group.rows.length
    if (rows.length) visible.push({ ...group, count: group.rows.length, rows })
  }

  const clashes = useMemo(() => clashIds(hearings), [hearings])
  const clashNote = (hearing) => clashes.has(hearing.id) && <small className="is-alert">Same time as another hearing</small>
  const pick = (change) => (value) => { change(value); setPage(1) }
  const filtered = Boolean(words || court || status || lawyer)
  const clear = () => { setSearch(''); setCourt(''); setStatus(''); setLawyer(''); setPage(1) }
  const courts = [...new Set([...hearings.map((hearing) => hearingCourt(hearing)), ...customCourts])].sort()
  const lawyers = [...new Set(hearings.map(nameOfLawyer))].sort()
  const purpose = (hearing) => (active === 'results' && resultLine(hearing) ? `${hearing.purpose ? `${hearing.purpose} → ` : ''}${resultLine(hearing)}` : hearing.purpose)
  const mark = (group) => <>{<i className={`hr-dot ${active === 'courts' ? `hr-${group.tone}` : `is-${group.tone || 'plain'}`}`} />}{group.label}<small>{group.count}</small></>
  const cards = narrow || view === 'grid'
  const lastRow = visible.at(-1)?.rows.at(-1)

  if (!hearings.length) {
    return <section className="lw-card"><EmptyState action={<div className="cl-actions"><Link className="lw-btn is-primary" to="/court-deadlines/new"><Sym name="add" size={20} />Add Hearing</Link><button className="lw-btn is-outline" onClick={onSync} type="button">Official cause lists</button></div>} icon="gavel" title="No hearings yet">Add your first hearing, or open the official cause lists to find the dates of your cases.</EmptyState></section>
  }

  return <>
    {active === 'all' && !filtered && <HearingCharts hearings={hearings} onOpen={onAgenda} toneOf={toneOf} />}
    <section className="lw-card cl-list">
      <Tabs label="Hearing lists" onChange={(key) => { onTab(key); setStatus(''); setPage(1) }} tabs={tabs} value={active} />
      <div className="cl-toolbar">
        <label className="cl-search"><Sym name="search" size={20} /><input aria-label="Search hearings" onChange={(event) => pick(setSearch)(event.target.value)} placeholder="Search case, client or case number" type="search" value={search} /></label>
        <PillSelect label="Court" onChange={pick(setCourt)} options={[['', 'All courts'], ...courts.map((name) => [name, name])]} value={court} />
        <PillSelect label="Status" onChange={pick(setStatus)} options={STATUSES} value={status} />
        {isFirm && <PillSelect label="Lawyer" onChange={pick(setLawyer)} options={[['', 'All lawyers'], ...lawyers.map((name) => [name, name])]} value={lawyer} />}
        {!narrow && <Segmented label="View" name="hearing-view" onChange={setView} options={[['list', 'List', 'view_list'], ['grid', 'Grid', 'grid_view']]} value={view} />}
      </div>
      <div className="hr-heading"><h2>{heading[0]}</h2><p>{heading[1]}</p></div>

      {!visible.length ? (filtered
        ? <EmptyState action={<button className="lw-btn is-tonal" onClick={clear} type="button">Clear filters</button>} icon="search" title="No hearings match">Try another name, court or status.</EmptyState>
        : <EmptyState action={<Link className="lw-btn is-tonal" to={`/court-deadlines/new${active === 'today' ? `?date=${today}` : ''}`}><Sym name="add" size={20} />Add Hearing</Link>} icon="event" title={active === 'today' ? 'Nothing in court today' : 'No hearings here'} />)
        : cards ? visible.map((group) => (
          <section className="hr-group" key={group.key}>
            {group.label && <h3>{mark(group)}</h3>}
            <ul className="cl-cards hr-cards">{group.rows.map((hearing) => (
              <li key={hearing.id}>
                <div className="cl-card-top"><DateTile value={hearing.hearing_datetime} /><HearingChip hearing={hearing} /></div>
                <Link to={`/court-deadlines/${hearing.id}/details`}>{caseName(hearing)}</Link>
                <small>{joinDots(caseNumber(hearing), clientOf(hearing)) || 'No case number'}</small>
                <p><Sym name="account_balance" size={18} /><span>{joinDots(hearingCourt(hearing), hearing.bench)}</span></p>
                <p><Sym name="schedule" size={18} /><span>{shortDate(hearing.hearing_datetime).split(',')[0]} · {timeText(hearing)}{!hearing.time_not_fixed && ' (PKT)'}</span></p>
                {purpose(hearing) && <p><Sym name="flag" size={18} /><span>{purpose(hearing)}</span></p>}
                {isFirm && <p><Sym name="person" size={18} /><span>{nameOfLawyer(hearing)}</span></p>}
                {clashNote(hearing)}
                <footer><NextStep card className="hr-wide" hearing={hearing} onRecord={actions.record} /><MoreMenu items={actions.menu(hearing)} label={`More actions for ${caseName(hearing)}`} up /></footer>
              </li>
            ))}</ul>
          </section>
        )) : (
          <table className={`cl-table hr-table ${isFirm ? 'has-lawyer' : ''}`}>
            <thead><tr><th>Date &amp; time</th><th>Court</th><th>Case</th><th>Purpose</th>{isFirm && <th>Lawyer</th>}<th>Status</th><th>Action</th><th><span className="cl-hidden">More</span></th></tr></thead>
            {visible.map((group) => (
              <tbody key={group.key}>
                {group.label && <tr className="hr-group-row"><th colSpan={isFirm ? 8 : 7} scope="rowgroup"><span>{mark(group)}</span></th></tr>}
                {group.rows.map((hearing) => (
                  <tr key={hearing.id}>
                    <td><b>{longDay(hearing.hearing_datetime)}</b><small>{timeText(hearing)}</small>{clashNote(hearing)}</td>
                    <td title={hearingCourt(hearing)}>{hearingCourt(hearing)}<small>{benchLine(hearing)}</small></td>
                    <td><Link title={caseName(hearing)} to={`/court-deadlines/${hearing.id}/details`}>{caseName(hearing)}</Link><small>{joinDots(caseNumber(hearing), clientOf(hearing))}</small></td>
                    <td title={purpose(hearing)}>{purpose(hearing) || '—'}</td>
                    {isFirm && <td>{lawyerOf(hearing) || '—'}</td>}
                    <td><HearingChip hearing={hearing} /></td>
                    <td><NextStep hearing={hearing} onRecord={actions.record} /></td>
                    <td><MoreMenu items={actions.menu(hearing)} label={`More actions for ${caseName(hearing)}`} up={shown.length > 5 && group === visible.at(-1) && group.rows.indexOf(hearing) >= group.rows.indexOf(lastRow) - 3} /></td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        )}
      {visible.length > 0 && <Pager at={at} count={shown.length} onPage={setPage} onSize={pick(setSize)} pages={pages} size={size} />}
    </section>
  </>
}

export default HearingList
