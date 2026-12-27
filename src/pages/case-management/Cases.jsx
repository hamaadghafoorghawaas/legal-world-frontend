import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Dialog from '../../components/Dialog'
import DateInput from '../../components/DateInput'
import Sym from '../../components/Sym'
import { canAccessRoute, isFirmWorkspace } from '../../data/workspaceAccess'
import { fetchHearings } from '../../services/hearingService'
import { displayCaseNumber } from '../../utils/caseNumber'
import { formatDate } from '../../utils/datePreferences'
import { pakistanDateKey, pakistanToday } from '../../utils/pakistanTime'
import { joinDots, plural, useLoad } from '../clients/clientData'
import { StageChip } from '../clients/ClientOverview'
import { Breadcrumb, EmptyState, GuideLink, MoreMenu, PillSelect, Segmented, Tabs } from '../clients/ClientParts'
import useNarrow from '../clients/useNarrow'
import { Sparkline } from '../dashboard/DashboardCharts'
import { activeCaseTrend, addDays, CASE_STAGES } from '../dashboard/dashboardData'
import { CASE_TYPES, caseClient, fetchCases, fetchCaseSummary, isUpcoming, shortDay, typeLabel, updateCase } from './caseData'
import { Chips, Confirm, Snack } from './CaseParts'

const TABS = [
  ['All', () => true],
  ['New', (row) => row.status === 'New'],
  ['Active', (row) => row.status !== 'Closed'],
  ['Upcoming Hearings', (row) => Boolean(row.next)],
  ['Closed', (row) => row.status === 'Closed'],
]
const COLUMNS = [['title', 'Case title'], ['client', 'Client'], ['', 'Type'], ['', 'Court'], ['', 'Case No.'], ['next', 'Next date'], ['status', 'Status']]
const NEXT_DATES = [['', 'Any time'], ['7', 'Next 7 days'], ['30', 'Next 30 days'], ['set', 'Any upcoming hearing'], ['none', 'No upcoming hearing']]
const PAGE_SIZES = [10, 25, 50, 100]
const noFilters = { client: '', types: [], statuses: [], court: '', city: '', next: '', from: '', to: '' }

const optionsOf = (rows, field) => [...new Set(rows.map((row) => row[field]).filter(Boolean))].sort((a, b) => a.localeCompare(b))
const toggled = (list, value) => (list.includes(value) ? list.filter((item) => item !== value) : [...list, value])

function matches(row, filters) {
  const nextDay = row.next && pakistanDateKey(row.next)
  return (!filters.client || row.clientId === filters.client)
    && (!filters.types.length || filters.types.includes(row.type))
    && (!filters.statuses.length || filters.statuses.includes(row.status))
    && (!filters.court || row.court === filters.court)
    && (!filters.city || row.city === filters.city)
    && (!filters.from || row.opened >= filters.from)
    && (!filters.to || (row.opened && row.opened <= filters.to))
    && (!filters.next || (filters.next === 'none' ? !nextDay : nextDay && (filters.next === 'set' || nextDay <= addDays(pakistanToday(), Number(filters.next)))))
}

function compareRows(sort) {
  return (a, b) => {
    const [first, second] = [a[sort.field] || '', b[sort.field] || '']
    // Cases without a hearing ahead always stay below the dated ones.
    if (sort.field === 'next' && (!first || !second)) return Number(!first) - Number(!second)
    const order = sort.field === 'next' ? new Date(first) - new Date(second) : first.localeCompare(second, undefined, { numeric: true, sensitivity: 'base' })
    return sort.up ? order : -order
  }
}

function FilterSheet({ rows, clients, filters, count, onChange, onClose }) {
  const set = (field) => (event) => onChange({ ...filters, [field]: event.target.value })
  const select = (label, field, any, options) => (
    <label className="lx-field"><span>{label}</span><select onChange={set(field)} value={filters[field]}>{any && <option value="">{any}</option>}{options.map((option) => (Array.isArray(option) ? <option key={option[0]} value={option[0]}>{option[1]}</option> : <option key={option}>{option}</option>))}</select></label>
  )
  return (
    <Dialog cancelLabel="Clear all" className="cs-sheet" footer={<button className="lw-btn is-primary" type="submit">Show {plural(count, 'case')}</button>} onCancel={() => onChange(noFilters)} onClose={onClose} onSubmit={onClose} title="Filters">
      <div className="cs-sheet-body">
        {select('Client', 'client', 'Any client', clients)}
        <div className="lx-field"><span>Case Type</span><Chips label="Case type" onPick={(type) => onChange({ ...filters, types: toggled(filters.types, type) })} options={CASE_TYPES.map((type) => [type, typeLabel(type)])} value={filters.types} /></div>
        <div className="lx-field"><span>Status</span><Chips label="Status" onPick={(status) => onChange({ ...filters, statuses: toggled(filters.statuses, status) })} options={CASE_STAGES} value={filters.statuses} /></div>
        {select('Court / Forum', 'court', 'Any court', optionsOf(rows, 'court'))}
        {select('City / District', 'city', 'Any city', optionsOf(rows, 'city'))}
        {select('Next date', 'next', '', NEXT_DATES)}
        <div className="cl-pair">
          <label className="lx-field"><span>Opened from</span><DateInput max={filters.to || undefined} onChange={set('from')} value={filters.from} /></label>
          <label className="lx-field"><span>Opened until</span><DateInput min={filters.from || undefined} onChange={set('to')} value={filters.to} /></label>
        </div>
      </div>
    </Dialog>
  )
}

function Cases() {
  const [params, setParams] = useSearchParams()
  const archive = params.get('archived') === '1'
  const [tab, setTab] = useState(0)
  const [text, setText] = useState('')
  const [filters, setFilters] = useState(noFilters)
  const [showFilters, setShowFilters] = useState(false)
  const [sort, setSort] = useState({ field: 'next', up: true })
  const [view, setView] = useState('list')
  const [page, setPage] = useState(1)
  const [size, setSize] = useState(25)
  const [archiving, setArchiving] = useState(null)
  const [snack, setSnack] = useState(null)
  const narrow = useNarrow()
  const canSee = { hearings: canAccessRoute('court-deadlines'), tasks: canAccessRoute('calendar') }

  const current = useLoad(() => fetchCases(false))
  const archived = useLoad(() => fetchCases(true), archive)
  const summary = useLoad(fetchCaseSummary)
  const hearings = useLoad(() => fetchHearings({ from: pakistanToday() }).then((items) => items.filter(isUpcoming)), canSee.hearings)
  const list = archive ? archived : current

  const rows = useMemo(() => {
    const nextByCase = new Map()
    for (const hearing of hearings.data || []) {
      const known = nextByCase.get(String(hearing.case_id))
      if (hearing.case_id && (!known || new Date(hearing.hearing_datetime) < new Date(known))) nextByCase.set(String(hearing.case_id), hearing.hearing_datetime)
    }
    return (list.data || []).map((item) => ({
      id: item.id, item,
      title: item.name || 'Untitled case', client: caseClient(item), clientId: item.client ? String(item.client) : '',
      type: item.case_type || '', court: item.court || '', city: item.city || '', status: item.status || 'New',
      opened: String(item.start_date || item.created_at || '').slice(0, 10),
      // The next hearing of an open case. A closed case has none, and its end date is never shown here.
      next: item.status === 'Closed' ? '' : nextByCase.get(String(item.id)) || item.next_hearing?.hearing_datetime || '',
      words: [item.name, caseClient(item), typeLabel(item.case_type), item.court, item.case_number, item.status, item.city, item.fir_diary, item.police_station, item.opposing_party, item.description, item.assigned_name].join(' ').toLowerCase(),
    }))
  }, [list.data, hearings.data])

  // Only clients that still exist can be chosen, under their present name.
  const clients = useMemo(() => {
    const names = new Map((list.data || []).filter((item) => item.client && item.client_display_name).map((item) => [String(item.client), `${item.client_display_name}${item.client_archived ? ' (archived)' : ''}`]))
    return [...names].sort((a, b) => a[1].localeCompare(b[1]))
  }, [list.data])

  const search = text.trim().toLowerCase()
  const inTab = archive ? () => true : TABS[tab][1]
  const found = rows.filter((row) => (!search || row.words.includes(search)) && matches(row, filters))
  const shown = found.filter(inTab).sort(compareRows(sort))
  const pages = Math.max(1, Math.ceil(shown.length / size))
  const at = Math.min(page, pages)
  const visible = shown.slice((at - 1) * size, at * size)

  const change = (next) => { setFilters(next); setPage(1) }
  const reset = () => { change(noFilters); setText('') }
  const active = [
    filters.client && [`Client: ${clients.find(([id]) => id === filters.client)?.[1] || ''}`, { client: '' }],
    ...filters.types.map((type) => [`Case Type: ${typeLabel(type)}`, { types: toggled(filters.types, type) }]),
    ...filters.statuses.map((status) => [`Status: ${status}`, { statuses: toggled(filters.statuses, status) }]),
    filters.court && [`Court: ${filters.court}`, { court: '' }],
    filters.city && [`City: ${filters.city}`, { city: '' }],
    filters.next && [`Next date: ${NEXT_DATES.find(([key]) => key === filters.next)[1]}`, { next: '' }],
    filters.from && [`Opened from ${formatDate(filters.from)}`, { from: '' }],
    filters.to && [`Opened until ${formatDate(filters.to)}`, { to: '' }],
  ].filter(Boolean)

  const refresh = () => [current, summary, archive && archived].filter(Boolean).forEach((load) => load.reload())
  // Archive and Restore are the same request with the flag turned around, so
  // Undo is simply the other one.
  const setArchived = async (row, value, undo = true) => {
    await updateCase(row.id, { is_archived: value })
    setSnack({ text: value ? `“${row.title}” archived.` : `“${row.title}” restored.`, action: undo ? { label: 'Undo', run: () => tryArchived(row, !value, false) } : null })
    refresh()
  }
  const tryArchived = (row, value, undo) => setArchived(row, value, undo).catch((error) => setSnack({ text: error.message, error: true }))

  const menu = (row, index) => (
    <MoreMenu
      label={`Actions for ${row.title}`} up={index > 2 && index >= visible.length - 3}
      items={[
        { label: 'Open case', icon: 'open_in_new', to: `/cases/view/${row.id}` },
        { label: 'Edit case', icon: 'edit', to: `/cases/edit/${row.id}` },
        { label: 'Add hearing', icon: 'event', to: `/cases/view/${row.id}?tab=Hearings&add=1`, hidden: archive || row.status === 'Closed' || !canSee.hearings },
        { label: 'Add task', icon: 'add_task', to: `/cases/view/${row.id}?tab=Tasks&add=1`, hidden: archive || row.status === 'Closed' || !canSee.tasks },
        archive ? { label: 'Restore', icon: 'unarchive', onClick: () => tryArchived(row, false) } : { label: 'Archive', icon: 'archive', onClick: () => setArchiving(row) },
      ]}
    />
  )
  const nextDate = (row) => (row.next ? formatDate(pakistanDateKey(row.next)) : row.status === 'Closed' ? '—' : 'Not set')
  const number = (row) => displayCaseNumber(row.item, 'Not filed yet')

  const live = current.data || []
  const month = pakistanToday().slice(0, 7)
  const courts = new Set(live.map((item) => item.court).filter(Boolean)).size
  const opened = live.filter((item) => String(item.start_date || item.created_at).startsWith(month)).length
  const nextHearing = [...(hearings.data || [])].sort((a, b) => new Date(a.hearing_datetime) - new Date(b.hearing_datetime))[0]
  const none = summary.data?.total === 0
  const stats = [
    ['Total Cases', 'folder', 'total', none ? 'No cases yet' : courts ? `Across ${plural(courts, 'court')}` : 'All cases, archived included'],
    ['Active Cases', 'work', 'active', none ? 'Nothing in progress' : opened ? `${opened} opened this month` : 'Open and not archived'],
    ['Upcoming Hearings', 'gavel', 'upcoming_hearings', nextHearing ? joinDots(`Next: ${shortDay(nextHearing.hearing_datetime)}`, nextHearing.court_forum) : 'No hearings scheduled'],
    ['Archived Cases', 'archive', 'archived', summary.data?.archived ? 'Restore anytime' : 'Nothing archived'],
  ]
  const addCase = <Link className="lw-btn is-primary" to="/cases/new"><Sym name="add" size={20} />Add New Case</Link>
  const toggleArchive = () => { setParams(archive ? {} : { archived: '1' }); setPage(1) }

  return (
    <section aria-label="Cases" className="lw-dash cl-page cs-list-page">
      <header className="cl-head">
        <div><Breadcrumb parent="Dashboard" to="/dashboard">Cases</Breadcrumb><h1>{archive ? 'Archived Cases' : 'Cases'}</h1><p>{archive ? 'Hearings, tasks and documents are kept. Restore a case any time.' : 'Track every case, hearing and filing in one place.'}</p></div>
        <div className="cl-actions">
          <GuideLink />
          {isFirmWorkspace() && <MoreMenu label="Team pages" items={[
            { label: 'Notes', icon: 'sticky_note_2', to: '/communications', hidden: !canAccessRoute('communications') },
            { label: 'Approvals', icon: 'approval', to: '/approvals', hidden: !canAccessRoute('approvals') },
          ]} />}
          <button className="lw-btn is-outline" onClick={toggleArchive} type="button"><Sym name={archive ? 'arrow_back' : 'archive'} size={20} />{archive ? 'Back to Cases' : 'View Archived'}</button>
          {!archive && addCase}
        </div>
      </header>

      <div className="lw-stats is-grid">
        {stats.map(([label, icon, key, detail]) => (summary.loading
          ? <div className="lw-card lw-stat lw-stat-skeleton" key={key}><i /><b /><b /></div>
          : <article className="lw-card lw-stat cl-stat" key={key}><div className="lw-stat-label"><i><Sym name={icon} size={20} /></i>{label}</div><div className="lw-stat-value"><strong>{summary.data?.[key] ?? '—'}</strong>{key === 'active' && live.length > 0 && <Sparkline label="Open cases over the last six months" values={activeCaseTrend(live)} />}</div><small>{summary.data ? detail : 'Couldn’t load'}</small></article>))}
      </div>

      <section className="lw-card cl-list">
        {!archive && <Tabs label="Case lists" onChange={(index) => { setTab(index); setPage(1) }} tabs={TABS.map(([label, test], index) => [index, label, list.data ? rows.filter(test).length : null])} value={tab} />}
        <div className="cl-toolbar">
          <label className="cl-search"><Sym name="search" size={20} /><input aria-label="Search cases" onChange={(event) => { setText(event.target.value); setPage(1) }} placeholder="Search title, client or case no." type="search" value={text} /></label>
          <PillSelect label="Client" onChange={(client) => change({ ...filters, client })} options={[['', 'Client'], ...clients]} value={filters.client} />
          <PillSelect label="Case type" onChange={(type) => type !== 'many' && change({ ...filters, types: type ? [type] : [] })} options={[['', narrow ? 'Type' : 'Case Type'], ...(filters.types.length > 1 ? [['many', `${narrow ? 'Type' : 'Case Type'} · ${filters.types.length}`]] : []), ...CASE_TYPES.map((type) => [type, typeLabel(type)])]} value={filters.types.length > 1 ? 'many' : filters.types[0] || ''} />
          <button className="lw-btn is-outline" onClick={() => setShowFilters(true)} type="button"><Sym name="tune" size={20} />Filters{active.length > 0 && ` · ${active.length}`}</button>
          {!narrow && <Segmented label="View" name="case-view" onChange={setView} options={[['list', 'List', 'view_list'], ['grid', 'Grid', 'grid_view']]} value={view} />}
        </div>
        {active.length > 0 && <div className="cs-active">
          {active.map(([label, clear]) => <button aria-label={`Remove filter ${label}`} key={label} onClick={() => change({ ...filters, ...clear })} type="button">{label}<Sym name="close" size={16} /></button>)}
          <button className="lw-link" onClick={() => change(noFilters)} type="button">Clear all</button>
        </div>}

        {list.error && !list.data ? (
          <EmptyState action={<button className="lw-btn is-tonal" onClick={refresh} type="button"><Sym name="refresh" size={20} />Try again</button>} icon="cloud_off" title="We couldn’t load your cases">Check your internet connection and try again. Your data is safe.</EmptyState>
        ) : !list.data ? (
          <div aria-label="Loading cases" className="lw-skeleton-rows" role="status">{Array.from({ length: 7 }, (_, index) => <div key={index}><i /><span><b /><b /></span><span><b /></span><span><b /></span></div>)}</div>
        ) : !rows.length ? (archive
          ? <EmptyState icon="archive" title="Nothing archived">Cases you archive are kept here and can be restored any time.</EmptyState>
          : <EmptyState action={addCase} icon="folder_open" title="Add your first case">Track hearings, tasks, documents and billing for every matter in one place.</EmptyState>
        ) : !shown.length ? (
          <EmptyState action={(search || active.length > 0) && <button className="lw-btn is-tonal" onClick={reset} type="button">Clear search and filters</button>} icon="search" title="No cases match">{search || active.length ? 'Try another word, or clear the filters.' : 'There are no cases in this tab.'}</EmptyState>
        ) : narrow || view === 'grid' ? (
          <ul className="cl-cards cs-cards">
            {visible.map((row, index) => (
              <li key={row.id}>
                <div className="cl-card-top"><StageChip status={row.status} />{menu(row, index)}</div>
                <Link to={`/cases/view/${row.id}`}>{row.title}</Link>
                <small>{joinDots(number(row), typeLabel(row.type))}</small>
                <hr />
                <p><Sym name="person" size={18} /><span>{row.client || 'No client'}</span></p>
                <p><Sym name="account_balance" size={18} /><span>{joinDots(row.court, row.city) || 'Court not added'}</span></p>
                <p><Sym name="event" size={18} /><span>{row.next ? `Next hearing · ${nextDate(row)}` : 'No hearing set'}</span></p>
              </li>
            ))}
          </ul>
        ) : (
          <table className="cl-table cs-cases">
            <thead><tr>
              {COLUMNS.map(([field, label]) => {
                const on = field && sort.field === field
                return <th aria-sort={field ? (on ? (sort.up ? 'ascending' : 'descending') : 'none') : undefined} key={label}>{field ? <button onClick={() => { setSort({ field, up: on ? !sort.up : true }); setPage(1) }} type="button">{label}{on && <Sym name={sort.up ? 'arrow_upward' : 'arrow_downward'} size={16} />}</button> : label}</th>
              })}
              <th><span className="cl-hidden">Actions</span></th>
            </tr></thead>
            <tbody>{visible.map((row, index) => (
              <tr key={row.id}>
                <td><Link title={row.title} to={`/cases/view/${row.id}`}>{row.title}</Link></td>
                <td title={row.client}>{row.client || '—'}</td>
                <td>{typeLabel(row.type) || '—'}</td>
                <td title={row.court}>{row.court || '—'}</td>
                <td className={row.item.case_number ? undefined : 'is-muted'}>{number(row)}</td>
                <td className={row.next ? undefined : 'is-muted'}>{nextDate(row)}</td>
                <td><StageChip status={row.status} /></td>
                <td>{menu(row, index)}</td>
              </tr>
            ))}</tbody>
          </table>
        )}

        {shown.length > 0 && <footer className="cl-pager">
          <label>Rows per page<PillSelect label="Rows per page" onChange={(value) => { setSize(Number(value)); setPage(1) }} options={PAGE_SIZES.map((value) => [value, String(value)])} value={size} /></label>
          <span role="status">{(at - 1) * size + 1}–{Math.min(at * size, shown.length)} of {shown.length}</span>
          <button aria-label="Previous page" className="lw-icon-btn" disabled={at <= 1} onClick={() => setPage(at - 1)} type="button"><Sym name="chevron_left" /></button>
          <button aria-label="Next page" className="lw-icon-btn" disabled={at >= pages} onClick={() => setPage(at + 1)} type="button"><Sym name="chevron_right" /></button>
        </footer>}
      </section>

      {!archive && rows.length > 0 && <div className="lw-fab">{addCase}</div>}
      {showFilters && <FilterSheet clients={clients} count={shown.length} filters={filters} onChange={change} onClose={() => setShowFilters(false)} rows={rows} />}
      {archiving && <Confirm confirm="Archive case" onClose={() => setArchiving(null)} run={() => setArchived(archiving, true)} title="Archive this case?">{archiving.title}{archiving.item.case_number ? ` (${archiving.item.case_number})` : ''} moves to Archived Cases. Hearings and tasks stay saved and you can restore it any time.</Confirm>}
      <Snack onClose={() => setSnack(null)} snack={snack} />
    </section>
  )
}

export default Cases
