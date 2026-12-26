import { useState } from 'react'
import { Link } from 'react-router-dom'
import Sym from '../../components/Sym'
import { canAccessRoute } from '../../data/workspaceAccess'
import { clearCaseDraft, loadCaseDraft } from '../../utils/caseDraftStorage'
import { formatDateTime } from '../../utils/datePreferences'
import { Breadcrumb, EmptyState } from '../clients/ClientParts'
import { typeLabel } from './caseData'
import { Confirm } from './CaseParts'

function CaseDraftSaved() {
  const [draft, setDraft] = useState(loadCaseDraft)
  const [asking, setAsking] = useState(false)
  const values = draft?.values || {}
  const facts = [['Case title', values.name], ['Client', values.client_name || (values.client && 'Selected')], ['Case type', typeLabel(values.case_type)], ['Court / Forum', values.court]]

  return (
    <section aria-label="Case draft" className="lw-dash cl-page">
      <header className="cl-head">
        <div><Breadcrumb parent="Cases" to="/cases">Draft</Breadcrumb><h1>{draft ? 'Draft saved' : 'No saved draft'}</h1><p>{draft ? 'The draft is kept in this browser. The case is not created until you finish it.' : 'There is no case draft in this browser.'}</p></div>
      </header>
      {!draft ? <section className="lw-card"><EmptyState action={<Link className="lw-btn is-primary" to="/cases/new"><Sym name="add" size={20} />Add New Case</Link>} icon="edit_note" title="Start a new case">Your details are saved as a draft while you type.</EmptyState></section> : (
        <section className="lw-card cs-result">
          <header><span className="lw-file-icon"><Sym name="edit_note" size={20} /></span><div><h2>{values.name || 'Untitled case'}</h2><p>{draft.savedAt ? `Saved ${formatDateTime(draft.savedAt, '')}` : 'Saved draft'}</p></div></header>
          <dl className="cl-facts is-plain">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd className={value ? undefined : 'is-blank'}>{value || 'Not added'}</dd></div>)}</dl>
          <footer className="cl-actions">
            <Link className="lw-btn is-primary" to="/cases/new?draft=1">Continue draft<Sym name="arrow_forward" size={20} /></Link>
            {canAccessRoute('conflict-check') && <Link className="lw-btn is-tonal" to="/conflict-check/run"><Sym name="policy" size={20} />Run conflict check</Link>}
            <Link className="lw-btn is-outline" to="/cases">Go to Cases</Link>
            <button className="lw-btn is-text" onClick={() => setAsking(true)} type="button"><Sym name="delete" size={20} />Discard draft</button>
          </footer>
        </section>
      )}
      {asking && <Confirm confirm="Discard draft" onClose={() => setAsking(false)} run={async () => { clearCaseDraft(); setDraft(null) }} title="Discard this draft?">The details you typed will be deleted from this browser. This cannot be undone.</Confirm>}
    </section>
  )
}

export default CaseDraftSaved
