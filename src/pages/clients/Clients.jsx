import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Sym from '../../components/Sym'
import { canAccessRoute } from '../../data/workspaceAccess'
import { fetchClients, fetchClientSummary } from '../../services/clientService'
import { displayClientNumber } from '../../utils/clientNumber'
import { pakistanDateKey, pakistanToday } from '../../utils/pakistanTime'
import { displayPhone } from '../../utils/phoneNumber'
import ArchiveDialog from './ArchiveDialog'
import { CLIENT_SOURCES, initials, isArchived, isCompany, joinDots, plural, shortDate } from './clientData'
import { Breadcrumb, EmptyState, GuideLink, MoreMenu, PillSelect, Segmented, StatusChip, Tabs } from './ClientParts'
import useNarrow from './useNarrow'

const TYPES = [['', 'All'], ['Individual', 'Individuals'], ['Company', 'Companies']]
// Archived clients stay out of the list until they are asked for.
const DEFAULT_STATUS = 'Active'
const STATUSES = [['Active', 'Status: Active', 'active_clients'], ['Archived', 'Status: Archived', 'archived_clients'], ['all', 'Status: All', 'total_clients']]
const SOURCES = [['', 'Client source'], ...CLIENT_SOURCES.map((source) => [source, `Source: ${source}`])]
const PAGE_SIZES = [10, 25, 50, 100]
const COLUMNS = [['name', 'Client'], ['', 'Email'], ['', 'Phone'], ['active_cases', 'Cases'], ['last_activity', 'Last activity'], ['', 'Type'], ['status', 'Status']]

/** One page of clients. The server cannot filter by source, so with a source
 *  chosen every matching client is read and the page is cut out here. */
async function loadPage({ source, page, page_size: pageSize, ...filters }) {
  if (!source) return fetchClients({ ...filters, page, page_size: pageSize })
  const all = []
  for (let next = 1, last = 1; next <= last; next += 1) {
    const result = await fetchClients({ ...filters, page: next, page_size: 100 })
    all.push(...result.items)
    last = result.total_pages
  }
  const matching = all.filter((client) => client.source === source)
  return { items: matching.slice((page - 1) * pageSize, page * pageSize), count: matching.length, total_pages: Math.max(1, Math.ceil(matching.length / pageSize)) }
}

function lastActivity(client) {
  if (!client.last_activity) return '—'
  const day = pakistanDateKey(client.last_activity)
  if (day === pakistanToday()) return 'Today'
  if (day === pakistanDateKey(new Date(Date.now() - 86_400_000))) return 'Yesterday'
  return shortDate(client.last_activity)
}

function Clients() {
  const [view, setView] = useState('list')
  const [text, setText] = useState('')
  const [query, setQuery] = useState({ search: '', client_type: '', status: DEFAULT_STATUS, source: '', page: 1, page_size: 25, ordering: '-updated_at' })
  const [state, setState] = useState({ loading: true, error: false, items: [], count: 0, pages: 1 })
  const [counts, setCounts] = useState(null)
  const [tabCounts, setTabCounts] = useState(null)
  const [summary, setSummary] = useState({ loading: true, data: null })
  const [refresh, setRefresh] = useState(0)
  const [archiving, setArchiving] = useState(null)
  const narrow = useNarrow()
  const cards = narrow || view === 'grid'
  const canBill = canAccessRoute('billing')
  const firstSearch = useRef(true)

  // Filters start again from page 1.
  const filter = (change) => setQuery((current) => ({ ...current, page: 1, ...change }))

  useEffect(() => {
    if (firstSearch.current) {
      firstSearch.current = false
      return undefined
    }
    const timer = setTimeout(() => filter({ search: text.trim() }), 300)
    return () => clearTimeout(timer)
  }, [text])

  useEffect(() => {
    let active = true
    setState((current) => ({ ...current, loading: true, error: false }))
    loadPage(query)
      .then((result) => {
        if (!active) return
        const pages = result.total_pages || 1
        // The last client of a page was archived or restored: step back.
        if (!result.items.length && query.page > pages) setQuery((current) => ({ ...current, page: pages }))
        else setState({ loading: false, error: false, items: result.items, count: result.count || 0, pages })
      })
      .catch(() => { if (active) setState({ loading: false, error: true, items: [], count: 0, pages: 1 }) })
    return () => { active = false }
  }, [query, refresh])

  useEffect(() => {
    let active = true
    const total = (type) => fetchClients({ status: 'all', client_type: type, page: 1, page_size: 1 }).then((result) => result.count)
    Promise.all([total('Individual'), total('Company')])
      .then((values) => { if (active) setCounts(values) })
      .catch(() => { if (active) setCounts(null) })
    fetchClientSummary()
      .then((data) => { if (active) setSummary({ loading: false, data }) })
      .catch(() => { if (active) setSummary({ loading: false, data: null }) })
    return () => { active = false }
  }, [refresh])

  // The tabs count the clients of the chosen status, as the list below shows them.
  useEffect(() => {
    let active = true
    Promise.all(TYPES.map(([type]) => fetchClients({ status: query.status, client_type: type, page: 1, page_size: 1 })))
      .then((results) => { if (active) setTabCounts(results.map((result) => result.count)) })
      .catch(() => { if (active) setTabCounts(null) })
    return () => { active = false }
  }, [query.status, refresh])

  const stats = useMemo(() => {
    const data = summary.data
    return [
      ['Total Clients', 'groups', data?.total_clients, counts ? joinDots(plural(counts[0], 'individual'), plural(counts[1], 'company', 'companies')) : 'All registered clients'],
      ['Active Clients', 'how_to_reg', data?.active_clients, 'Not archived'],
      ['New This Month', 'person_add', data?.new_clients_this_month, 'Registered this month'],
      ['Archived Clients', 'archive', data?.archived_clients, 'Restore anytime'],
    ]
  }, [counts, summary.data])

  const filtered = Boolean(query.search || query.client_type || query.source || query.status !== DEFAULT_STATUS)
  const clearFilters = () => { setText(''); filter({ search: '', client_type: '', status: DEFAULT_STATUS, source: '' }) }
  const archivedCount = summary.data?.archived_clients || 0
  const statuses = STATUSES.map(([status, label, total]) => [status, summary.data?.[total] == null ? label : `${label} (${summary.data[total]})`])
  const sortBy = (field) => filter({ ordering: query.ordering === field ? `-${field}` : field })
  const menu = (client, index) => (
    <MoreMenu
      label={`Actions for ${client.name}`} up={index > 2 && index >= state.items.length - 3}
      items={[
        { label: 'Open', icon: 'open_in_new', to: `/clients/${client.id}` },
        { label: 'Edit', icon: 'edit', to: `/clients/new?clientId=${client.id}` },
        { label: 'Create invoice', icon: 'receipt_long', to: `/billing/new?clientId=${client.id}`, hidden: !canBill },
        { label: 'Ledger', icon: 'account_balance_wallet', to: `/billing/ledger?client=${client.id}`, hidden: !canBill },
        { label: isArchived(client) ? 'Restore' : 'Archive', icon: isArchived(client) ? 'unarchive' : 'archive', onClick: () => setArchiving(client) },
      ]}
    />
  )
  const from = state.count ? (query.page - 1) * query.page_size + 1 : 0

  return (
    <section aria-label="Clients" className="lw-dash cl-page">
      <header className="cl-head">
        <div><Breadcrumb parent="Dashboard" to="/dashboard">Clients</Breadcrumb><h1>Clients</h1><p>Every client, their cases, documents and payments in one place.</p></div>
        <div className="cl-actions"><GuideLink /><Link className="lw-btn is-primary" to="/clients/new"><Sym name="person_add" size={20} />Add New Client</Link></div>
      </header>

      <div className="lw-stats is-grid">
        {stats.map(([label, icon, value, detail]) => (summary.loading
          ? <div className="lw-card lw-stat lw-stat-skeleton" key={label}><i /><b /><b /></div>
          : <article className="lw-card lw-stat cl-stat" key={label}><div className="lw-stat-label"><i><Sym name={icon} size={20} /></i>{label}</div><div className="lw-stat-value"><strong>{value ?? '—'}</strong></div><small>{summary.data ? detail : 'Couldn’t load'}</small></article>))}
      </div>

      <section className="lw-card cl-list">
        <Tabs label="Client type" onChange={(type) => filter({ client_type: type })} tabs={TYPES.map(([type, label], index) => [type, label, tabCounts?.[index]])} value={query.client_type} />
        <div className="cl-toolbar">
          <label className="cl-search"><Sym name="search" size={20} /><input aria-label="Search clients" onChange={(event) => setText(event.target.value)} placeholder="Search name, email, phone or CNIC" type="search" value={text} /></label>
          <PillSelect label="Status" onChange={(status) => filter({ status })} options={statuses} value={query.status} />
          <PillSelect label="Client source" onChange={(source) => filter({ source })} options={SOURCES} value={query.source} />
          {!narrow && <Segmented label="View" name="client-view" onChange={setView} options={[['list', 'List', 'view_list'], ['grid', 'Grid', 'grid_view']]} value={view} />}
        </div>

        {state.error ? (
          <EmptyState action={<button className="lw-btn is-tonal" onClick={() => setRefresh(refresh + 1)} type="button"><Sym name="refresh" size={20} />Try again</button>} icon="cloud_off" title="We couldn’t load your clients">Check your internet connection and try again. Your data is safe.</EmptyState>
        ) : state.loading && !state.items.length ? (
          <div aria-label="Loading clients" className="lw-skeleton-rows" role="status">{Array.from({ length: 7 }, (_, index) => <div key={index}><i /><span><b /><b /></span><span><b /></span><span><b /></span></div>)}</div>
        ) : !state.items.length ? (query.status === DEFAULT_STATUS && archivedCount > 0
          ? <EmptyState action={<button className="lw-btn is-tonal" onClick={() => filter({ status: 'all' })} type="button">Include archived</button>} icon="person_search" title={filtered ? 'No active clients match' : 'No active clients'}>{plural(archivedCount, 'archived client')} {archivedCount === 1 ? 'is' : 'are'} not shown here.</EmptyState>
          : filtered ? <EmptyState action={<button className="lw-btn is-tonal" onClick={clearFilters} type="button">Clear filters</button>} icon="person_search" title="No clients match">Try another name, or clear the filters.</EmptyState>
          : <EmptyState action={<Link className="lw-btn is-primary" to="/clients/new"><Sym name="person_add" size={20} />Add New Client</Link>} icon="groups" title="No clients yet">Add your first client to keep their cases, documents and invoices together.</EmptyState>
        ) : cards ? (
          <ul aria-busy={state.loading} className="cl-cards">
            {state.items.map((client, index) => (
              <li key={client.id}>
                <div className="cl-card-top"><span className="cl-avatar">{initials(client.name)}</span><StatusChip status={isArchived(client) ? 'Archived' : client.status} /></div>
                <Link to={`/clients/${client.id}`}>{client.name}</Link>
                <small>{joinDots(client.client_type, displayClientNumber(client), client.city)}</small>
                <p><Sym name="mail" size={16} /><span>{client.email || '—'}</span></p>
                <p><Sym name="call" size={16} /><span>{displayPhone(client.phone) || '—'}</span></p>
                <footer><b>{plural(client.active_cases || 0, 'case')}</b><small>{lastActivity(client)}</small>{menu(client, index)}</footer>
              </li>
            ))}
          </ul>
        ) : (
          <table aria-busy={state.loading} className="cl-table cl-clients">
            <thead><tr>
              {COLUMNS.map(([field, label]) => {
                const direction = query.ordering === field ? 'ascending' : query.ordering === `-${field}` ? 'descending' : 'none'
                return <th aria-sort={field ? direction : undefined} key={label}>{field ? <button onClick={() => sortBy(field)} type="button">{label}{direction !== 'none' && <Sym name={direction === 'ascending' ? 'arrow_upward' : 'arrow_downward'} size={16} />}</button> : label}</th>
              })}
              <th><span className="cl-hidden">Actions</span></th>
            </tr></thead>
            <tbody>
              {state.items.map((client, index) => (
                <tr key={client.id}>
                  <td><div className="cl-who"><span className="cl-avatar">{initials(client.name)}</span><span><Link to={`/clients/${client.id}`}>{client.name}</Link><small>{joinDots(displayClientNumber(client), client.city)}</small></span></div></td>
                  <td title={client.email || undefined}>{client.email || '—'}</td>
                  <td>{displayPhone(client.phone) || '—'}</td>
                  <td>{client.active_cases || 0}</td>
                  <td className="is-muted">{lastActivity(client)}</td>
                  <td><span className="cl-type"><Sym name={isCompany(client) ? 'domain' : 'person'} size={18} />{client.client_type}</span></td>
                  <td><StatusChip status={isArchived(client) ? 'Archived' : client.status} /></td>
                  <td>{menu(client, index)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {state.count > 0 && <footer className="cl-pager">
          <label>Rows per page<PillSelect label="Rows per page" onChange={(size) => filter({ page_size: Number(size) })} options={PAGE_SIZES.map((size) => [size, String(size)])} value={query.page_size} /></label>
          <span role="status">{from}–{Math.min(query.page * query.page_size, state.count)} of {state.count}</span>
          <button aria-label="Previous page" className="lw-icon-btn" disabled={query.page <= 1 || state.loading} onClick={() => setQuery({ ...query, page: query.page - 1 })} type="button"><Sym name="chevron_left" /></button>
          <button aria-label="Next page" className="lw-icon-btn" disabled={query.page >= state.pages || state.loading} onClick={() => setQuery({ ...query, page: query.page + 1 })} type="button"><Sym name="chevron_right" /></button>
        </footer>}
      </section>

      {archiving && <ArchiveDialog client={archiving} onClose={() => setArchiving(null)} onDone={() => { setArchiving(null); setRefresh(refresh + 1) }} />}
    </section>
  )
}

export default Clients
