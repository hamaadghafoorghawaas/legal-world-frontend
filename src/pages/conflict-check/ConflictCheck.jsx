import { AlertTriangle, CheckCircle2, Eye, ScanSearch, ShieldAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import { Badge, Toolbar } from '../../components/UI'
import { isFirmWorkspace } from '../../data/workspaceAccess'
import { fetchConflictChecks, fetchConflictDashboard } from '../../services/conflictCheckService'
import { decisionLabel, resultLabel, resultTone, toList } from './conflictCheckUtils'

const statsFallback = [
  ['Checks', '0', 'All checks', 'blue'],
  ['No matches', '0', 'No match found', 'green'],
  ['Review', '0', 'Possible match', 'purple'],
  ['Priority review', '0', 'Current client match', 'orange'],
]

const statIcons = {
  Checks: ScanSearch,
  'No matches': CheckCircle2,
  Review: AlertTriangle,
  'Priority review': ShieldAlert,
}

function ConflictCheck() {
  const location = useLocation()
  const returnTo = location.state?.from || '/dashboard'
  const returnLabel = location.state?.fromLabel || 'Back to Dashboard'
  const firmWorkspace = isFirmWorkspace()
  const [checks, setChecks] = useState([])
  const [stats, setStats] = useState(statsFallback)
  const [loading, setLoading] = useState(true)
  const [searchValue, setSearchValue] = useState('')
  const [filterValues, setFilterValues] = useState({})
  const [error, setError] = useState('')
  const resultFilter = filterValues.Result
  const matterTypeFilter = filterValues['Matter type']
  const decisionFilter = filterValues.Decision

  useEffect(() => {
    fetchConflictDashboard()
      .then((summary) => {
        if (summary && typeof summary === 'object') {
          setStats([
            ['Checks', String(summary.total ?? summary.checks ?? 0), 'All checks', 'blue'],
            ['No matches', String(summary.no_match ?? summary.no_matches ?? 0), 'No match found', 'green'],
            ['Review', String(summary.review_match ?? summary.review ?? 0), 'Possible match', 'purple'],
            ['Priority review', String(summary.priority_review ?? summary.high_risk ?? 0), 'Current client match', 'orange'],
          ])
        }
      })
      .catch((err) => setError(err.message || 'Unable to load conflict summary.'))
  }, [])

  useEffect(() => {
    let active = true
    fetchConflictChecks({
      search: searchValue || undefined,
      result: resultFilter || undefined,
      matter_type: matterTypeFilter || undefined,
      decision: decisionFilter || undefined,
    })
      .then((rows) => {
        if (active) setChecks(Array.isArray(rows) ? rows : [])
      })
      .catch((err) => {
        if (active) {
          setError(err.message || 'Unable to load conflict checks.')
          setChecks([])
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [searchValue, resultFilter, matterTypeFilter, decisionFilter])

  const rows = checks.map((item) => ({
      databaseId: item.id,
      id: item.check_id || `CC-${item.id}`,
      client: item.client_name || '--',
      opposing: (toList(item.opposing_parties).length ? toList(item.opposing_parties) : toList(item.opposing_party)).flatMap((party) => toList(party)).join(', ') || '--',
      matter: item.matter_type || '--',
      result: resultLabel(item),
      reviewer: item.reviewer?.name || item.created_by?.name || '--',
      decision: decisionLabel(item.decision),
    }))

  return (
    <section className="conflict-page" aria-label="Conflict Check workspace">
      <PageHeader
        backLabel={returnLabel}
        backTo={returnTo}
        eyebrow="Conflict Check"
        title="Conflict Check"
        description="Check parties before accepting a client or case."
        action={<Link className="primary-button" to="/conflict-check/run"><ScanSearch size={17} />Run Check</Link>}
      />

      <section className="cases-stat-grid" aria-label="Conflict check summary">
        {stats.map(([label, value, detail, tone]) => {
          const Icon = statIcons[label] || ScanSearch
          return <article className={`cases-stat cases-stat-${tone}`} key={label}>
            <span className="cases-stat-icon" aria-hidden="true"><Icon size={21} /></span>
            <p>{label}</p>
            <strong>{value}</strong>
            <small>{detail}</small>
            <Icon aria-hidden="true" className="cases-stat-watermark" size={66} strokeWidth={1.7} />
          </article>
        })}
      </section>

      <ContentCard title="Conflict Register" description="Review previous checks and decisions.">
        <Toolbar
          placeholder="Search client, opposing party or reference..."
          filters={[
            { label: 'Result', options: ['No matches', 'Review match', 'Priority review'] },
            { label: 'Matter type', options: ['Civil', 'Criminal', 'Corporate', 'Family', 'Property'] },
            { label: 'Decision', options: ['Proceed', 'Needs review', 'Decline'] },
          ]}
          searchValue={searchValue}
          onSearchChange={setSearchValue}
          filterValues={filterValues}
          onFilterChange={(label, value) => setFilterValues((current) => ({ ...current, [label]: value }))}
        />
        <div className={`data-table conflict-table ${firmWorkspace ? 'is-firm' : 'is-individual'}`} aria-label="Conflict register table">
          <div className="data-row data-head">
            <span>Check ID</span><span>Client</span><span>Opposing Party</span><span>Matter</span><span>Result</span>{firmWorkspace && <span>Reviewer</span>}<span>Decision</span><span>Action</span>
          </div>
          {loading && <p className="cases-table-placeholder">Loading conflict checks...</p>}
          {!loading && rows.length === 0 && <p className="cases-table-placeholder">No conflict checks found.</p>}
          {!loading && rows.map((item) => (
            <div className="data-row" key={item.id}>
              <strong><Link className="conflict-check-id-link" to={`/conflict-check/${item.databaseId}`}>{item.id}</Link></strong>
              <span>{item.client}</span>
              <span>{item.opposing}</span>
              <span>{item.matter}</span>
              <Badge tone={resultTone(item.result)}>{item.result}</Badge>
              {firmWorkspace && <span>{item.reviewer}</span>}
              <span>{item.decision}</span>
              <Link aria-label={`View ${item.id}`} className="conflict-view-link" to={`/conflict-check/${item.databaseId}`}><Eye size={15} />View</Link>
            </div>
          ))}
        </div>
      </ContentCard>
      {error && <p className="cases-table-placeholder" role="alert">{error}</p>}
    </section>
  )
}

export default ConflictCheck
