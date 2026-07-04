import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CircleHelp,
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
} from 'lucide-react'
import { Link } from 'react-router-dom'
import ContentCard from '../components/ContentCard'
import PageHeader from '../components/PageHeader'
import { Badge, Toolbar } from '../components/UI'
import {
  addSupportTicketCustomerReply,
  addSupportTicketInternalNote,
  assignSupportTicket,
  closeSupportTicket,
  createSupportTicket,
  fetchSupportAgents,
  fetchSupportDashboard,
  fetchSupportTickets,
  reopenSupportTicket,
} from '../services/supportService'

const statusOptions = ['Open', 'Review', 'Assigned', 'In Progress', 'Waiting Customer', 'Resolved', 'Closed', 'Reopened']
const priorityOptions = ['Low', 'Medium', 'High', 'Urgent']
const categoryOptions = ['Technical', 'Billing', 'AI', 'Account', 'Feature Request', 'Other']
const periodOptions = ['All', 'Today', 'Last 7 Days', 'Last 30 Days', 'Last 90 Days', 'This Month']
const accountTypeOptions = ['Individual Lawyer', 'Law Firm', 'Enterprise', 'Admin User']
const channelOptions = ['Client Portal', 'Admin Portal', 'Email', 'WhatsApp', 'Phone', 'Internal']
const departmentOptions = ['Technical Support', 'Billing Support', 'AI Support', 'Account Support', 'Product Team', 'General Support']
const slaTargetOptions = ['1 Hour', '2 Hours', '4 Hours', '8 Hours', '24 Hours', '48 Hours']
const escalationOptions = ['No Escalation', 'Escalate to Support Manager', 'Escalate to Product Team', 'Escalate to Technical Lead', 'Escalate to Billing Lead']
const notificationOptions = ['No Customer Notification', 'Send Portal Update', 'Send Email Update', 'Send Portal & Email Update']

const initialDashboard = {
  open_tickets: 0,
  assigned_tickets: 0,
  high_priority_tickets: 0,
  closed_today_tickets: 0,
  open_high_priority_count: 0,
  tickets_owned_by_support: 0,
  tickets_needing_response: 0,
  resolved_today_tickets: 0,
}

const supportActions = [
  ['Open Ticket', Eye],
  ['Assign Ticket', UserCheck],
  ['Reply to Customer', Send],
  ['Add Internal Note', Mail],
  ['Change Status', RefreshCw],
  ['Mark Resolved', CheckCircle2],
]

const supportControls = [
  ['Assign Support Agent', 'Send ticket to the right platform team member.'],
  ['Send Reply', 'Respond to the customer with a support update.'],
  ['Escalate Issue', 'Move urgent cases to senior support or engineering.'],
  ['Export Support Report', 'Download support queue and SLA history.'],
]

function getTone(status) {
  if (['Resolved', 'Closed'].includes(status)) return 'success'
  if (status === 'Open' || status === 'Urgent' || status === 'High') return 'danger'
  if (status === 'Review' || status === 'In Progress' || status === 'Waiting Customer') return 'info'
  return 'warning'
}

function formatDateTime(value) {
  if (!value) return '—'
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return '—'
  return parsed.toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function getRequestOptionLabel(ticket) {
  return ticket.requester_name || ticket.requester?.name || ticket.requester || ''
}

function buildFilters(payload = {}) {
  const normalized = {}
  if (payload.search) normalized.search = payload.search
  if (payload.category) normalized.category = payload.category
  if (payload.priority) normalized.priority = payload.priority
  if (payload.status) normalized.status = payload.status
  if (payload.requester) normalized.requester = payload.requester
  if (payload.period && payload.period !== 'All') normalized.period = String(payload.period).toLowerCase().replace(/ /g, '_')
  if (payload.assignee) normalized.assignee = payload.assignee
  return normalized
}

function newCreatePayload() {
  return {
    subject: '',
    category: categoryOptions[0],
    priority: 'Medium',
    status: 'Open',
    channel: 'Client Portal',
    account_type: accountTypeOptions[0],
    assignee_id: '',
    description: '',
    requester_name: '',
  }
}

function newAssignPayload(ticket) {
  return {
    assignee_id: getAssigneeId(ticket),
    department: ticket?.department || departmentOptions[0],
    priority: ticket?.priority || 'Medium',
    status: ticket?.status || 'Open',
    due_date: localDateTimeInputValue(ticket?.due_date),
    sla_target: ticket?.sla_target || '8 Hours',
    escalation: ticket?.escalation || 'No Escalation',
    customer_notification: ticket?.customer_notification || 'No Customer Notification',
    estimated_resolution: localDateTimeInputValue(ticket?.estimated_resolution),
    internal_note: '',
    customer_reply: '',
  }
}

function newNotePayload() {
  return { note: '' }
}

function newStatusPayload(status = 'Resolved') {
  return { status }
}

function localDateTimeInputValue(value) {
  if (!value) return ''
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return ''
  const offset = parsed.getTimezoneOffset()
  const adjusted = new Date(parsed.getTime() - offset * 60 * 1000)
  return adjusted.toISOString().slice(0, 16)
}

function normalizePayload(payload) {
  const clone = { ...payload }
  if (clone.due_date && clone.due_date.trim()) {
    clone.due_date = new Date(clone.due_date).toISOString()
  } else {
    delete clone.due_date
  }
  if (clone.estimated_resolution && clone.estimated_resolution.trim()) {
    clone.estimated_resolution = new Date(clone.estimated_resolution).toISOString()
  } else {
    delete clone.estimated_resolution
  }
  if (!clone.assignee_id) delete clone.assignee_id
  if (!clone.internal_note) delete clone.internal_note
  if (!clone.customer_reply) delete clone.customer_reply
  return clone
}

function compactAssigneeOptions(users) {
  return users
    .map((user) => ({ value: String(user.id), label: `${user.name || user.email} (${user.email})` }))
    .sort((a, b) => a.label.localeCompare(b.label))
}

function buildRequesterOptions(rows) {
  const map = new Map()
  rows.forEach((ticket) => {
    const value = getRequestOptionLabel(ticket)
    if (value) map.set(value, value)
  })
  return ['Unassigned', ...map.keys()]
}

function getAssigneeId(ticket) {
  if (!ticket?.assignee) return ''
  if (typeof ticket.assignee === 'string') return ticket.assignee
  if (typeof ticket.assignee === 'object' && ticket.assignee?.id) return ticket.assignee.id
  return ''
}

function SuperAdminSupportTickets() {
  const [loading, setLoading] = useState(true)
  const [tickets, setTickets] = useState([])
  const [dashboard, setDashboard] = useState(initialDashboard)
  const [search, setSearch] = useState('')
  const [filterValues, setFilterValues] = useState({})
  const [error, setError] = useState('')
  const [flow, setFlow] = useState('idle')
  const [selectedTicket, setSelectedTicket] = useState(null)
  const [toast, setToast] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [assignees, setAssignees] = useState([])
  const [formValues, setFormValues] = useState(newCreatePayload())
  const [actionPayload, setActionPayload] = useState({})
  const [actionMode, setActionMode] = useState('')

  const requesterOptions = buildRequesterOptions(tickets)
  const assigneeOptions = compactAssigneeOptions(assignees)

  useEffect(() => {
    let isStale = false

    async function loadSupportData() {
      setLoading(true)
      try {
        const [dashboardData, ticketData, assigneeData] = await Promise.all([
          fetchSupportDashboard(),
          fetchSupportTickets(buildFilters({
            search,
            category: filterValues.Category,
            priority: filterValues.Priority,
            status: filterValues.Status,
            requester: filterValues.Requester,
            assignee: filterValues.Owner,
            period: filterValues.Period,
          })),
          fetchSupportAgents(),
        ])
        if (isStale) return
        setDashboard(dashboardData || initialDashboard)
        setTickets(ticketData?.items || [])
        setAssignees(assigneeData || [])
        setError('')
      } catch (err) {
        if (isStale) return
        setError(err.message || 'Unable to load support data.')
        setDashboard(initialDashboard)
        setTickets([])
        setAssignees([])
      } finally {
        if (!isStale) setLoading(false)
      }
    }

    loadSupportData()
    return () => {
      isStale = true
    }
  }, [search, filterValues])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 2500)
    return () => window.clearTimeout(timer)
  }, [toast])

  function setStatusMessage(message) {
    setToast(message)
  }

  function openCreateModal() {
    setActionMode('create')
    setActionPayload({})
    setFormValues(newCreatePayload())
    setFlow('confirm')
  }

  function openModal(action, ticket = null) {
    setSelectedTicket(ticket)
    setActionPayload({})
    if (action === 'Assign Ticket') {
      setActionMode('assign')
      setActionPayload(newAssignPayload(ticket))
      setFlow('confirm')
    } else if (action === 'Reply to Customer') {
      setActionMode('reply')
      setActionPayload(newNotePayload())
      setFlow('confirm')
    } else if (action === 'Add Internal Note') {
      setActionMode('internal-note')
      setActionPayload(newNotePayload())
      setFlow('confirm')
    } else if (action === 'Mark Resolved') {
      setActionMode('status')
      setActionPayload(newStatusPayload('Resolved'))
      setFlow('resolve')
    } else if (action === 'Change Status') {
      setActionMode('status')
      setActionPayload(newStatusPayload(ticket?.status || 'Open'))
      setFlow('confirm')
    } else {
      setActionMode('idle')
      setFlow('idle')
    }
  }

  function closeModal() {
    setFlow('idle')
    setActionMode('')
    setSelectedTicket(null)
    setActionPayload({})
    setIsSubmitting(false)
    setFormValues(newCreatePayload())
  }

  async function submitModal() {
    try {
      if (flow === 'confirm' && actionMode === 'create') {
        if (!formValues.subject?.trim()) {
          throw new Error('Subject is required.')
        }
        await createSupportTicket(normalizePayload(formValues))
        setStatusMessage('Ticket created successfully.')
      } else if (flow === 'confirm' && actionMode === 'assign' && selectedTicket) {
        const payload = normalizePayload(actionPayload)
        await assignSupportTicket(selectedTicket.id, payload)
        setStatusMessage(`Ticket ${selectedTicket.ticket_number || selectedTicket.id} assigned successfully.`)
      } else if (flow === 'confirm' && actionMode === 'reply' && selectedTicket) {
        if (!actionPayload.note?.trim()) throw new Error('Customer reply is required.')
        await addSupportTicketCustomerReply(selectedTicket.id, actionPayload)
        setStatusMessage('Customer reply added.')
      } else if (flow === 'confirm' && actionMode === 'internal-note' && selectedTicket) {
        if (!actionPayload.note?.trim()) throw new Error('Note is required.')
        await addSupportTicketInternalNote(selectedTicket.id, actionPayload)
        setStatusMessage('Internal note added.')
      } else if (flow === 'resolve' && selectedTicket) {
        await closeSupportTicket(selectedTicket.id, actionPayload)
        setStatusMessage(`Ticket ${selectedTicket.ticket_number || selectedTicket.id} closed.`)
      } else if (flow === 'confirm' && actionMode === 'status' && selectedTicket) {
        if (!actionPayload.status) {
          throw new Error('Status is required.')
        }
        if (actionPayload.status === 'Closed') {
          await closeSupportTicket(selectedTicket.id, actionPayload)
        } else if (actionPayload.status === 'Open' || actionPayload.status === 'Reopened') {
          await reopenSupportTicket(selectedTicket.id, actionPayload)
        } else {
          await assignSupportTicket(selectedTicket.id, { status: actionPayload.status })
        }
        setStatusMessage('Ticket status updated.')
      } else {
        throw new Error('Invalid support action.')
      }
      setFlow('success')
    } catch (err) {
      setError(err.message || 'Unable to process support action.')
      setFlow('confirm')
      throw err
    }
  }

  async function refreshData() {
    const [dashboardData, ticketData] = await Promise.all([
      fetchSupportDashboard(),
      fetchSupportTickets(buildFilters({
        search,
        category: filterValues.Category,
        priority: filterValues.Priority,
        status: filterValues.Status,
        requester: filterValues.Requester,
        assignee: filterValues.Owner,
        period: filterValues.Period,
      })),
    ])
    setDashboard(dashboardData || initialDashboard)
    setTickets(ticketData?.items || [])
  }

  async function submitAction() {
    if (isSubmitting) return
    setError('')
    setIsSubmitting(true)
    setFlow('saving')
    setLoading(true)
    try {
      await submitModal()
      await refreshData()
    } catch (err) {
      setError(err.message || 'Unable to process support action.')
    } finally {
      setIsSubmitting(false)
      setLoading(false)
    }
  }

  function onFilter(label, value) {
    setFilterValues((current) => ({ ...current, [label]: value }))
  }

  const usageCards = [
    ['Law Firm Requests', `${tickets.filter((item) => item.account_type === 'Law Firm' && item.status === 'Open').length} open`, 'Organization tenants'],
    ['Individual Requests', `${tickets.filter((item) => item.account_type === 'Individual Lawyer' && item.status === 'Open').length} open`, 'Solo lawyers'],
    ['Billing Issues', `${tickets.filter((item) => item.category === 'Billing').length} active`, 'Payments and invoices'],
    ['Technical Issues', `${tickets.filter((item) => item.category === 'Technical').length} active`, 'Uploads, AI, login'],
  ]

  const ticketStats = [
    ['Open Tickets', dashboard.open_tickets, 'Customer help queue', '1', 'blue', LifeBuoy],
    ['Assigned Tickets', dashboard.assigned_tickets, 'Owned by support', '2', 'purple', UserCheck],
    ['High Priority', dashboard.high_priority_tickets, 'Need escalation', '3', 'orange', AlertTriangle],
    ['Closed Today', dashboard.closed_today_tickets, 'Closed this period', '4', 'teal', CheckCircle2],
  ]

  const responseRows = [
    ['High Priority In Open', dashboard.open_high_priority_count, 'Target open', 'Review'],
    ['Tickets Owned by Support', dashboard.tickets_owned_by_support, 'Assigned queue', 'Good'],
    ['Tickets Needing Response', dashboard.tickets_needing_response, 'Response pending', dashboard.tickets_needing_response > 50 ? 'Urgent' : 'On Track'],
    ['Resolved Today', dashboard.resolved_today_tickets, 'Today', dashboard.resolved_today_tickets ? 'On Track' : 'Open'],
  ]

  return (
    <section className="super-admin-support-page super-admin-page" aria-label="Super Admin Support Tickets">
      <PageHeader
        backLabel="Back to Super Admin"
        backTo="/super-admin"
        eyebrow="Support Management"
        title="Support Tickets"
        description="Manage customer tickets, assignments, replies, escalation, SLA tracking, and support history."
        action={<button className="primary-button local-action-flow" onClick={openCreateModal} type="button"><Plus size={17} />Create Ticket</button>}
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
        {usageCards.map(([label, value, detail]) => (
          <article className="super-admin-usage-card" key={label}>
            <span><LifeBuoy size={18} /></span>
            <div>
              <p>{label}</p>
              <strong>{value}</strong>
              <small>{detail}</small>
            </div>
          </article>
        ))}
      </section>

      <ContentCard title="Ticket Queue" description="Support tickets, priority, category, and status.">
        <Toolbar
          placeholder="Search ticket, customer, subject..."
          searchValue={search}
          onSearchChange={setSearch}
          filters={[
            { label: 'Category', options: categoryOptions },
            { label: 'Priority', options: priorityOptions },
            { label: 'Status', options: statusOptions },
            { label: 'Period', options: periodOptions },
            { label: 'Owner', options: ['Unassigned', ...assigneeOptions.map((item) => item.label)] },
            { label: 'Requester', options: requesterOptions },
          ]}
          filterValues={filterValues}
          onFilterChange={onFilter}
          actions={<button className="secondary-button local-action-flow" onClick={() => setStatusMessage('Support filters applied.')} type="button"><UserCheck size={16} />Support Filters</button>}
        />
        <div className="data-table super-admin-support-table" aria-label="Support tickets table">
          <div className="data-row data-head"><span>Ticket</span><span>Subject</span><span>Category</span><span>Priority</span><span>Status</span><span>Action</span></div>
          {!loading && tickets.length === 0 && (
            <div className="data-row">
              <strong>{error ? `Error: ${error}` : 'No tickets match your filters.'}</strong>
              <span />
              <span />
              <span />
              <span />
              <span />
            </div>
          )}
          {loading && (
            <div className="data-row">
              <span>Loading...</span>
              <span />
              <span />
              <span />
              <span />
              <span />
            </div>
          )}
          {!loading && tickets.map((ticket) => (
            <div className="data-row" key={ticket.id}>
              <strong>{ticket.ticket_number || ticket.id}</strong>
              <span>{ticket.subject}</span>
              <span>{ticket.category}</span>
              <Badge tone={getTone(ticket.priority)}>{ticket.priority}</Badge>
              <Badge tone={getTone(ticket.status)}>{ticket.status}</Badge>
              <div className="super-admin-row-actions">
                {supportActions.map(([action, Icon]) => (
              <button aria-label={`${action} ${ticket.ticket_number || ticket.id}`} key={action} onClick={() => openModal(action, ticket)} type="button">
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
                {supportControls.map(([title, detail]) => (
              <button className="local-action-flow" key={title} onClick={() => setStatusMessage(`${title} is handled from ticket actions.`)} type="button">
                <ShieldAlert size={18} />
                <span><strong>{title}</strong><small>{detail}</small></span>
              </button>
            ))}
          </div>
        </ContentCard>
      </section>

      <div className="client-sticky-footer">
        <Link className="secondary-button" to="/super-admin"><ArrowLeft size={16} />Back</Link>
        <button className="secondary-button local-action-flow" onClick={() => setStatusMessage('Export not connected yet.')} type="button"><Download size={16} />Export Tickets</button>
        <button className="primary-button local-action-flow" onClick={openCreateModal} type="button"><Plus size={16} />Create Ticket</button>
      </div>

      {toast && <div className="action-toast" role="status">{toast}</div>}

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Support ticket action" aria-modal="true" role="dialog">
            {flow === 'saving' && (
              <div className="action-modal-heading">
                <span className="action-modal-icon is-loading"><Loader2 size={21} /></span>
                <div><strong>Processing...</strong><p>Please wait while Legal World updates this support ticket.</p></div>
                <div className="action-loading-bar"><span /></div>
              </div>
            )}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span>
                  <div><strong>Action Completed</strong><p>The selected support action has been completed and logged.</p></div>
                </div>
                <div className="action-modal-actions">
                  <button className="primary-button local-action-flow" onClick={closeModal} type="button">Close</button>
                </div>
              </>
            )}
            {flow !== 'saving' && flow !== 'success' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon"><CircleHelp size={21} /></span>
                  <div>
                    <strong>
                      {actionMode === 'create' ? 'Create Ticket'
                        : actionMode === 'assign' ? 'Assign Ticket'
                          : actionMode === 'reply' ? 'Reply to Customer'
                            : actionMode === 'internal-note' ? 'Add Internal Note'
                              : actionMode === 'status' ? 'Update Status'
                                : 'Support Action'}
                    </strong>
                    <p>
                      {selectedTicket ? `${selectedTicket.ticket_number || selectedTicket.id}` : ''}
                    </p>
                  </div>
                </div>

                {actionMode === 'create' && (
                  <form onSubmit={(event) => { event.preventDefault(); submitAction() }} className="case-form-grid">
                    <label><span>Subject</span><input required value={formValues.subject} onChange={(event) => setFormValues((current) => ({ ...current, subject: event.target.value }))} /></label>
                    <label><span>Category</span><select value={formValues.category} onChange={(event) => setFormValues((current) => ({ ...current, category: event.target.value }))}>
                      {categoryOptions.map((item) => <option key={item}>{item}</option>)}
                    </select></label>
                    <label><span>Priority</span><select value={formValues.priority} onChange={(event) => setFormValues((current) => ({ ...current, priority: event.target.value }))}>
                      {priorityOptions.map((item) => <option key={item}>{item}</option>)}
                    </select></label>
                    <label><span>Status</span><select value={formValues.status} onChange={(event) => setFormValues((current) => ({ ...current, status: event.target.value }))}>
                      {statusOptions.map((item) => <option key={item}>{item}</option>)}
                    </select></label>
                    <label><span>Channel</span><select value={formValues.channel} onChange={(event) => setFormValues((current) => ({ ...current, channel: event.target.value }))}>
                      {channelOptions.map((item) => <option key={item}>{item}</option>)}
                    </select></label>
                    <label><span>Account Type</span><select value={formValues.account_type} onChange={(event) => setFormValues((current) => ({ ...current, account_type: event.target.value }))}>
                      {accountTypeOptions.map((item) => <option key={item}>{item}</option>)}
                    </select></label>
                    <label><span>Assignee</span><select value={formValues.assignee_id || ''} onChange={(event) => setFormValues((current) => ({ ...current, assignee_id: event.target.value || '' }))}>
                      <option value="">Unassigned</option>
                      {assigneeOptions.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
                    </select></label>
                    <label><span>Requester Name</span><input value={formValues.requester_name} onChange={(event) => setFormValues((current) => ({ ...current, requester_name: event.target.value }))} /></label>
                    <label className="case-wide"><span>Description</span><textarea rows={3} value={formValues.description} onChange={(event) => setFormValues((current) => ({ ...current, description: event.target.value }))} /></label>
                  </form>
                )}

                {actionMode === 'assign' && selectedTicket && (
                  <form onSubmit={(event) => { event.preventDefault(); submitAction() }}>
                    <div className="data-table">
                      <div className="data-row data-head">
                        <span>Ticket</span><span>Subject</span><span>Category</span><span>Channel</span><span>Requester</span><span>Account Type</span>
                      </div>
                      <div className="data-row">
                        <strong>{selectedTicket.ticket_number || selectedTicket.id}</strong>
                        <span>{selectedTicket.subject}</span>
                        <span>{selectedTicket.category}</span>
                        <span>{selectedTicket.channel}</span>
                        <span>{getRequestOptionLabel(selectedTicket)}</span>
                        <span>{selectedTicket.account_type}</span>
                      </div>
                    </div>
                    <div className="form-grid">
                      <label><span>Assignee</span><select value={actionPayload.assignee_id || ''} onChange={(event) => setActionPayload((current) => ({ ...current, assignee_id: event.target.value || '' }))}>
                        <option value="">Unassigned</option>
                        {assigneeOptions.map((item) => <option value={item.value} key={item.value}>{item.label}</option>)}
                      </select></label>
                      <label><span>Department</span><select value={actionPayload.department} onChange={(event) => setActionPayload((current) => ({ ...current, department: event.target.value }))}>
                        {departmentOptions.map((item) => <option key={item}>{item}</option>)}
                      </select></label>
                      <label><span>Priority</span><select value={actionPayload.priority} onChange={(event) => setActionPayload((current) => ({ ...current, priority: event.target.value }))}>
                        {priorityOptions.map((item) => <option key={item}>{item}</option>)}
                      </select></label>
                      <label><span>Status</span><select value={actionPayload.status} onChange={(event) => setActionPayload((current) => ({ ...current, status: event.target.value }))}>
                        {statusOptions.map((item) => <option key={item}>{item}</option>)}
                      </select></label>
                      <label><span>Due Date</span><input type="datetime-local" value={actionPayload.due_date} onChange={(event) => setActionPayload((current) => ({ ...current, due_date: event.target.value }))} /></label>
                      <label><span>SLA Target</span><select value={actionPayload.sla_target} onChange={(event) => setActionPayload((current) => ({ ...current, sla_target: event.target.value }))}>
                        {slaTargetOptions.map((item) => <option key={item}>{item}</option>)}
                      </select></label>
                      <label><span>Escalation</span><select value={actionPayload.escalation} onChange={(event) => setActionPayload((current) => ({ ...current, escalation: event.target.value }))}>
                        {escalationOptions.map((item) => <option key={item}>{item}</option>)}
                      </select></label>
                      <label><span>Customer Notification</span><select value={actionPayload.customer_notification} onChange={(event) => setActionPayload((current) => ({ ...current, customer_notification: event.target.value }))}>
                        {notificationOptions.map((item) => <option key={item}>{item}</option>)}
                      </select></label>
                      <label><span>Estimated Resolution</span><input type="datetime-local" value={actionPayload.estimated_resolution} onChange={(event) => setActionPayload((current) => ({ ...current, estimated_resolution: event.target.value }))} /></label>
                    </div>
                    <label><span>Internal Note</span><textarea rows={2} value={actionPayload.internal_note} onChange={(event) => setActionPayload((current) => ({ ...current, internal_note: event.target.value }))} /></label>
                    <label><span>Customer Reply</span><textarea rows={2} value={actionPayload.customer_reply} onChange={(event) => setActionPayload((current) => ({ ...current, customer_reply: event.target.value }))} /></label>
                  </form>
                )}

                {(actionMode === 'reply' || actionMode === 'internal-note') && (
                  <div>
                    <label>
                      <span>{actionMode === 'reply' ? 'Customer Reply' : 'Internal Note'}</span>
                      <textarea
                        rows={4}
                        value={actionPayload.note}
                        onChange={(event) => setActionPayload((current) => ({ ...current, note: event.target.value }))}
                        required
                      />
                    </label>
                  </div>
                )}

                {actionMode === 'status' && (
                  <label>
                    <span>New Status</span>
                    <select value={actionPayload.status} onChange={(event) => setActionPayload((current) => ({ ...current, status: event.target.value }))}>
                      {statusOptions.map((item) => <option key={item}>{item}</option>)}
                    </select>
                  </label>
                )}

                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={closeModal} type="button">Cancel</button>
                  <button className="primary-button local-action-flow" onClick={submitAction} type="button" disabled={isSubmitting}>
                    {flow === 'resolve' ? 'Mark Resolved' : actionMode === 'create' ? 'Create Ticket' : actionMode === 'assign' ? 'Assign Ticket' : actionMode === 'reply' ? 'Send Reply' : actionMode === 'internal-note' ? 'Add Note' : actionMode === 'status' ? 'Update Status' : 'Continue'}
                  </button>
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
