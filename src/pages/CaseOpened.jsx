import { ArrowLeft, CheckCircle2, FileText, FolderKanban, Gavel } from 'lucide-react'
import { Link } from 'react-router-dom'
import WatchGuide from '../components/WatchGuide'

function CaseOpened() {
  return (
    <section className="add-case-page case-action-page" aria-label="Case opened confirmation">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back" to="/cases/new"><ArrowLeft size={14} />Back to Add Case</Link>
          <h1>Case Opened</h1>
          <p>The matter is ready for hearings, documents, billing, tasks, and team work.</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="CaseOpened" />
          <Link className="secondary-button" to="/cases"><FolderKanban size={16} />Case List</Link>
          <Link className="primary-button" to="/court-deadlines/new"><Gavel size={16} />Add Hearing</Link>
        </div>
      </header>

      <section className="case-action-grid">
        <article className="case-card">
          <div className="case-card-title"><span><CheckCircle2 size={18} /></span><div><h2>Opening Complete</h2><p>Basic matter setup is complete.</p></div></div>
          <div className="briefcase-simple-review">
            <div><strong>Status</strong><span>Open matter</span></div>
            <div><strong>Case No.</strong><span>To be assigned</span></div>
            <div><strong>Team</strong><span>Ready for assignment</span></div>
            <div><strong>Audit</strong><span>Opening logged</span></div>
          </div>
        </article>

        <article className="case-card">
          <div className="case-card-title"><span><FileText size={18} /></span><div><h2>Next Actions</h2><p>Continue case work.</p></div></div>
          <div className="case-action-buttons">
            <Link className="secondary-button" to="/documents/upload">Upload Documents</Link>
            <Link className="secondary-button" to="/calendar/new">Create Task</Link>
            <Link className="primary-button" to="/billing/new">Create Invoice</Link>
          </div>
        </article>
      </section>
    </section>
  )
}

export default CaseOpened
