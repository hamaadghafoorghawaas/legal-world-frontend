import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import Dialog from '../../components/Dialog'
import Sym from '../../components/Sym'
import { fetchLibraryRecord } from '../../services/libraryService'
import { formatDate } from '../../utils/datePreferences'
import { EmptyState } from '../clients/ClientParts'

/** One record's details beside the list. "row" is the list's copy, so it opens at once. */
export default function LibraryPanel({ recordId, row, actions, onClose }) {
  const location = useLocation()
  const [loaded, setLoaded] = useState(null)
  // Only a link straight to a record has no row to show.
  const needed = !row
  useEffect(() => {
    if (!needed) return undefined
    let active = true
    fetchLibraryRecord(recordId)
      .then((record) => { if (active) setLoaded({ id: recordId, record }) })
      .catch((error) => { if (active) setLoaded({ id: recordId, error: error.message }) })
    return () => { active = false }
  }, [needed, recordId])

  const answer = loaded?.id === recordId ? loaded : null
  const record = row || answer?.record
  const facts = record && [
    ['Document type', record.document_type || record.record_type_label],
    ['Year', record.year],
    ['Court', record.court],
    ['Case number', record.case_number],
    ['Decided', record.decision_date && formatDate(record.decision_date)],
    ['Jurisdiction', !record.court && (record.province || record.jurisdiction)],
    ['Practice area', record.practice_area_label || 'Not set'],
    ['Citation', record.citation],
    ['Number', record.document_number],
    ['Source', record.source_name],
    ['File', record.has_file ? record.file_name || 'Available' : 'No original file; the text can be read in the full record'],
  ].filter(([, value]) => value)

  return (
    <Dialog
      cancelLabel="Close" className="cs-sheet lib-panel" onClose={onClose} onSubmit={onClose} title={record?.record_type_label || 'Library record'}
      footer={record && <Link className="lw-btn is-primary" state={{ from: location.search }} to={`/library/${record.id}`}>Open full record<Sym name="arrow_forward" size={20} /></Link>}
    >
      <div className="cs-sheet-body">
        {answer?.error && !record ? <EmptyState icon="search_off" title="This record can’t be opened">{answer.error}</EmptyState>
          : !record ? <div aria-label="Loading the record" className="lw-skeleton-rows" role="status">{[1, 2, 3].map((line) => <div key={line}><i /><span><b /><b /></span></div>)}</div>
            : <>
              <h3 className="lib-panel-title" dir="auto">{record.title}</h3>
              <div className="lib-panel-actions">
                {actions.items(record).filter((item) => !item.hidden).map(({ label, icon, href, onClick }) => (href
                  ? <a className="lw-btn is-outline" href={href} key={label} rel="noreferrer" target="_blank"><Sym name={icon} size={20} />{label}</a>
                  : <button className="lw-btn is-outline" disabled={actions.busyId === record.id} key={label} onClick={onClick} type="button"><Sym fill={icon === 'bookmark' && actions.isSaved(record)} name={icon} size={20} />{label}</button>))}
              </div>
              <dl className="cl-facts">{facts.map(([name, value]) => <div key={name}><dt>{name}</dt><dd><bdi>{value}</bdi></dd></div>)}</dl>
            </>}
      </div>
    </Dialog>
  )
}
