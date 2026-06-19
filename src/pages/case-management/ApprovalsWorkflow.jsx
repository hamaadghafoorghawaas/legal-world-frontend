import { AlertTriangle, CheckCheck, CheckCircle2, FileCheck2, Loader2, LockKeyhole, UserCheck } from 'lucide-react'
import { useState } from 'react'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import StatCard from '../../components/StatCard'
import { ActionMenu, Badge, Tabs, Toolbar } from '../../components/UI'

const approvals = [
  { id: 'doc-approval', type: 'Document approval', item: 'Writ petition final draft', owner: 'Sara Malik', status: 'Partner approval', risk: 'High' },
  { id: 'matter-opening', type: 'Matter opening', item: 'Northstar Trading tax notice', owner: 'Managing Partner', status: 'Retainer pending', risk: 'Medium' },
  { id: 'invoice-approval', type: 'Invoice approval', item: 'LW-2026-046', owner: 'Accounts', status: 'Ready to send', risk: 'Medium' },
  { id: 'permission-change', type: 'Permission change', item: 'Billing access for Bilal Noor', owner: 'Admin', status: 'Security review', risk: 'High' },
]

function ApprovalsWorkflow() {
  const [queue, setQueue] = useState(approvals)
  const [approvedItems, setApprovedItems] = useState([])
  const [selectedIds, setSelectedIds] = useState([])
  const [flow, setFlow] = useState('idle')
  const selectedItems = queue.filter((item) => selectedIds.includes(item.id))
  const hasSelection = selectedItems.length > 0
  const hasHighRisk = selectedItems.some((item) => item.risk === 'High')
  const allSelected = queue.length > 0 && selectedIds.length === queue.length

  const toggleAll = () => {
    setSelectedIds(allSelected ? [] : queue.map((item) => item.id))
  }

  const toggleItem = (id) => {
    setSelectedIds((current) => (
      current.includes(id) ? current.filter((itemId) => itemId !== id) : [...current, id]
    ))
  }

  const approveItems = () => {
    setFlow('loading')
    window.setTimeout(() => {
      const approvedNow = queue.filter((item) => selectedIds.includes(item.id))
      setApprovedItems((current) => [
        ...approvedNow.map((item) => ({ ...item, status: 'Approved' })),
        ...current,
      ])
      setQueue((current) => current.filter((item) => !selectedIds.includes(item.id)))
      setSelectedIds([])
      setFlow('success')
    }, 850)
  }

  const approvedCount = approvedItems.length

  return (
    <section className="approvals-page">
      <PageHeader
        backLabel="Back to Cases"
        backTo="/cases"
        eyebrow="Approval workflow"
        title="Approvals & Final Review"
        description="Control document review, final locked copies, filed/signed/court-stamped versions, matter opening approvals, invoices, and permission changes."
        action={(
          <button
            className="primary-button"
            disabled={!hasSelection}
            onClick={() => setFlow('confirm')}
            type="button"
          >
            <CheckCheck size={17} />Approve Selected{hasSelection ? ` (${selectedItems.length})` : ''}
          </button>
        )}
      />
      <section className="stats-grid">
        <StatCard label="Pending Approvals" value={String(queue.length)} detail="Across firm modules" icon={CheckCheck} />
        <StatCard label="Document Reviews" value="11" detail="Before filing/sending" icon={FileCheck2} />
        <StatCard label="Partner Required" value="7" detail="High-risk items" icon={UserCheck} />
        <StatCard label="Locked Finals" value={String(38 + approvedCount)} detail="This month" icon={LockKeyhole} />
      </section>

      <ContentCard title="Approval queue" description="Prepared by -> reviewed by -> approved by -> locked final -> filed/signed/stamped copy.">
        <Tabs tabs={['All', 'Documents', 'Matter Opening', 'Invoices', 'Permissions', 'Client Sharing']} />
        <Toolbar placeholder="Search approval type, document, case, lawyer, or risk..." filters={[{ label: 'Risk', options: ['High', 'Medium', 'Low'] }]} />
        <div className="data-table approval-table">
          <div className="data-row data-head">
            <label className="approval-check"><input checked={allSelected} onChange={toggleAll} type="checkbox" /><span>Select</span></label>
            <span>Type</span><span>Item</span><span>Owner</span><span>Status</span><span>Risk</span><span>Action</span>
          </div>
          {queue.map(({ id, type, item, owner, status, risk }) => (
            <div className={`data-row ${selectedIds.includes(id) ? 'is-selected' : ''}`} key={id}>
              <label className="approval-check"><input checked={selectedIds.includes(id)} onChange={() => toggleItem(id)} type="checkbox" /><span className="sr-only">Select {item}</span></label>
              <strong>{type}</strong><span>{item}</span><span>{owner}</span><span>{status}</span>
              <Badge tone={risk === 'High' ? 'danger' : 'warning'}>{risk}</Badge>
              <ActionMenu items={['Open Review', 'Approve', 'Request Changes', 'Lock Final', 'Reject']} />
            </div>
          ))}
        </div>
      </ContentCard>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal approval-modal" aria-label="Approve selected items" aria-modal="true" role="dialog">
            {flow === 'confirm' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon"><CheckCheck size={21} /></span>
                  <div>
                    <strong>Approve Selected Items?</strong>
                    <p>You are about to approve selected approval items. This action may lock documents, approve matter opening, approve invoices, or update permission changes.</p>
                  </div>
                </div>
                {hasHighRisk && (
                  <div className="approval-risk-warning">
                    <AlertTriangle size={18} />
                    <div>
                      <strong>High Risk Approval Detected</strong>
                      <p>One or more selected items are marked High Risk and may require partner approval.</p>
                    </div>
                  </div>
                )}
                <div className="approval-summary-list">
                  {selectedItems.map((item) => (
                    <div key={item.id}>
                      <strong>{item.item}</strong>
                      <span>{item.type}</span>
                      <Badge tone={item.risk === 'High' ? 'danger' : 'warning'}>{item.risk}</Badge>
                      <small>{item.owner}</small>
                    </div>
                  ))}
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Cancel</button>
                  <button className="primary-button local-action-flow" onClick={approveItems} type="button">Approve Items</button>
                </div>
              </>
            )}
            {flow === 'loading' && (
              <div className="action-modal-heading">
                <span className="action-modal-icon is-loading"><Loader2 size={21} /></span>
                <div>
                  <strong>Approving...</strong>
                  <p>Legal World is approving the selected items.</p>
                </div>
                <div className="action-loading-bar"><span /></div>
              </div>
            )}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span>
                  <div>
                    <strong>Items Approved Successfully</strong>
                    <p>Selected approval items have been approved and moved to the next workflow stage.</p>
                  </div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('approved')} type="button">View Approved Items</button>
                  <button className="primary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Back to Approval Queue</button>
                </div>
              </>
            )}
            {flow === 'approved' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span>
                  <div>
                    <strong>Approved Items</strong>
                    <p>These items have moved out of the pending approval queue.</p>
                  </div>
                </div>
                <div className="approval-summary-list">
                  {approvedItems.map((item) => (
                    <div key={`${item.id}-approved`}>
                      <strong>{item.item}</strong>
                      <span>{item.type}</span>
                      <Badge tone="success">{item.status}</Badge>
                      <small>{item.owner}</small>
                    </div>
                  ))}
                </div>
                <div className="action-modal-actions">
                  <button className="primary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Back to Approval Queue</button>
                </div>
              </>
            )}
            {flow === 'error' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-error"><AlertTriangle size={21} /></span>
                  <div>
                    <strong>Unable to Approve Items</strong>
                    <p>Some selected items could not be approved. Please review permissions, risk level, or try again.</p>
                  </div>
                </div>
                <div className="action-modal-actions">
                  <button className="primary-button local-action-flow" onClick={() => setFlow('confirm')} type="button">Try Again</button>
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Cancel</button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </section>
  )
}

export default ApprovalsWorkflow
