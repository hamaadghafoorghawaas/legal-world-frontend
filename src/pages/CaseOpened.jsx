import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle2, FileText, FolderKanban, Gavel } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import WatchGuide from '../components/WatchGuide'
import { baseUrl, getAuthHeaders } from '../@utils/constants'
import { displayCaseNumber } from '../utils/caseNumber'

// Shown after Add Case creates a case (/cases/opened?case=<id>). It loads that
// case from the server, so it never confirms a case that does not exist.
function CaseOpened() {
  const [searchParams] = useSearchParams()
  const caseId = searchParams.get('case')
  const [result, setResult] = useState({ caseId: null, caseItem: null, error: '' })

  useEffect(() => {
    if (!caseId) return undefined
    const controller = new AbortController()
    fetch(`${baseUrl}/case-management/cases/${encodeURIComponent(caseId)}/`, { headers: getAuthHeaders(), signal: controller.signal })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(response.status === 404 ? 'This case could not be found.' : (data.detail || 'Unable to load the case.'))
        setResult({ caseId, caseItem: data, error: '' })
      })
      .catch((error) => {
        if (error.name !== 'AbortError') setResult({ caseId, caseItem: null, error: error.message })
      })
    return () => controller.abort()
  }, [caseId])

  const loading = Boolean(caseId) && result.caseId !== caseId
  const caseItem = result.caseId === caseId ? result.caseItem : null

  if (loading) return <p>Loading case...</p>

  if (!caseItem) {
    return (
      <section className="add-case-page case-action-page" aria-label="No case opened">
        <header className="add-case-header">
          <div>
            <Link className="add-case-back" to="/cases"><ArrowLeft size={14} />Back to Cases</Link>
            <h1>No Case Opened</h1>
            <p>{caseId ? result.error : 'No case has been created yet. Use Add Case to create one.'}</p>
          </div>
          <div className="add-case-header-actions">
            <Link className="secondary-button" to="/cases"><FolderKanban size={16} />Case List</Link>
            <Link className="primary-button" to="/cases/new">Add Case <ArrowRight size={16} /></Link>
          </div>
        </header>
      </section>
    )
  }

  const clientName = caseItem.client_detail?.full_name || caseItem.client_name || 'Not linked'

  return (
    <section className="add-case-page case-action-page" aria-label="Case opened confirmation">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back" to="/cases"><ArrowLeft size={14} />Back to Cases</Link>
          <h1>Case Opened</h1>
          <p>{caseItem.name} is ready for hearings, documents, billing, tasks, and team work.</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="CaseOpened" />
          <Link className="secondary-button" to="/cases"><FolderKanban size={16} />Case List</Link>
          <Link className="primary-button" to={`/cases/view/${caseItem.id}`}>Open Case <ArrowRight size={16} /></Link>
        </div>
      </header>

      <section className="case-action-grid">
        <article className="case-card">
          <div className="case-card-title"><span><CheckCircle2 size={18} /></span><div><h2>Opening Complete</h2><p>The case has been created.</p></div></div>
          <div className="briefcase-simple-review">
            <div><strong>Case No.</strong><span>{displayCaseNumber(caseItem)}</span></div>
            <div><strong>Case Title</strong><span>{caseItem.name}</span></div>
            <div><strong>Client</strong><span>{clientName}</span></div>
            <div><strong>Status</strong><span>{caseItem.matter_status || caseItem.status}</span></div>
          </div>
        </article>

        <article className="case-card">
          <div className="case-card-title"><span><FileText size={18} /></span><div><h2>Next Actions</h2><p>Continue case work.</p></div></div>
          <div className="case-action-buttons">
            <Link className="secondary-button" to="/documents/upload">Upload Documents</Link>
            <Link className="secondary-button" to="/calendar/new">Create Task</Link>
            <Link className="secondary-button" to="/court-deadlines/new"><Gavel size={16} />Add Hearing</Link>
            <Link className="primary-button" to="/billing/new">Create Invoice</Link>
          </div>
        </article>
      </section>
    </section>
  )
}

export default CaseOpened
