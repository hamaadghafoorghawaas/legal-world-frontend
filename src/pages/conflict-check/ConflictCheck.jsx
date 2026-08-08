import { AlertTriangle, CheckCircle2, ScanSearch, ShieldAlert, TrendingUp } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import { ActionMenu, Badge, Toolbar, ViewToggle } from '../../components/UI'
import { fetchConflictChecks, fetchConflictDashboard, finalizeConflictDecision } from '../../services/conflictCheckService'

const statsFallback = [
  ['Checks', '0', 'This month', '12%', 'blue', ScanSearch],
  ['Clear', '0', 'No issue', '8%', 'teal', CheckCircle2],
  ['Review', '0', 'Needs lawyer', '5%', 'purple', AlertTriangle],
  ['High Risk', '0', 'Partner approval', '2%', 'orange', ShieldAlert],
]

function ConflictCheck() {
  const [viewMode, setViewMode] = useState('list')
  const [checks, setChecks] = useState([])
  const [stats, setStats] = useState(statsFallback)
  const [loading, setLoading] = useState(true)
  const [searchValue, setSearchValue] = useState('')
  const [filterValues, setFilterValues] = useState({})
  const [error, setError] = useState('')
  const riskFilter = filterValues.Risk
  const matterTypeFilter = filterValues['Matter Type']
  const decisionFilter = filterValues.Decision

  useEffect(() => {
    fetchConflictDashboard()
      .then((summary) => {
        if (summary && typeof summary === 'object') {
          setStats([
            ['Checks', String(summary.checks || 0), 'This month', '12%', 'blue', ScanSearch],
            ['Clear', String(summary.clear || 0), 'No issue', '8%', 'teal', CheckCircle2],
            ['Review', String(summary.review || 0), 'Needs lawyer', '5%', 'purple', AlertTriangle],
            ['High Risk', String(summary.high_risk || 0), 'Partner approval', '2%', 'orange', ShieldAlert],
          ])
        }
      })
      .catch((err) => setError(err.message || 'Unable to load conflict summary.'))
  }, [])

  useEffect(() => {
    fetchConflictChecks({
      search: searchValue || undefined,
      risk: riskFilter || undefined,
      matter_type: matterTypeFilter || undefined,
      decision: decisionFilter || undefined,
    })
      .then((rows) => setChecks(Array.isArray(rows) ? rows : []))
      .catch((err) => {
        setError(err.message || 'Unable to load conflict checks.')
        setChecks([])
      })
      .finally(() => setLoading(false))
  }, [searchValue, riskFilter, matterTypeFilter, decisionFilter])

  const rows = checks.map((item) => ({
    databaseId: item.id,
    id: item.check_id || `CC-${item.id}`,
    client: item.client_name || '--',
    opposing: item.opposing_party || '--',
    matter: item.matter_type || '--',
    risk: item.risk || 'Medium Risk',
    reviewer: item.reviewer?.name || '--',
    decision: item.decision || '--',
  }))

  const handleAction = async (action, item) => {
    const decision = action === 'Approve' ? 'Approved' : action === 'Decline' ? 'Decline' : null
    if (!decision) return
    try {
      const updated = await finalizeConflictDecision(item.databaseId, { decision })
      setChecks((current) => current.map((check) => check.id === updated.id ? updated : check))
      setError('')
    } catch (err) {
      setError(err.message || 'Unable to update the conflict decision.')
    }
  }

  return (
    <section className="conflict-page" aria-label="Conflict Check workspace">
      <PageHeader
        backLabel="Back to Cases"
        backTo="/cases"
        eyebrow="Conflict Check"
        title="Conflict Check"
        description="Check parties before accepting a client or case."
        action={<Link className="primary-button" to="/conflict-check/run"><ScanSearch size={17} />Run Check</Link>}
      />

      <section className="cases-stat-grid" aria-label="Conflict check summary">
        {stats.map(([label, value, detail, trend, tone, Icon]) => (
          <article className={`cases-stat cases-stat-${tone}`} key={label}>
            <div className="cases-stat-icon"><Icon aria-hidden="true" size={25} /></div>
            <span className="cases-stat-trend"><TrendingUp aria-hidden="true" size={14} />{trend}</span>
            <p>{label}</p>
            <strong>{value}</strong>
            <small>{detail}</small>
            <Icon aria-hidden="true" className="cases-stat-watermark" size={92} strokeWidth={1.1} />
          </article>
        ))}
      </section>

        <ContentCard title="Conflict Register" description="Review previous checks and decisions.">
          <Toolbar
            placeholder="Search client, opposing party, CNIC, NTN..."
            filters={[
              { label: 'Risk', options: ['Clear', 'Medium Risk', 'High Risk'] },
            { label: 'Matter Type', options: ['Civil', 'Criminal', 'Corporate', 'Family', 'Property'] },
            { label: 'Decision', options: ['Approved', 'Review', 'Hold'] },
          ]}
          searchValue={searchValue}
          onSearchChange={setSearchValue}
          filterValues={filterValues}
          onFilterChange={(label, value) => setFilterValues((current) => ({ ...current, [label]: value }))}
          actions={<ViewToggle onChange={setViewMode} value={viewMode} />}
        />
        {viewMode === 'list' ? (
          <div className="data-table conflict-table" aria-label="Conflict register table">
              <div className="data-row data-head">
              <span>Check ID</span><span>Client</span><span>Opposing Party</span><span>Matter</span><span>Risk</span><span>Reviewer</span><span>Decision</span><span>Action</span>
            </div>
            {loading && <p className="cases-table-placeholder">Loading conflict checks...</p>}
            {!loading && rows.length === 0 && <p className="cases-table-placeholder">No conflict checks found.</p>}
            {!loading && rows.map((item) => (
              <div className="data-row" key={item.id}>
                <strong>{item.id}</strong><span>{item.client}</span><span>{item.opposing}</span><span>{item.matter}</span>
                <Badge tone={item.risk === 'Clear' ? 'success' : item.risk === 'High Risk' ? 'danger' : 'warning'}>{item.risk}</Badge>
                <span>{item.reviewer}</span><span>{item.decision}</span>
                <ActionMenu itemRoutes={{ Approve: '/conflict-check' }} items={['Approve', 'Decline']} onAction={(action) => handleAction(action, item)} />
              </div>
            ))}
          </div>
        ) : (
          <div className="module-grid-view" aria-label="Conflict check grid">
            {!loading && rows.length === 0 && <p className="cases-table-placeholder">No conflict checks found.</p>}
            {rows.map((item) => (
              <article className="module-grid-card" key={item.id}>
                <div className="module-grid-card-head"><strong>{item.id}</strong><ActionMenu itemRoutes={{ Approve: '/conflict-check' }} items={['Approve', 'Decline']} onAction={(action) => handleAction(action, item)} /></div>
                <div className="module-grid-card-meta">
                  <span><b>Client</b>{item.client}</span><span><b>Opposing Party</b>{item.opposing}</span><span><b>Matter</b>{item.matter}</span>
                  <span><b>Risk</b><Badge tone={item.risk === 'Clear' ? 'success' : item.risk === 'High Risk' ? 'danger' : 'warning'}>{item.risk}</Badge></span>
                  <span><b>Reviewer</b>{item.reviewer}</span><span><b>Decision</b>{item.decision}</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </ContentCard>
      {error && <p className="cases-table-placeholder" role="alert">{error}</p>}
    </section>
  )
}

export default ConflictCheck
