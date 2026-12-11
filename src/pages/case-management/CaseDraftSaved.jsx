import { useState } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle2, FileText, Save, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'
import { clearCaseDraft, loadCaseDraft } from '../../utils/caseDraftStorage'

const formatSavedAt = (value) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString()
}

function CaseDraftSaved() {
  const [draft, setDraft] = useState(loadCaseDraft)
  const values = draft?.values || {}

  const discardDraft = () => {
    clearCaseDraft()
    setDraft(null)
  }

  if (!draft) {
    return (
      <section className="add-case-page case-action-page" aria-label="No case draft">
        <header className="add-case-header">
          <div>
            <Link className="add-case-back" to="/cases"><ArrowLeft size={14} />Back to Cases</Link>
            <h1>No Saved Draft</h1>
            <p>There is no case draft saved in this browser. Start a new case and use Save Draft to keep your progress.</p>
          </div>
          <div className="add-case-header-actions">
            <Link className="secondary-button" to="/cases"><FileText size={16} />Case List</Link>
            <Link className="primary-button" to="/cases/new">Add Case <ArrowRight size={16} /></Link>
          </div>
        </header>
      </section>
    )
  }

  return (
    <section className="add-case-page case-action-page" aria-label="Case draft saved">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back" to="/cases/new?draft=1"><ArrowLeft size={14} />Back to Draft</Link>
          <h1>Draft Saved</h1>
          <p>Your case draft is saved in this browser. The case is not created until you finish it and click Create Case.</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="CaseDraftSaved" />
          <Link className="secondary-button" to="/cases"><FileText size={16} />Case List</Link>
          <Link className="primary-button" to="/cases/new?draft=1">Continue Draft <ArrowRight size={16} /></Link>
        </div>
      </header>

      <section className="case-action-grid">
        <article className="case-card">
          <div className="case-card-title"><span><Save size={18} /></span><div><h2>Saved as Draft</h2><p>{draft.savedAt ? `Saved ${formatSavedAt(draft.savedAt)}` : 'Review missing items before creating the case.'}</p></div></div>
          <div className="briefcase-simple-review">
            <div><strong>Case Title</strong><span>{values.name || 'Not added'}</span></div>
            <div><strong>Client</strong><span>{values.client_name || (values.client ? 'Selected' : 'Not selected')}</span></div>
            <div><strong>Case Type</strong><span>{values.case_type || 'Not added'}</span></div>
            <div><strong>Status</strong><span>Draft, not created yet</span></div>
          </div>
        </article>

        <article className="case-card">
          <div className="case-card-title"><span><CheckCircle2 size={18} /></span><div><h2>Available Actions</h2><p>Continue from here.</p></div></div>
          <div className="case-action-buttons">
            <Link className="secondary-button" to="/cases/new?draft=1">Edit Draft</Link>
            <Link className="secondary-button" to="/conflict-check/run">Run Conflict Check</Link>
            <button className="secondary-button is-danger-action" onClick={discardDraft} type="button"><Trash2 size={15} />Discard Draft</button>
            <Link className="primary-button" to="/cases/new?draft=1">Finish &amp; Create Case <ArrowRight size={16} /></Link>
          </div>
        </article>
      </section>
    </section>
  )
}

export default CaseDraftSaved
