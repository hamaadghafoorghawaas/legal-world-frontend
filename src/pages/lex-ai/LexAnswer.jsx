import { useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import Sym from '../../components/Sym'
import {
  answerTag, citatorFlagsOf, isDraftMessage, isFailedTurn, messageVersions, modeLabel, readQuestion, sourceDetail, sourcesOf, unverifiedNotice,
} from './lexData'

// A wide table scrolls inside its own box, not the page.
const markdownParts = { table: ({ children }) => <div className="lx-table"><table>{children}</table></div> }
const Markdown = ({ text }) => <ReactMarkdown components={markdownParts} remarkPlugins={[remarkGfm]}>{String(text || '')}</ReactMarkdown>

export const FileChip = ({ file, detail, onRemove }) => (
  <span className="lx-file">
    <i><Sym name={/\.(png|jpe?g|gif|webp)$/i.test(file.name || '') ? 'image' : 'description'} size={20} /></i>
    <span><b>{file.name || 'Attachment'}</b>{detail && <small>{detail}</small>}</span>
    {onRemove && <button aria-label={`Remove ${file.name || 'attachment'}`} onClick={onRemove} type="button"><Sym name="close" size={18} /></button>}
  </span>
)

export function LexQuestion({ message }) {
  const { text, caseName } = readQuestion(message)
  return (
    <article aria-label="You" className="lx-question">
      {message.attachments?.map((item, index) => <FileChip file={item} key={`${item.briefcase_file_id || item.file}-${index}`} />)}
      <p dir="auto">{text}</p>
      {caseName && <small><Sym name="work" size={16} />{caseName}</small>}
    </article>
  )
}

export const LexHead = ({ mode, children }) => (
  <header className="lx-answer-head"><i><Sym name="auto_awesome" size={18} /></i><b>Lex AI</b><small>{mode}</small>{children}</header>
)

export function LexError({ title = 'Lex AI could not finish this answer', detail, busy, onRetry, onEdit }) {
  return (
    <section className="lx-error" role="alert">
      <h3><Sym name="error" />{title}</h3>
      <p>{detail}</p>
      <div>
        <button className="lw-btn is-primary" disabled={busy} onClick={onRetry} type="button"><Sym name="refresh" size={20} />Try again</button>
        {onEdit && <button className="lw-btn is-text" onClick={onEdit} type="button"><Sym name="edit" size={20} />Edit question</button>}
      </div>
    </section>
  )
}

/**
 * A source the lawyer cannot read is not a source: each one opens the passage
 * the answer was built on, and links to the official text when there is one.
 */
function Source({ source, index }) {
  const excerpt = (source.text || '').trim()
  return (
    <details className="lx-source">
      <summary>
        <i>{source.marker || `S${index + 1}`}</i>
        <span dir="auto"><b>{source.title || 'Legal record'}</b><small>{sourceDetail(source)}</small></span>
        <Sym name="keyboard_arrow_down" />
      </summary>
      <div>
        {excerpt ? <blockquote dir="auto">{excerpt}</blockquote> : <p>The stored text for this record is not available here.</p>}
        {source.source_url && <a href={source.source_url} rel="noreferrer" target="_blank">Open the official source<Sym name="open_in_new" size={18} /></a>}
      </div>
    </details>
  )
}

/**
 * The answer as it is written, before the citation and statute checks have
 * run. Marked unmistakably: it may still contain a citation those checks are
 * about to flag, and the verified answer replaces it a moment later.
 */
export function LexWriting({ stages, draft }) {
  const steps = stages.length ? stages : ['Lex AI is thinking…']
  return (
    <article className="lx-answer is-writing">
      <LexHead>
        <span className="lx-tag"><Sym className="lw-spin" name="progress_activity" size={16} />{draft ? 'Not checked yet' : 'Working'}</span>
      </LexHead>
      <ol className="lx-steps" role="status">
        {steps.map((step, index) => (index < steps.length - 1
          ? <li key={`${step}-${index}`}><Sym name="check_circle" size={20} />{step}</li>
          : <li className="is-now" key={`${step}-${index}`}><Sym className="lw-spin" name="progress_activity" size={20} />{step}</li>))}
      </ol>
      {draft && <>
        <div aria-live="off" className="lx-text" dir="auto"><Markdown text={draft} /></div>
        <p className="lx-note"><Sym name="info" size={20} />Citations and section numbers are checked once this finishes.</p>
      </>}
    </article>
  )
}

function ExportMenu({ note, onExport }) {
  const [open, setOpen] = useState(false)
  const choose = (type) => { setOpen(false); onExport(type) }
  return (
    <div
      className="lw-menu"
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false) }}
      onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false) }}
    >
      <button aria-expanded={open} className="lx-action" onClick={() => setOpen(!open)} type="button"><Sym name="download" size={20} />Export<Sym name="arrow_drop_down" size={20} /></button>
      {open && <div className="lw-pop lw-pop-menu lx-export">
        <button onClick={() => choose('word')} type="button"><Sym name="description" size={20} />Word document<small>.docx</small></button>
        <button onClick={() => choose('pdf')} type="button"><Sym name="picture_as_pdf" size={20} />Print or save as PDF</button>
        <button onClick={() => choose('text')} type="button"><Sym name="content_copy" size={20} />Copy as plain text</button>
        <p>{note}</p>
      </div>}
    </div>
  )
}

const IconAction = ({ icon, label, active, ...props }) => (
  <button aria-label={label} className={`lw-icon-btn ${active ? 'is-active' : ''}`} title={label} type="button" {...props}><Sym fill={active} name={icon} size={22} /></button>
)

export function LexAnswer({ message, busy, copied, speaking, saving, actions }) {
  const versions = messageVersions(message)
  const [picked, setPicked] = useState(null)
  const textRef = useRef(null)
  // Only an earlier version is held on to; otherwise the newest one shows.
  const at = picked === null ? versions.length - 1 : Math.min(picked, versions.length - 1)
  const shown = { ...message, token: versions[at].text, data: '', metadata: versions[at].metadata }
  const step = (next) => setPicked(next === versions.length - 1 ? null : next)

  if (isFailedTurn(shown) && versions.length === 1) {
    return <LexError busy={busy} detail="The AI model could not be reached, so there is no answer to this question yet." onEdit={() => actions.edit(message)} onRetry={() => actions.regenerate(message)} />
  }

  const tag = answerTag(shown)
  const notice = unverifiedNotice(shown)
  const flags = citatorFlagsOf(shown)
  const sources = sourcesOf(shown)
  const nearMisses = notice ? shown.metadata?.near_misses || [] : []

  return (
    <article aria-busy={Boolean(message.isRegenerating)} className={`lx-answer ${message.isRegenerating ? 'is-old' : ''}`}>
      <LexHead mode={modeLabel(shown)}>
        {tag && <span className={`lx-tag is-${tag.tone}`}><Sym name={tag.icon} size={18} />{tag.label}</span>}
      </LexHead>
      {/* Direction follows the text itself: one chat often mixes Urdu and English. */}
      <div className="lx-text" dir="auto" ref={textRef}><Markdown text={shown.token} /></div>
      {notice && <p className="lx-note"><Sym name="info" size={20} />{notice}</p>}
      {flags.length > 0 && (
        <div className={`lx-note is-list ${shown.metadata?.citator_severity === 'negative' ? 'is-negative' : 'is-caution'}`} role="note">
          <b><Sym name="warning" size={20} />Citator check</b>
          <ul>{flags.map((flag, index) => <li key={`${flag.marker}-${index}`}>{flag.marker}: {flag.message}</li>)}</ul>
          <small>Verify the standing of any flagged authority before relying on it.</small>
        </div>
      )}
      {nearMisses.length > 0 && (
        <div className="lx-note is-list" role="note">
          <b><Sym name="info" size={20} />Related records not yet usable as evidence</b>
          <ul>{nearMisses.map((item, index) => <li key={item.document_id || index}>{item.title}{item.citation && ` (${item.citation})`} — {item.reason}</li>)}</ul>
          <small>This gap has been logged for the review team.</small>
        </div>
      )}
      {sources.length > 0 && (
        <section aria-label="Legal sources used" className="lx-sources">
          <h4>Sources ({sources.length})</h4>
          {sources.map((source, index) => <Source index={index} key={`${source.document_id || index}-${index}`} source={source} />)}
        </section>
      )}
      <footer>
        <IconAction icon={copied ? 'check' : 'content_copy'} label={copied ? 'Copied' : 'Copy response'} onClick={() => actions.copy(message, shown.token, textRef.current)} />
        <ExportMenu
          note={isDraftMessage(shown) ? 'The Word file has the draft text only.' : 'Word and PDF include the sources list and the answer tag.'}
          onExport={(type) => actions.exportAs(type, message, shown, textRef.current)}
        />
        <button className="lx-action" disabled={saving} onClick={() => actions.save(message, shown)} type="button"><Sym name="work" size={20} />Save to case</button>
        <button className="lx-action" disabled={busy} onClick={() => { setPicked(null); actions.regenerate(message) }} type="button"><Sym name="refresh" size={20} />Regenerate</button>
        {versions.length > 1 && (
          <span aria-label="Answer versions" className="lx-versions" role="group">
            <IconAction disabled={at === 0} icon="chevron_left" label="Previous version" onClick={() => step(at - 1)} />
            {at + 1} of {versions.length}
            <IconAction disabled={at === versions.length - 1} icon="chevron_right" label="Next version" onClick={() => step(at + 1)} />
          </span>
        )}
        <span className="lx-rate">
          <IconAction active={speaking} icon={speaking ? 'stop_circle' : 'volume_up'} label={speaking ? 'Stop reading' : 'Read aloud'} onClick={() => actions.speak(message, shown.token)} />
          <IconAction active={message.react === 'Like'} icon="thumb_up" label="Good response" onClick={() => actions.like(message)} />
          <IconAction active={message.react === 'Dislike'} icon="thumb_down" label={message.feedback ? 'Revise feedback' : 'Bad response'} onClick={() => actions.dislike(message)} />
        </span>
      </footer>
    </article>
  )
}
