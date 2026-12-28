import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Sym from '../../components/Sym'
import { fetchLibraryFacets, fetchSavedRecords, searchLibrary } from '../../services/libraryService'
import { Snack } from '../case-management/CaseParts'
import { plural } from '../clients/clientData'
import { EmptyState, PillSelect, Tabs } from '../clients/ClientParts'
import LibraryFilters from './LibraryFilters'
import LibraryPanel from './LibraryPanel'
import LibraryTable from './LibraryRow'
import SaveToDialog from './SaveToDialog'
import { FILTERS, GROUP_ICONS, SEARCH_HINTS, SORTS, tabForType, TABS } from './libraryData'
import useLibraryActions from './useLibraryActions'
import './library.css'

/**
 * The Library: browse and search statutes, judgments and drafts.
 *
 * The URL is the state: tab, filters, search, page and the open record. A
 * lawyer who finds something can send the link to a colleague, and the back
 * button and a refresh both land where the reader was.
 */

const EXAMPLES = ['section 497 CrPC', 'PLD 2019 SC 456', 'ejectment of tenant', 'khula']

const filterValues = (tab, params) => Object.fromEntries(FILTERS[tab].map(({ key }) => [key, params.get(key) || '']))

/** The part of the URL that decides which records are listed, as the request to send. */
function requestFrom(params) {
  const saved = params.get('view') === 'saved'
  const asked = params.get('tab') || tabForType(params.get('record_type'))
  const tab = FILTERS[asked] ? asked : 'all'
  const query = params.get('q') || ''
  const sort = SORTS.some(([key]) => key === params.get('sort')) ? params.get('sort') : ''
  const filters = tab === 'all' ? {} : { group: tab }
  FILTERS[tab].forEach(({ key, param }) => { if (params.get(key)) filters[param] = params.get(key) })
  if (tab !== 'all' && !query && params.get('letter')) filters.letter = params.get('letter')
  return { saved, tab, query, sort, filters, page: Math.max(1, Number(params.get('page')) || 1) }
}

/** The answer to "key", keeping the last one on screen until the next arrives. */
function useAnswer(key, load) {
  const [answer, setAnswer] = useState({ key: '', data: null, error: '' })
  const latest = useRef(load)
  useEffect(() => { latest.current = load })
  useEffect(() => {
    let active = true
    latest.current()
      .then((data) => { if (active) setAnswer({ key, data, error: '' }) })
      .catch((error) => { if (active) setAnswer({ key, data: null, error: error.message }) })
    return () => { active = false }
  }, [key])
  return { ...answer, busy: answer.key !== key }
}

export default function Library() {
  const [params, setParams] = useSearchParams()
  const { saved, tab, query, sort, filters, page } = requestFrom(params)
  const [draft, setDraft] = useState(query)
  const [attempt, setAttempt] = useState(0)
  const [savedChanges, setSavedChanges] = useState(0)
  const listRef = useRef(null)
  const actions = useLibraryActions({ onSavedChange: () => setSavedChanges((count) => count + 1) })

  // Adjusted while rendering, not in an effect, so the box never shows the old words.
  const [lastQuery, setLastQuery] = useState(query)
  if (query !== lastQuery) {
    setLastQuery(query)
    setDraft(query)
  }

  const listKey = JSON.stringify([saved, tab, query, sort, filters, page, attempt, saved && savedChanges])
  const list = useAnswer(listKey, () => (saved ? fetchSavedRecords(page) : searchLibrary({
    // No choice means the best match for a search, and A–Z for a list.
    q: query, sort: sort || (query ? '' : 'title'), filters, page, grouped: tab === 'all',
  })))
  const facetAnswer = useAnswer(JSON.stringify([filters, attempt, savedChanges]), () => fetchLibraryFacets(filters))
  const facets = facetAnswer.data

  const change = useCallback((changes) => {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([key, value]) => { if (value) next.set(key, value); else next.delete(key) })
    // Any change to the question starts again at page one.
    if (!('page' in changes) && !('record' in changes)) next.delete('page')
    setParams(next)
  }, [params, setParams])

  // A tab has its own filters, so the last tab's are left behind; the search stays.
  const openTab = (key) => {
    const next = new URLSearchParams()
    if (key !== 'all') next.set('tab', key)
    if (query) next.set('q', query)
    if (sort) next.set('sort', sort)
    setParams(next)
  }
  const openPage = (value) => {
    change({ page: String(value) })
    listRef.current?.scrollIntoView({ block: 'start' })
  }
  const search = (words) => change({ q: words.trim(), letter: '', view: '' })
  const openRecord = (record) => change({ record: record.id })

  const data = list.data
  const terms = data?.terms || []
  const groups = data?.groups || []
  const results = data?.results || []
  const total = data?.total || 0
  const counts = Object.fromEntries((facets?.groups || []).map((group) => [group.key, group.count]))
  const everything = facets && Object.values(counts).reduce((sum, count) => sum + count, 0)
  const values = filterValues(tab, params)
  const letter = params.get('letter') || ''
  const filtered = Object.values(values).some(Boolean) || Boolean(letter)
  const recordId = params.get('record')
  const openRow = recordId && [...results, ...groups.flatMap((group) => group.results)].find((record) => record.id === recordId)
  const missing = data?.diagnostics?.matched === 'not_found'
  const table = { actions, onOpen: openRecord, terms }

  const nothing = () => {
    if (saved) return <EmptyState action={<button className="lw-btn is-tonal" onClick={() => openTab('all')} type="button">Browse the Library</button>} icon="bookmark" title="No saved items yet">Choose Bookmark on any record to keep it here.</EmptyState>
    if (query) {
      return (
        <EmptyState
          action={filtered && <button className="lw-btn is-tonal" onClick={() => openTab(tab)} type="button">Clear filters</button>}
          icon="search_off" title={missing ? `${data.diagnostics.identifier?.[0] || query} is not in the Library` : 'Nothing matched that'}
        >{data.suggestions?.length ? 'These are the closest records:' : missing ? 'Nothing published here carries that reference. Check it, or browse the tabs above.' : 'Try fewer words, a section number, or a citation such as PLD 2019 SC 456.'}</EmptyState>
      )
    }
    if (filtered) return <EmptyState action={<button className="lw-btn is-tonal" onClick={() => openTab(tab)} type="button">Clear filters</button>} icon="search_off" title="No records for these filters">Nothing published matches this choice yet.</EmptyState>
    return <EmptyState icon="menu_book" title="Nothing here yet">Published and verified records appear here as they are added.</EmptyState>
  }

  return (
    <section aria-label="Legal Library" className="lw-dash cl-page lib-shelf">
      <header className="cl-head">
        <div><h1>Legal Library</h1><p>Search Pakistani legislation, court decisions and reusable legal drafts.</p></div>
        <div className="cl-actions">
          <button aria-pressed={saved} className={`lw-btn ${saved ? 'is-tonal' : 'is-outline'}`} onClick={() => (saved ? openTab('all') : setParams({ view: 'saved' }))} type="button"><Sym fill={saved} name="bookmark" size={20} />Saved items{facets?.saved > 0 && ` · ${facets.saved}`}</button>
        </div>
      </header>

      <div className="lib-cards">
        {TABS.slice(1).map(([key, label]) => (
          <button aria-pressed={!saved && tab === key} className="lw-card lib-card" key={key} onClick={() => openTab(key)} type="button">
            <i><Sym name={GROUP_ICONS[key]} /></i><span><strong>{counts[key]?.toLocaleString() ?? '—'}</strong>{label}</span>
          </button>
        ))}
      </div>

      {!saved && !query && <div className="lib-examples"><span>Try</span>{EXAMPLES.map((example) => <button className="lw-btn is-outline" key={example} onClick={() => search(example)} type="button">{example}</button>)}</div>}

      <section className="lw-card cl-list lib-list" ref={listRef}>
        {saved ? <header className="lw-card-head"><div><h2>Saved items</h2><p>Only you can see what you save.</p></div><button className="lw-btn is-text" onClick={() => openTab('all')} type="button"><Sym name="arrow_back" size={20} />Back to Library</button></header> : <>
          <Tabs label="Library sections" onChange={openTab} tabs={TABS.map(([key, label]) => [key, label, key === 'all' ? everything : counts[key]])} value={tab} />
          <form className="lib-searchbar" onSubmit={(event) => { event.preventDefault(); search(draft) }} role="search">
            <label className="cl-search"><Sym name="search" size={20} /><input aria-label="Search the Library" dir="auto" onChange={(event) => setDraft(event.target.value)} placeholder={SEARCH_HINTS[tab]} value={draft} />
              {draft && <button aria-label="Clear search" className="lw-icon-btn" onClick={() => { setDraft(''); if (query) search('') }} type="button"><Sym name="close" size={20} /></button>}
            </label>
            <button className="lw-btn is-primary" type="submit">Search</button>
          </form>
          <LibraryFilters facets={facets} letter={letter} onChange={change} searching={Boolean(query)} tab={tab} values={values} />
        </>}

        <div className="lib-count">
          <span role="status">{list.busy ? 'Loading…' : list.error ? '' : plural(total.toLocaleString(), 'record')}{!list.busy && !list.error && query && !saved && <> for “<bdi>{query}</bdi>”</>}</span>
          {!saved && <PillSelect icon="sort" label="Sort by" onChange={(value) => change({ sort: value })} options={query ? [['', 'Best match'], ...SORTS] : SORTS} value={sort || (query ? '' : 'title')} />}
        </div>

        {data?.diagnostics?.vector_error && <p className="lib-note">Meaning-based matching is unavailable right now, so these results come from text matching only.</p>}

        {list.error && !list.busy ? <EmptyState action={<button className="lw-btn is-tonal" onClick={() => setAttempt(attempt + 1)} type="button"><Sym name="refresh" size={20} />Try again</button>} icon="cloud_off" title="The Library could not be loaded">{list.error}</EmptyState>
          : !data ? <div aria-label="Loading records" className="lw-skeleton-rows" role="status">{[1, 2, 3, 4, 5].map((row) => <div key={row}><i /><span><b /><b /></span></div>)}</div>
            : <div aria-busy={list.busy}>
              {groups.map((group) => (
                <section className="lib-group" key={group.key}>
                  <header><h2>{group.label} <small>{group.total.toLocaleString()}</small></h2>{group.total > group.results.length && <button className="lw-link" onClick={() => openTab(group.key)} type="button">View all<Sym name="arrow_forward" size={18} /></button>}</header>
                  <LibraryTable {...table} bare label={group.label} records={group.results} />
                </section>
              ))}
              {results.length > 0 && <LibraryTable {...table} label={saved ? 'Saved items' : 'Records'} records={results} />}
              {!total && nothing()}
              {!total && data.suggestions?.length > 0 && <ul className="lib-suggestions">{data.suggestions.map((item) => <li key={item.id}><button className="lw-link" onClick={() => openRecord(item)} type="button"><bdi>{item.title}</bdi></button></li>)}</ul>}
              {data.pages > 1 && !groups.length && <footer className="cl-pager">
                <span>Page {data.page} of {data.pages}</span>
                <button aria-label="Previous page" className="lw-icon-btn" disabled={list.busy || data.page <= 1} onClick={() => openPage(data.page - 1)} type="button"><Sym name="chevron_left" /></button>
                <button aria-label="Next page" className="lw-icon-btn" disabled={list.busy || data.page >= data.pages} onClick={() => openPage(data.page + 1)} type="button"><Sym name="chevron_right" /></button>
              </footer>}
            </div>}
      </section>

      {recordId && <LibraryPanel actions={actions} key={recordId} onClose={() => change({ record: '' })} recordId={recordId} row={openRow} />}
      {actions.saving && <SaveToDialog {...actions.saving} onClose={() => actions.setSaving(null)} onDone={(message) => { actions.setSaving(null); actions.setSnack(message) }} />}
      <Snack onClose={() => actions.setSnack(null)} snack={actions.snack} />
    </section>
  )
}
