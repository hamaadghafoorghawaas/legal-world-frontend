import Sym from '../../components/Sym'
import { MoreMenu } from '../clients/ClientParts'
import { canView, GROUP_ICONS, metaLine, viewLabel } from './libraryData'

const ESCAPE_REGEX = /[.*+?^${}()|[\]\\]/g

/**
 * The matched passage with the searched words marked.
 *
 * The server says which words it searched on, and only whole words are
 * marked: splitting the typed query marked "for" and "the", and matching
 * substrings lit up "be" inside "numbers".
 *
 * Split rather than injected as HTML: the text comes from a stored document
 * and is never trusted enough to render as markup.
 */
function Snippet({ text, terms }) {
  if (!text) return null
  const words = (terms || []).filter((term) => term && term.length > 1)
  if (!words.length) return <p className="lib-snippet" dir="auto">{text}</p>
  const alternatives = words.map((word) => {
    // \b only means anything next to a word character. A term like "23(3)"
    // ends in a bracket, which is already a boundary.
    const left = /^\w/.test(word) ? '\\b' : ''
    const right = /\w$/.test(word) ? '\\b' : ''
    return `${left}${word.replace(ESCAPE_REGEX, '\\$&')}${right}`
  })
  const splitter = new RegExp(`(${alternatives.join('|')})`, 'gi')
  const lowered = new Set(words.map((word) => word.toLowerCase()))
  return (
    <p className="lib-snippet" dir="auto">
      {text.split(splitter).map((piece, index) => (lowered.has(piece.toLowerCase()) ? <mark key={index}>{piece}</mark> : <span key={index}>{piece}</span>))}
    </p>
  )
}

function Row({ record, terms, actions, onOpen, up }) {
  const busy = actions.busyId === record.id
  const matched = record.matched_terms
  return (
    // The whole row opens the panel; the title is the same action for the keyboard.
    <tr onClick={(event) => { if (!event.target.closest('button, a, .lw-menu')) onOpen(record) }}>
      <td>
        <div className="lib-title">
          <span className="lw-file-icon"><Sym name={GROUP_ICONS[record.group] || 'description'} size={20} /></span>
          <div>
            <button aria-haspopup="dialog" className="lib-open" onClick={() => onOpen(record)} type="button"><bdi>{record.title}</bdi></button>
            <small><bdi>{metaLine(record)}</bdi>{actions.isSaved(record) && <span className="lib-saved"><Sym fill name="bookmark" size={14} />Saved</span>}</small>
            {(record.provision_label || (record.term_count > 1 && matched)) && <p className="lib-hits">
              {record.provision_label && <span className="lw-chip">{record.provision_label}</span>}
              {/* A weak match should look weak beside the one above it. */}
              {record.term_count > 1 && matched && <span className={`lw-chip ${matched.length >= record.term_count ? 'tone-low' : ''}`} title={`Matched: ${matched.join(', ')}`}>{matched.length} of {record.term_count} terms</span>}
            </p>}
            <Snippet terms={terms} text={record.snippet} />
          </div>
        </div>
      </td>
      <td className={`is-muted ${record.practice_area_label ? '' : 'is-unset'}`} data-label="Practice area">{record.practice_area_label || '—'}</td>
      <td className={`is-muted ${record.year ? '' : 'is-unset'}`} data-label="Year">{record.year || '—'}</td>
      <td>
        <div className="lib-row-actions">
          {canView(record)
            ? <button className="lw-btn is-outline" disabled={busy} onClick={() => actions.view(record)} type="button">{busy ? 'Opening…' : viewLabel(record)}</button>
            : <small>{record.has_file ? 'File to download' : 'Text only'}</small>}
          <MoreMenu items={actions.items(record)} label={`Actions for ${record.title}`} up={up} />
        </div>
      </td>
    </tr>
  )
}

/** "bare" leaves the column headings to screen readers, for the grouped list. */
export default function LibraryTable({ label, records, terms, actions, onOpen, bare }) {
  return (
    <table aria-label={label} className="cl-table lib-table">
      <colgroup><col /><col /><col /><col /></colgroup>
      <thead className={bare ? 'cl-hidden' : undefined}><tr><th scope="col">Title</th><th scope="col">Practice area</th><th scope="col">Year</th><th scope="col">Actions</th></tr></thead>
      <tbody>{records.map((record, index) => <Row actions={actions} key={record.id} onOpen={onOpen} record={record} terms={terms} up={index > 5 && index >= records.length - 4} />)}</tbody>
    </table>
  )
}
