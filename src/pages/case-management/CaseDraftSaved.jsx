import { ArrowLeft, ArrowRight, CheckCircle2, FileText, Save } from 'lucide-react'
import { Link } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'

function CaseDraftSaved() {
  return (
    <section className="add-case-page case-action-page" aria-label="Case draft saved">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back" to="/cases/new"><ArrowLeft size={14} />Back to Add Case</Link>
          <h1>Draft Saved</h1>
          <p>Your case draft is saved and can be completed before opening the matter.</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="CaseDraftSaved" />
          <Link className="secondary-button" to="/cases"><FileText size={16} />Case List</Link>
          <Link className="primary-button" to="/cases/opened">Open Case <ArrowRight size={16} /></Link>
        </div>
      </header>

      <section className="case-action-grid">
        <article className="case-card">
          <div className="case-card-title"><span><Save size={18} /></span><div><h2>Saved as Draft</h2><p>Review missing items before opening.</p></div></div>
          <div className="briefcase-simple-review">
            <div><strong>Status</strong><span>Draft</span></div>
            <div><strong>Case</strong><span>Not opened yet</span></div>
            <div><strong>Approval</strong><span>Pending</span></div>
            <div><strong>Next Step</strong><span>Complete review</span></div>
          </div>
        </article>

        <article className="case-card">
          <div className="case-card-title"><span><CheckCircle2 size={18} /></span><div><h2>Available Actions</h2><p>Continue from here.</p></div></div>
          <div className="case-action-buttons">
            <Link className="secondary-button" to="/cases/new">Edit Draft</Link>
            <Link className="secondary-button" to="/conflict-check/run">Run Conflict Check</Link>
            <Link className="primary-button" to="/cases/opened">Open Case <ArrowRight size={16} /></Link>
          </div>
        </article>
      </section>
    </section>
  )
}

export default CaseDraftSaved
