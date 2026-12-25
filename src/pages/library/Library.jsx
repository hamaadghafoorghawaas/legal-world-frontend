import { BookOpen, Download, FileText, FileSearch, Filter, Gavel, Loader2, Scale, Search, SlidersHorizontal, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import PageHeader from '../../components/PageHeader'
import { EmptyState } from '../../components/UI'
import { downloadLibraryRecord, fetchLibraryOverview, searchLibrary } from '../../services/libraryService'
import './library.css'

/**
 * The Library: browse and search the legal corpus.
 *
 * One page in two states, driven by the URL. With no query it is a shelf —
 * what is in here, by type, newest first. With a query it is a result list.
 * Keeping both in one place means the search box never moves and the back
 * button does what a reader expects.
 *
 * The URL is the state. A lawyer who finds something can send the link to a
 * colleague and they land on the same results.
 */

const EXAMPLES = ['section 497 CrPC', 'PLD 2019 SC 456', 'ejectment of tenant', 'khula']

const TYPE_ICON = {
  judgment: Gavel,
  tribunal_decision: Gavel,
  drafting_template: FileText,
}

function iconFor(recordType) {
  return TYPE_ICON[recordType] || Scale
}

const ESCAPE_REGEX = /[.*+?^${}()|[\]\\]/g

/**
 * The matched passage with the searched words marked.
 *
 * Two things here were wrong and made a working search look broken.
 *
 * The words came from splitting the raw query, so "for", "the", "to" and
 * "be" were marked -- none of which the server searches on; it drops them
 * as stopwords. And the match was a substring, so "be" lit up inside
 * "numbers", "being" and "numbered". A result page speckled with highlighted
 * fragments reads as if the search matched nonsense.
 *
 * Now the server says which terms it used, and only whole words are marked.
 *
 * Split rather than injected as HTML: the snippet comes from stored document
 * text, and text from a document is never trusted enough to render as markup.
 */
function Snippet({ text, terms }) {
  if (!text) return null
  const words = (terms || []).filter((term) => term && term.length > 1)
  if (!words.length) return <p className="lib-snippet" dir="auto">{text}</p>

  const alternatives = words.map((word) => {
    const escaped = word.replace(ESCAPE_REGEX, '\\$&')
    // \b only means anything next to a word character. A term like "23(3)"
    // ends in a bracket, which is already a boundary.
    const left = /^\w/.test(word) ? '\\b' : ''
    const right = /\w$/.test(word) ? '\\b' : ''
    return `${left}${escaped}${right}`
  })
  const splitter = new RegExp(`(${alternatives.join('|')})`, 'gi')
  const lowered = new Set(words.map((word) => word.toLowerCase()))

  return (
    <p className="lib-snippet" dir="auto">
      {text.split(splitter).map((piece, index) => (
        lowered.has(piece.toLowerCase())
          ? <mark key={index}>{piece}</mark>
          : <span key={index}>{piece}</span>
      ))}
    </p>
  )
}

export default function Library() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()

  const query = params.get('q') || ''
  // A string, not an array. The effect below depends on this, and an array
  // rebuilt on every render would give it a new identity each time -- which
  // re-ran the search, which set state, which rendered again. The network
  // tab showed six requests for one search, several still pending.
  const typesKey = params.getAll('record_type').join(',')
  const selectedTypes = useMemo(
    () => (typesKey ? typesKey.split(',') : []),
    [typesKey],
  )
  const page = Number(params.get('page') || 1)
  const sort = params.get('sort') || 'newest'

  const [draft, setDraft] = useState(query)
  const [overview, setOverview] = useState(null)
  // The payload carries the search it answered. Deriving "busy" from that
  // comparison, rather than holding a flag, means the spinner can never be
  // left on by a request that resolved out of order.
  const [answered, setAnswered] = useState(null)
  const [error, setError] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [downloading, setDownloading] = useState('')
  const searchBox = useRef(null)

  const isSearching = Boolean(query) || selectedTypes.length > 0

  // Adjusting state while rendering, not in an effect: this is the case
  // React documents it for, and it avoids a second render pass.
  const [lastQuery, setLastQuery] = useState(query)
  if (query !== lastQuery) {
    setLastQuery(query)
    setDraft(query)
  }

  useEffect(() => {
    let cancelled = false
    fetchLibraryOverview()
      .then((data) => { if (!cancelled) setOverview(data) })
      .catch((loadError) => { if (!cancelled) setError(loadError.message) })
    return () => { cancelled = true }
  }, [])

  const searchKey = `${query}|${typesKey}|${page}|${sort}`

  useEffect(() => {
    let cancelled = false
    // Everything the request needs is inside searchKey, so that one string
    // is the whole dependency. Nothing here can change identity without the
    // search itself having changed.
    const [q, types, pageNumber, ordering] = searchKey.split('|')
    searchLibrary({
      q,
      recordTypes: types ? types.split(',') : [],
      page: Number(pageNumber) || 1,
      sort: ordering,
    })
      .then((data) => { if (!cancelled) setAnswered({ key: searchKey, data, error: '' }) })
      .catch((searchError) => {
        if (!cancelled) setAnswered({ key: searchKey, data: null, error: searchError.message })
      })
    return () => { cancelled = true }
  }, [searchKey])

  const apply = useCallback((changes) => {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([key, value]) => {
      next.delete(key)
      if (Array.isArray(value)) value.forEach((item) => next.append(key, item))
      else if (value) next.set(key, value)
    })
    // Any change to the question starts the answer again at page one.
    if (!('page' in changes)) next.delete('page')
    setParams(next)
  }, [params, setParams])

  const toggleType = (recordType) => {
    const next = selectedTypes.includes(recordType)
      ? selectedTypes.filter((item) => item !== recordType)
      : [...selectedTypes, recordType]
    apply({ record_type: next })
  }

  const download = async (record) => {
    setDownloading(record.id)
    setError('')
    try {
      await downloadLibraryRecord(record.id, `${record.title}.pdf`)
    } catch (downloadError) {
      setError(downloadError.message)
    } finally {
      setDownloading('')
    }
  }

  const busy = answered?.key !== searchKey
  const payload = answered?.key === searchKey ? answered.data : null
  const searchError = answered?.key === searchKey ? answered.error : ''
  const terms = payload?.terms || []
  const results = payload?.results || []
  const types = overview?.types || []

  return (
    <div className="lib-page">
      <PageHeader
        title="Library"
        description="Pakistani statutes, judgments and official instruments, as published in Legal World"
      />

      <form
        className="lib-search"
        onSubmit={(event) => { event.preventDefault(); apply({ q: draft.trim() }) }}
      >
        <Search size={18} />
        <input
          aria-label="Search the Library"
          dir="auto"
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Search a law, a section, a citation, or describe the point"
          ref={searchBox}
          value={draft}
        />
        {draft && (
          <button aria-label="Clear search" className="lib-search-clear" onClick={() => { setDraft(''); apply({ q: '' }) }} type="button">
            <X size={15} />
          </button>
        )}
        <button className="lib-search-go" type="submit">Search</button>
      </form>

      {!isSearching && (
        <div className="lib-examples">
          <span>Try</span>
          {EXAMPLES.map((example) => (
            <button key={example} onClick={() => { setDraft(example); apply({ q: example }) }} type="button">
              {example}
            </button>
          ))}
        </div>
      )}

      {(error || searchError) && (
        <div className="lib-error" role="alert">{error || searchError}</div>
      )}

      {/* The shelf. Shown before a query so nobody has to guess what is in
          here. Counts come from the same gate as the records themselves, so
          a tile never promises something the record page would refuse. */}
      {!isSearching && (
        <>
          <section className="lib-browse" aria-label="Browse by type">
            <h2>Browse</h2>
            {!overview && <p className="lib-muted">Loading…</p>}
            {overview && !types.length && (
              <EmptyState
                icon={BookOpen}
                title="The Library is being built"
                description="Published and verified legal records will appear here as they are added."
              />
            )}
            <div className="lib-tiles">
              {types.map((entry) => {
                const Icon = iconFor(entry.record_type)
                return (
                  <button
                    className="lib-tile"
                    key={entry.record_type}
                    onClick={() => apply({ record_type: [entry.record_type] })}
                    type="button"
                  >
                    <Icon size={20} />
                    <strong>{entry.count.toLocaleString()}</strong>
                    <span>{entry.label}</span>
                  </button>
                )
              })}
            </div>
          </section>

          {overview?.recent?.length > 0 && (
            <section className="lib-recent" aria-label="Recently added">
              <h2>Recently added</h2>
              <ul>
                {overview.recent.map((record) => (
                  <li key={record.id}>
                    <button onClick={() => navigate(`/library/${record.id}`)} type="button">
                      <bdi>{record.title}</bdi>
                      <small>{record.record_type_label}{record.citation ? ` · ${record.citation}` : ''}</small>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      {isSearching && (
        <section className="lib-results-layout" aria-label="Search results">
          <button
            className="lib-filter-toggle"
            onClick={() => setFiltersOpen(true)}
            type="button"
          >
            <SlidersHorizontal size={15} />
            Filters{selectedTypes.length ? ` (${selectedTypes.length})` : ''}
          </button>

          {filtersOpen && (
            <div className="lib-filter-backdrop" role="presentation" onMouseDown={() => setFiltersOpen(false)} />
          )}

          <aside className={`lib-filters ${filtersOpen ? 'is-open' : ''}`} aria-label="Filters">
            <div className="lib-filters-head">
              <strong><Filter size={14} /> Filters</strong>
              <button aria-label="Close filters" onClick={() => setFiltersOpen(false)} type="button"><X size={16} /></button>
            </div>
            <fieldset>
              <legend>Type</legend>
              {types.map((entry) => (
                <label key={entry.record_type}>
                  <input
                    checked={selectedTypes.includes(entry.record_type)}
                    onChange={() => toggleType(entry.record_type)}
                    type="checkbox"
                  />
                  <span>{entry.label}</span>
                  <small>{entry.count}</small>
                </label>
              ))}
            </fieldset>
          </aside>

          <div className="lib-results">
            <div className="lib-results-head">
              <p>
                {busy ? 'Searching…' : `${(payload?.total || 0).toLocaleString()} result${payload?.total === 1 ? '' : 's'}`}
                {query && !busy && <> for <b dir="auto">{query}</b></>}
              </p>
              {/* Only when browsing. With a query the order is relevance,
                  and offering to sort it by date would throw that away
                  without saying so. */}
              {!query && (
                <label className="lib-sort">
                  Sort
                  <select onChange={(event) => apply({ sort: event.target.value })} value={sort}>
                    <option value="newest">Newest first</option>
                    <option value="oldest">Oldest first</option>
                    <option value="title">Title A–Z</option>
                  </select>
                </label>
              )}
              {selectedTypes.length > 0 && (
                <div className="lib-chips">
                  {selectedTypes.map((type) => (
                    <button key={type} onClick={() => toggleType(type)} type="button">
                      {types.find((entry) => entry.record_type === type)?.label || type}
                      <X size={12} />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Semantic matching is a separate service. If it is down the
                text search still answers, but saying so beats quietly
                returning less than the reader expects. */}
            {payload?.diagnostics?.vector_error && (
              <p className="lib-notice">
                Meaning-based matching is unavailable right now, so these results come from
                text matching only.
              </p>
            )}

            {busy && <p className="lib-muted"><Loader2 className="lib-spin" size={15} /> Searching…</p>}

            {/* A citation, a section number or a case reference is a
                lookup: it is in the Library or it is not. Saying so is
                more use than thirteen records that merely resemble it. */}
            {!busy && !results.length && payload?.diagnostics?.matched === 'not_found' && (
              <EmptyState
                icon={FileSearch}
                title={`${payload.diagnostics.identifier?.[0] || query} is not in the Library`}
                description={
                  payload?.suggestions?.length
                    ? 'Nothing published carries that reference. These are the closest records:'
                    : 'Nothing published carries that reference. Check the reference, or browse by type above.'
                }
              />
            )}

            {!busy && !results.length && payload?.diagnostics?.matched !== 'not_found' && (
              <EmptyState
                icon={Search}
                title="Nothing matched that"
                description={
                  payload?.suggestions?.length
                    ? 'These records came closest:'
                    : 'Try fewer words, a section number, or a citation such as PLD 2019 SC 456.'
                }
              />
            )}

            {!busy && !results.length && payload?.suggestions?.length > 0 && (
              <ul className="lib-suggestions">
                {payload.suggestions.map((item) => (
                  <li key={item.id}>
                    <button onClick={() => navigate(`/library/${item.id}`)} type="button">
                      <bdi>{item.title}</bdi>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {results.map((record) => {
              const Icon = iconFor(record.record_type)
              return (
                /* The whole row opens the record. An "Open" button beside a
                   title that already looks like a link asks the reader to
                   aim at the smaller of two targets for the same result. */
                <article
                  className={`lib-result ${query ? '' : 'is-compact'}`}
                  key={record.id}
                  onClick={() => navigate(`/library/${record.id}`)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      navigate(`/library/${record.id}`)
                    }
                  }}
                  role="link"
                  tabIndex={0}
                >
                  <div className="lib-result-head">
                    {/* Redundant when the reader has filtered to one type:
                        thirteen rows all labelled JUDGMENT say nothing. */}
                    {selectedTypes.length !== 1 && (
                      <span className="lib-type"><Icon size={13} />{record.record_type_label}</span>
                    )}
                    {record.provision_label && <span className="lib-provision">{record.provision_label}</span>}
                    {/* How much of the question this record answers. A weak
                        match should look weak instead of sitting there with
                        the same weight as the one above it. */}
                    {record.term_count > 1 && record.matched_terms && (
                      <span
                        className={'lib-match' + (
                          record.matched_terms.length >= record.term_count ? ' is-full' : ''
                        )}
                        title={`Matched: ${record.matched_terms.join(', ')}`}
                      >
                        {record.matched_terms.length} of {record.term_count} terms
                      </span>
                    )}
                  </div>
                  <h3><bdi>{record.title}</bdi></h3>
                  {/* Court and year first: a list of judgments is placed by
                      those before it is read by name. */}
                  <p className="lib-meta">
                    {[
                      record.court,
                      record.decision_date?.slice(0, 4) || record.published_at?.slice(0, 4),
                      record.citation,
                      record.court ? '' : record.jurisdiction,
                    ].filter(Boolean).join(' · ')}
                  </p>
                  <Snippet text={record.snippet} terms={terms} />
                  {record.has_file && (
                    <div className="lib-result-actions">
                      <button
                        disabled={downloading === record.id}
                        onClick={(event) => { event.stopPropagation(); download(record) }}
                        type="button"
                      >
                        <Download size={14} />
                        {downloading === record.id ? 'Preparing…' : 'Download'}
                      </button>
                    </div>
                  )}
                </article>
              )
            })}

            {payload && payload.pages > 1 && (
              <nav className="lib-pager" aria-label="Pages">
                <button disabled={page <= 1} onClick={() => apply({ page: String(page - 1) })} type="button">
                  Previous
                </button>
                <span>Page {payload.page} of {payload.pages}</span>
                <button disabled={page >= payload.pages} onClick={() => apply({ page: String(page + 1) })} type="button">
                  Next
                </button>
              </nav>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
