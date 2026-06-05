import { useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CircleHelp,
  Clock3,
  Download,
  Eye,
  LifeBuoy,
  Loader2,
  Mail,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  UserCheck,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import ContentCard from '../components/ContentCard'
import PageHeader from '../components/PageHeader'
import { Badge, Toolbar } from '../components/UI'

const ticketStats = [
  ['Open Tickets', '23', 'Customer help queue', '12%', 'blue', LifeBuoy],
  ['High Priority', '7', 'Need escalation', '8%', 'orange', AlertTriangle],
  ['Resolved Today', '18', 'Closed by support', '5%', 'teal', CheckCircle2],
  ['Avg Response', '14 min', 'First reply time', '7%', 'purple', Clock3],
]

const ticketUsage = [
  ['Law Firm Requests', '16 open', 'Organization tenants', Users],
  ['Individual Requests', '7 open', 'Solo lawyers', UserCheck],
  ['Billing Issues', '9 active', 'Payments and invoices', Mail],
  ['Technical Issues', '11 active', 'Uploads, AI, login', ShieldAlert],
]

const tickets = [
  ['SUP-2041', 'Invoice export issue', 'Ahmad & Associates', 'Billing', 'High', 'Open', 'Sara Malik', '12 min ago'],
  ['SUP-2042', 'AI token top-up request', 'Hamaad Legal Practice', 'Subscription', 'Medium', 'Review', 'Omar Raza', '25 min ago'],
  ['SUP-2043', 'Document upload slow', 'Karachi Corporate Counsel', 'Storage', 'Medium', 'Planned', 'Hina Shah', '41 min ago'],
  ['SUP-2044', 'Unable to invite client', 'Adv. Ayesha Noor', 'Client Portal', 'High', 'Open', 'Unassigned', '1 hour ago'],
  ['SUP-2045', 'Password reset request', 'Islamabad Legal Chamber', 'Access', 'Low', 'Resolved', 'Bilal Noor', 'Today'],
]

const responseRows = [
  ['First Response SLA', '14 min', 'Target 30 min', 'On Track'],
  ['Resolution SLA', '4.8 hours', 'Target 8 hours', 'On Track'],
  ['Escalation Queue', '7 tickets', 'High priority', 'Review'],
  ['Customer Satisfaction', '94%', 'Last 30 days', 'Good'],
]

const supportActions = [
  ['Open Ticket', Eye],
  ['Assign Ticket', UserCheck],
  ['Reply to Customer', Send],
  ['Escalate Ticket', AlertTriangle],
  ['Change Status', RefreshCw],
  ['Mark Resolved', CheckCircle2],
  ['Send Email Update', Mail],
  ['Export Ticket', Download],
]

const supportControls = [
  ['Assign Support Agent', 'Send ticket to the right platform team member.', UserCheck],
  ['Send Reply', 'Respond to the customer with a support update.', Send],
  ['Escalate Issue', 'Move urgent cases to senior support or engineering.', AlertTriangle],
  ['Export Support Report', 'Download support queue and SLA history.', Download],
]

function getTone(status) {
  if (status === 'Resolved' || status === 'On Track' || status === 'Good') return 'success'
  if (status === 'Open' || status === 'High') return 'danger'
  if (status === 'Review' || status === 'Planned') return 'info'
  return 'warning'
}

function SuperAdminSupportTickets() {
  const [flow, setFlow] = useState('idle')
  const [selectedAction, setSelectedAction] = useState('')
  const [selectedTicket, setSelectedTicket] = useState('')

  function openFlow(action, ticket = 'SUP-2041') {
    setSelectedAction(action)
    setSelectedTicket(ticket)
    setFlow('confirm')
  }

  function processAction() {
    setFlow('saving')
    window.setTimeout(() => setFlow('success'), 650)
  }

  return (
    <section className="super-admin-support-page super-admin-page" aria-label="Super Admin Support Tickets">
      <PageHeader
        backLabel="Back to Super Admin"
        backTo="/super-admin"
        eyebrow="Support Management"
        title="Support Tickets"
        description="Manage customer tickets, assignments, replies, escalation, SLA tracking, and support history."
        action={<button className="primary-button local-action-flow" onClick={() => openFlow('Create Ticket', 'New Ticket')} type="button"><Plus size={17} />Create Ticket</button>}
      />

      <section className="cases-stat-grid" aria-label="Support ticket summary">
        {ticketStats.map(([label, value, detail, trend, tone, Icon]) => (
          <article className={`cases-stat cases-stat-${tone}`} key={label}>
            <div className="cases-stat-icon"><Icon size={25} /></div>
            <span className="cases-stat-trend">+ {trend}</span>
            <p>{label}</p>
            <strong>{value}</strong>
            <small>{detail}</small>
            <Icon className="cases-stat-watermark" size={92} strokeWidth={1.1} />
          </article>
        ))}
      </section>

      <section className="super-admin-usage-grid" aria-label="Support categories">
        {ticketUsage.map(([label, value, detail, Icon]) => (
          <article className="super-admin-usage-card" key={label}>
            <span><Icon size={18} /></span>
            <div>
              <p>{label}</p>
              <strong>{value}</strong>
              <small>{detail}</small>
            </div>
          </article>
        ))}
      </section>

      <ContentCard title="Ticket Queue" description="Support tickets, priority, owner, and current status.">
        <Toolbar
          placeholder="Search ticket, customer, issue, owner..."
          filters={[
            { label: 'Area', options: ['Billing', 'Subscription', 'Storage', 'Client Portal', 'Access'] },
            { label: 'Priority', options: ['High', 'Medium', 'Low'] },
            { label: 'Status', options: ['Open', 'Review', 'Planned', 'Resolved'] },
            { label: 'Owner', options: ['Sara Malik', 'Omar Raza', 'Hina Shah', 'Bilal Noor', 'Unassigned'] },
          ]}
          actions={<button className="secondary-button local-action-flow" onClick={() => openFlow('Export Tickets', 'All Tickets')} type="button"><Download size={16} />Export Tickets</button>}
        />
        <div className="data-table super-admin-support-table" aria-label="Support tickets table">
          <div className="data-row data-head"><span>Ticket</span><span>Subject</span><span>Customer</span><span>Area</span><span>Priority</span><span>Status</span><span>Owner</span><span>Updated</span><span>Action</span></div>
          {tickets.map(([ticket, subject, customer, area, priority, status, owner, updated]) => (
            <div className="data-row" key={ticket}>
              <strong>{ticket}</strong>
              <span>{subject}</span>
              <span>{customer}</span>
              <span>{area}</span>
              <Badge tone={getTone(priority)}>{priority}</Badge>
              <Badge tone={getTone(status)}>{status}</Badge>
              <span>{owner}</span>
              <span>{updated}</span>
              <div className="super-admin-row-actions">
                {supportActions.map(([action, Icon]) => (
                  <button aria-label={`${action} ${ticket}`} key={action} onClick={() => openFlow(action, ticket)} type="button">
                    <Icon size={15} />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </ContentCard>

      <section className="super-admin-grid">
        <ContentCard title="SLA Snapshot" description="Response and resolution health.">
          <div className="data-table super-admin-sla-table" aria-label="Support SLA table">
            <div className="data-row data-head"><span>Metric</span><span>Current</span><span>Target</span><span>Status</span></div>
            {responseRows.map(([metric, current, target, status]) => (
              <div className="data-row" key={metric}>
                <strong>{metric}</strong>
                <span>{current}</span>
                <span>{target}</span>
                <Badge tone={getTone(status)}>{status}</Badge>
              </div>
            ))}
          </div>
        </ContentCard>

        <ContentCard title="Support Controls" description="Common support team actions.">
          <div className="super-admin-role-grid">
            {supportControls.map(([title, detail, Icon]) => (
              <button className="local-action-flow" key={title} onClick={() => openFlow(title, 'Support Queue')} type="button">
                <Icon size={18} />
                <span><strong>{title}</strong><small>{detail}</small></span>
              </button>
            ))}
          </div>
        </ContentCard>
      </section>

      <div className="client-sticky-footer">
        <Link className="secondary-button" to="/super-admin"><ArrowLeft size={16} />Back</Link>
        <button className="secondary-button local-action-flow" onClick={() => openFlow('Export Tickets', 'All Tickets')} type="button"><Download size={16} />Export Tickets</button>
        <button className="primary-button local-action-flow" onClick={() => openFlow('Create Ticket', 'New Ticket')} type="button"><Plus size={16} />Create Ticket</button>
      </div>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Support ticket action" aria-modal="true" role="dialog">
            {flow === 'confirm' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon"><CircleHelp size={21} /></span>
                  <div>
                    <strong>{selectedAction}?</strong>
                    <p>Please confirm this support ticket action for {selectedTicket}.</p>
                  </div>
                </div>
                {(selectedAction === 'Escalate Ticket' || selectedAction === 'Mark Resolved') && (
                  <div className="action-warning-box"><AlertTriangle size={17} />This action may update customer communication, support ownership, or ticket audit history.</div>
                )}
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Cancel</button>
                  <button className="primary-button local-action-flow" onClick={processAction} type="button">Continue</button>
                </div>
              </>
            )}
            {flow === 'saving' && (
              <div className="action-modal-heading">
                <span className="action-modal-icon is-loading"><Loader2 size={21} /></span>
                <div><strong>Processing...</strong><p>Please wait while Legal World updates this support ticket action.</p></div>
                <div className="action-loading-bar"><span /></div>
              </div>
            )}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span>
                  <div><strong>Action Completed Successfully</strong><p>The selected support action has been completed and logged.</p></div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Back to Tickets</button>
                  <button className="primary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Open Ticket</button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </section>
  )
}

export default SuperAdminSupportTickets
