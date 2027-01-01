import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarClock, FileText, Folder, Loader2, UserRound } from 'lucide-react'
import Sym from './Sym'
import { globalSearch, SEARCH_GROUPS, SEARCH_MIN_LENGTH } from '../services/searchService'

const DEBOUNCE_MS = 250

const typeIcons = {
  case: CalendarClock,
  client: UserRound,
  document: FileText,
  folder: Folder,
}

const typeLabels = {
  case: 'Case',
  client: 'Client',
  document: 'Document',
  folder: 'Folder',
}

function GlobalSearch() {
  const navigate = useNavigate()
  const inputRef = useRef(null)
  const containerRef = useRef(null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  // The last answer, tagged with the term it answers, so a stale answer is never shown.
  const [response, setResponse] = useState({ term: '', results: {}, error: '' })
  const [activeIndex, setActiveIndex] = useState(-1)

  const term = query.trim()
  const canSearch = term.length >= SEARCH_MIN_LENGTH
  const isCurrent = canSearch && response.term === term
  const status = !canSearch ? 'idle' : !isCurrent ? 'loading' : response.error ? 'error' : 'done'
  const error = isCurrent ? response.error : ''

  // Groups in display order, each result carrying its position in the flat
  // list so arrow keys walk across groups.
  const { groups, flatResults } = useMemo(() => {
    const results = isCurrent ? response.results : {}
    const flat = []
    const grouped = SEARCH_GROUPS.map(([key, label]) => ({
      key,
      label,
      items: (results[key] || []).map((result) => {
        flat.push(result)
        return { result, index: flat.length - 1 }
      }),
    })).filter((group) => group.items.length)
    return { groups: grouped, flatResults: flat }
  }, [isCurrent, response.results])

  useEffect(() => {
    if (!canSearch) return undefined

    const controller = new AbortController()
    const timeoutId = window.setTimeout(async () => {
      try {
        const data = await globalSearch(term, { signal: controller.signal })
        setResponse({ term, results: data.results || {}, error: '' })
      } catch (requestError) {
        if (requestError.name === 'AbortError') return
        setResponse({ term, results: {}, error: requestError.message })
      }
    }, DEBOUNCE_MS)

    return () => {
      window.clearTimeout(timeoutId)
      controller.abort()
    }
  }, [term, canSearch])

  // Ctrl+K / Cmd+K focuses the search from anywhere in the app.
  useEffect(() => {
    const handleShortcut = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        inputRef.current?.focus()
        inputRef.current?.select()
      }
    }
    document.addEventListener('keydown', handleShortcut)
    return () => document.removeEventListener('keydown', handleShortcut)
  }, [])

  // Small screens have no room for the search box in the top bar: an icon
  // opens it as a full-width bar instead (see .global-search.is-mobile-open).
  const [mobileOpen, setMobileOpen] = useState(false)
  const openMobileSearch = () => {
    setMobileOpen(true)
    setOpen(true)
    window.requestAnimationFrame(() => inputRef.current?.focus())
  }
  const closeMobileSearch = () => {
    setMobileOpen(false)
    setOpen(false)
  }

  useEffect(() => {
    const handlePointerDown = (event) => {
      if (!containerRef.current?.contains(event.target)) {
        setOpen(false)
        setMobileOpen(false)
      }
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [])

  const openResult = (result) => {
    setOpen(false)
    setMobileOpen(false)
    setQuery('')
    setActiveIndex(-1)
    inputRef.current?.blur()
    navigate(result.url)
  }

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      setOpen(false)
      setMobileOpen(false)
      inputRef.current?.blur()
      return
    }
    if (!flatResults.length) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setOpen(true)
      setActiveIndex((current) => (current + 1) % flatResults.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((current) => (current <= 0 ? flatResults.length - 1 : current - 1))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      openResult(flatResults[activeIndex >= 0 ? activeIndex : 0])
    }
  }

  const showPanel = open && term.length > 0
  const activeId = activeIndex >= 0 ? `global-search-${flatResults[activeIndex]?.type}-${flatResults[activeIndex]?.id}` : undefined

  return (
    <>
    <button aria-expanded={mobileOpen} aria-label="Search" className="lw-icon-btn lw-search-toggle" onClick={openMobileSearch} type="button">
      <Sym name="search" />
    </button>
    <div className={`lw-search ${mobileOpen ? 'is-mobile-open' : ''}`} ref={containerRef} role="search">
      <Sym name="search" />
      <input
        aria-activedescendant={activeId}
        aria-autocomplete="list"
        aria-controls="global-search-results"
        aria-expanded={showPanel}
        aria-label="Search cases, clients, documents"
        autoComplete="off"
        data-1p-ignore
        data-lpignore="true"
        onChange={(event) => { setQuery(event.target.value); setActiveIndex(-1); setOpen(true) }}
        onFocus={() => setOpen(true)}
        onKeyDown={handleKeyDown}
        placeholder="Search cases, clients, documents..."
        ref={inputRef}
        role="combobox"
        type="search"
        value={query}
      />
      {!query && <kbd>Ctrl K</kbd>}
      {status === 'loading' && <Loader2 className="lw-spin" size={16} />}
      {mobileOpen && <button aria-label="Close search" className="lw-icon-btn lw-search-close" onClick={closeMobileSearch} type="button"><Sym name="close" /></button>}
      {showPanel && (
        <div className="lw-pop lw-pop-search" id="global-search-results" role="listbox">
          <div className="lw-pop-head"><b>Search results</b></div>
          {!canSearch && <p className="lw-pop-empty">Type at least {SEARCH_MIN_LENGTH} characters to search.</p>}
          {canSearch && status === 'loading' && !flatResults.length && <p className="lw-pop-empty">Searching...</p>}
          {canSearch && status === 'error' && <p className="lw-pop-empty">{error}</p>}
          {canSearch && status === 'done' && !flatResults.length && <p className="lw-pop-empty">No matches for “{term}”.</p>}
          {groups.map(({ key, label, items }) => {
            return (
              <div key={key} role="group" aria-label={label}>
                {items.map(({ result, index }) => {
                  const Icon = typeIcons[result.type] || FileText
                  return (
                    <button
                      aria-selected={index === activeIndex}
                      className={`lw-result ${index === activeIndex ? 'is-active' : ''}`}
                      id={`global-search-${result.type}-${result.id}`}
                      key={`${result.type}-${result.id}`}
                      onClick={() => openResult(result)}
                      onMouseEnter={() => setActiveIndex(index)}
                      role="option"
                      type="button"
                    >
                      <Icon size={16} />
                      <div>
                        <span>{typeLabels[result.type] || result.type}</span>
                        <p>{result.title}</p>
                        {result.detail && <small>{result.detail}</small>}
                      </div>
                    </button>
                  )
                })}
              </div>
            )
          })}
        </div>
      )}
    </div>
    </>
  )
}

export default GlobalSearch
