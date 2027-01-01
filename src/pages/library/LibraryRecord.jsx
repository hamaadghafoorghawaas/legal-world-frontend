import { Download, Eye, FileText, Gavel, Link as LinkIcon, Scale, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import PageHeader from '../../components/PageHeader'
import { EmptyState } from '../../components/UI'
import {
  downloadLibraryRecord,
  fetchLibraryRecord,
  fetchLibraryRecordFile,
} from '../../services/libraryService'
import { niceFileName } from './libraryData'
import './library.css'

/**
 * One record, read end to end.
 *
 * A statute is not read from the top: a lawyer arrives looking for section
 * 51. So the contents rail is the primary navigation, and the URL carries a
 * fragment (`#section-51`) that a search result can link straight to.
 *
 * Nothing here can edit, upload or delete. The record is served through the
 * same gate Lex AI uses, so anything readable here is something Lex AI would
 * be willing to cite.
 */

const TYPE_ICON = { judgment: Gavel, tribunal_decision: Gavel, drafting_template: FileText }

export default function LibraryRecord() {
  const { documentId } = useParams()
  const navigate = useNavigate()
  // Back to the same tab, filters and page the record was opened from.
  const library = `/library${useLocation().state?.from || ''}`
  // Same shape as the search page: the loaded record remembers which id it
  // is for, so "loading" is a comparison rather than a flag that an
  // out-of-order response could leave stuck on.
  const [loaded, setLoaded] = useState(null)
  const [error, setError] = useState('')
  const [viewer, setViewer] = useState(null)
  const [fileBusy, setFileBusy] = useState(false)
  // Read from the URL at mount: a link to #section-51 should arrive with
  // that section already marked, without an effect to set it.
  const [activeAnchor, setActiveAnchor] = useState(
    () => window.location.hash.replace('#', ''),
  )
  const [provisionFilter, setProvisionFilter] = useState('')
  const [copiedAnchor, setCopiedAnchor] = useState('')

  const copyAnchor = async (anchor) => {
    const url = `${window.location.origin}${window.location.pathname}#${anchor}`
    try {
      await window.navigator.clipboard.writeText(url)
      setCopiedAnchor(anchor)
      window.setTimeout(() => setCopiedAnchor(''), 1600)
    } catch {
      // Clipboard access is refused on an insecure origin and in some
      // locked-down browsers. Putting the link in the address bar still
      // lets the reader copy it by hand. replaceState rather than setting
      // location.hash, so this does not pile up history entries the back
      // button then has to be pressed through.
      window.history.replaceState(window.history.state, '', `#${anchor}`)
      setActiveAnchor(anchor)
    }
  }

  useEffect(() => {
    let cancelled = false
    fetchLibraryRecord(documentId)
      .then((data) => { if (!cancelled) setLoaded({ id: documentId, data, error: '' }) })
      .catch((loadError) => {
        if (!cancelled) setLoaded({ id: documentId, data: null, error: loadError.message })
      })
    return () => { cancelled = true }
  }, [documentId])

  const busy = loaded?.id !== documentId
  const record = busy ? null : loaded.data
  const loadError = busy ? '' : loaded.error

  // A blob: URL is held open until it is released. Leaving the page with a
  // preview open would keep the whole file in memory for the session.
  useEffect(() => () => { if (viewer?.url) window.URL.revokeObjectURL(viewer.url) }, [viewer])

  // Land on the section the link asked for, once the text is on screen.
  // Scrolling only -- the anchor itself was read from the URL at mount.
  useEffect(() => {
    if (!record || !activeAnchor) return
    window.document.getElementById(activeAnchor)?.scrollIntoView({
      behavior: 'smooth', block: 'start',
    })
    // Deliberately not re-running when the reader clicks a different
    // section: the browser handles that jump itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [record])

  const Icon = useMemo(() => TYPE_ICON[record?.record_type] || Scale, [record])

  // Fetched here rather than behind a click: on a record with no structured
  // text, the file is the document. State is set in the callback, never
  // synchronously, so this does not cascade a render.
  const autoOpen = Boolean(
    record && !record.provisions?.length && record.has_file,
  )
  useEffect(() => {
    if (!autoOpen) return undefined
    let cancelled = false
    fetchLibraryRecordFile(documentId)
      .then((blob) => {
        if (cancelled) return
        setViewer({ url: window.URL.createObjectURL(blob), type: blob.type })
      })
      .catch((fileError) => { if (!cancelled) setError(fileError.message) })
    return () => { cancelled = true }
  }, [autoOpen, documentId])

  const openOriginal = async () => {
    setFileBusy(true)
    setError('')
    try {
      const blob = await fetchLibraryRecordFile(documentId)
      setViewer((previous) => {
        if (previous?.url) window.URL.revokeObjectURL(previous.url)
        return { url: window.URL.createObjectURL(blob), type: blob.type }
      })
    } catch (fileError) {
      setError(fileError.message)
    } finally {
      setFileBusy(false)
    }
  }

  const closeViewer = () => setViewer((previous) => {
    if (previous?.url) window.URL.revokeObjectURL(previous.url)
    return null
  })

  const save = async () => {
    setFileBusy(true)
    setError('')
    try {
      await downloadLibraryRecord(documentId, niceFileName(record))
    } catch (fileError) {
      setError(fileError.message)
    } finally {
      setFileBusy(false)
    }
  }

  if (busy) return <div className="lib-page"><p className="lib-muted">Loading…</p></div>

  if (!record) {
    return (
      <div className="lib-page">
        <EmptyState
          icon={Scale}
          title="This record is not in the Library"
          description={loadError || error || 'It may not be published yet. Published and verified records appear here.'}
        />
        <button className="lib-back" onClick={() => navigate(library)} type="button">Back to Library</button>
      </div>
    )
  }

  const judgment = record.judgment || {}
  const provisions = record.provisions || []

  // A statute is parsed into provisions, so its text is structured, linkable
  // and worth reading here. A judgment is not: it arrives as one block of
  // OCR output with no sections, no page breaks and no paragraph numbering
  // that survived. For those the uploaded original is the better document,
  // so it becomes the reading surface and the extracted text moves below it,
  // where it still serves search and screen readers.
  const structured = provisions.length > 0
  const readFromFile = !structured && record.has_file

  const needle = provisionFilter.trim().toLowerCase()
  const visibleProvisions = needle
    ? provisions.filter((provision) => (
      `${provision.identifier} ${provision.number} ${provision.title}`
        .toLowerCase().includes(needle)
    ))
    : provisions

  return (
    /* A statute carries a contents rail beside its text, so its column has
       to hold both. A judgment is one column of prose and reads better
       narrow. The width follows the shape of the record. */
    <div className={`lib-page lib-record ${structured ? 'has-rail' : ''}`}>
      <PageHeader
        backLabel="Library"
        backTo={library}
        eyebrow={record.record_type_label}
        title={record.title}
        description={[record.citation, record.jurisdiction, record.year]
          .filter(Boolean).join(' · ')}
      />

      {error && <div className="lib-error" role="alert">{error}</div>}

      {/* One bar, always in the same place, saying what the original is and
          offering it. These buttons were in the page header's action slot,
          wedged beside "Watch Guide" -- a help video and the document
          itself are not the same kind of thing and should not share a
          corner. A record with no file says so in the same spot, so the
          answer to "where is the PDF" is always found here. */}
      <div className={`lib-docbar ${record.has_file ? '' : 'is-empty'}`}>
        <span className="lib-docbar-what">
          <FileText size={15} />
          {record.has_file
            ? <><strong><bdi>{record.file_name || 'Original document'}</bdi></strong>
                <small>The document as published</small></>
            : <><strong>No original file</strong>
                <small>This record was captured as text; the full text is below</small></>}
        </span>
        {record.has_file && (
          <span className="lib-docbar-actions">
            {!viewer && (
              <button className="is-primary" disabled={fileBusy} onClick={openOriginal} type="button">
                <Eye size={15} />{fileBusy ? 'Opening…' : 'View original'}
              </button>
            )}
            <button disabled={fileBusy} onClick={save} type="button">
              <Download size={15} />Download
            </button>
          </span>
        )}
      </div>

      {!judgment.court && (record.document_number || record.effective_from || structured) && (
        <section className="lib-factbar" aria-label="Record details">
          <dl>
            {record.document_number && (
              <div><dt>Number</dt><dd><bdi>{record.document_number}</bdi></dd></div>
            )}
            {record.jurisdiction && <div><dt>Jurisdiction</dt><dd>{record.jurisdiction}</dd></div>}
            {record.effective_from && (
              <div><dt>In force from</dt><dd>{record.effective_from}</dd></div>
            )}
            {record.effective_to && <div><dt>Until</dt><dd>{record.effective_to}</dd></div>}
            {structured && (
              <div><dt>Sections</dt><dd>{provisions.length}</dd></div>
            )}
            {record.source_name && (
              <div><dt>Source</dt><dd><bdi>{record.source_name}</bdi></dd></div>
            )}
          </dl>
        </section>
      )}

      {judgment.court && (
        <section className="lib-judgment" aria-label="Judgment details">
          <dl>
            {judgment.court && <div><dt>Court</dt><dd>{judgment.court}</dd></div>}
            {judgment.case_number && <div><dt>Case number</dt><dd>{judgment.case_number}</dd></div>}
            {judgment.decision_date && <div><dt>Decided</dt><dd>{judgment.decision_date}</dd></div>}
            {judgment.disposition && <div><dt>Outcome</dt><dd>{judgment.disposition}</dd></div>}
            {judgment.bench?.length > 0 && (
              <div><dt>Bench</dt><dd>{judgment.bench.join(' · ')}</dd></div>
            )}
          </dl>
          {/* Shown only when a person has verified it. A machine-written
              headnote is stored unverified on purpose, and displaying it
              here would route around the review it is waiting for. */}
          {judgment.headnote_verified && judgment.headnote && (
            <div className="lib-headnote">
              <strong>Headnote</strong>
              <p dir="auto">{judgment.headnote}</p>
            </div>
          )}
        </section>
      )}

      {viewer && (
        <section
          className={`lib-viewer ${readFromFile ? 'is-primary' : ''}`}
          aria-label="Original document"
        >
          <div className="lib-viewer-bar">
            <strong><Icon size={14} /> {readFromFile && record.group === 'judgments' ? 'Full judgment' : 'Original document'}</strong>
            <button onClick={closeViewer} type="button"><X size={15} />Close</button>
          </div>
          {viewer.type.startsWith('image/')
            ? <img alt={record.title} src={viewer.url} />
            : <iframe title={`Original of ${record.title}`} src={viewer.url} />}
        </section>
      )}

      <div className={`lib-record-body ${structured ? '' : 'is-plain'}`}>
        {structured && (
          <nav className="lib-contents" aria-label="Contents">
            <strong>Contents</strong>
            {/* The CrPC runs to several hundred sections. Scrolling a rail
                that long to reach s.497 is worse than not having the rail,
                so it can be narrowed by number or by heading. Hidden on a
                short Act, where it would be clutter. */}
            {provisions.length > 12 && (
              <input
                aria-label="Filter sections"
                className="lib-contents-filter"
                onChange={(event) => setProvisionFilter(event.target.value)}
                placeholder={`Filter ${provisions.length} sections`}
                value={provisionFilter}
              />
            )}
            <ul>
              {visibleProvisions.length === 0 && (
                <li className="lib-contents-none">Nothing matches that.</li>
              )}
              {visibleProvisions.map((provision) => (
                <li className={activeAnchor === provision.anchor ? 'is-active' : ''} key={provision.id}>
                  <a
                    href={`#${provision.anchor}`}
                    onClick={() => setActiveAnchor(provision.anchor)}
                  >
                    <bdi>{provision.identifier || provision.number}</bdi>
                    {provision.title && <small><bdi>{provision.title}</bdi></small>}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}

        <article className="lib-text">
          {structured && provisions.map((provision) => (
            <section id={provision.anchor} key={provision.id}>
              <h3 dir="auto">
                <span>
                  {provision.identifier || provision.number}
                  {provision.title ? ` — ${provision.title}` : ''}
                </span>
                {/* A lawyer citing a section sends the section, not the
                    Act and a page number. Copying the link is the whole
                    point of the anchors being there. */}
                <button
                  aria-label={`Copy link to ${provision.identifier || provision.number}`}
                  className="lib-anchor-copy"
                  onClick={() => copyAnchor(provision.anchor)}
                  type="button"
                >
                  <LinkIcon size={13} />
                  {copiedAnchor === provision.anchor ? 'Copied' : 'Copy link'}
                </button>
              </h3>
              <p dir="auto">{provision.text}</p>
            </section>
          ))}

          {/* Folded away when the original is on screen above. The machine
              reading of a scan is not what a lawyer should be handed to
              read, but it is what search matched on, so it stays available
              and quotable rather than being dropped. */}
          {!structured && readFromFile && (
            <details className="lib-extracted">
              <summary>Extracted text — machine reading of the file above</summary>
              <p className="lib-plain" dir="auto">
                {record.text || 'No text was extracted for this record.'}
              </p>
            </details>
          )}

          {!structured && !readFromFile && (
            record.text
              /* One wall of text across a wide screen is not reading. The
                 judgments scraped from the courts arrive as plain text with
                 no file behind them, so this is the only surface there is:
                 split it on the blank lines the source already has, and let
                 the stylesheet hold the line length down to something an
                 eye can track. */
              ? <div className="lib-plain" dir="auto">
                  {record.text.split(/\n\s*\n/).map((paragraph, index) => (
                    <p key={index}>{paragraph.trim()}</p>
                  ))}
                </div>
              : <p className="lib-plain lib-muted">No text was extracted for this record.</p>
          )}
        </article>
      </div>

      {record.related?.length > 0 && (
        <section className="lib-related" aria-label="Related records">
          <h2>Related records</h2>
          <ul>
            {record.related.map((item) => (
              <li key={item.id}>
                <button onClick={() => navigate(`/library/${item.id}`)} type="button">
                  <bdi>{item.title}</bdi>
                  {item.citation && <small>{item.citation}</small>}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
