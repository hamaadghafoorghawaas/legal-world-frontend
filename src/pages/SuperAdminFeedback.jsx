import { useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CircleHelp,
  Download,
  Eye,
  FileUp,
  Loader2,
  MessageSquareText,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Tags,
  UserCheck,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import ContentCard from '../components/ContentCard'
import PageHeader from '../components/PageHeader'
import FeedbackAttachments from '../components/FeedbackAttachments'
import './myFeedback.css'
import AccessibleModal from '../components/AccessibleModal'
import { Badge, Toolbar } from '../components/UI'
import { fetchAdminFeedback, fetchAdminFeedbackDetail, sendAdminFeedbackReply } from '../services/feedbackService'
import { formatDateTime } from '../utils/datePreferences'

const feedbackStats = [
  ['Total Feedback', '186', 'Submitted items', '12%', 'blue', MessageSquareText],
  ['Open Items', '42', 'Need product review', '8%', 'orange', AlertTriangle],
  ['Feature Requests', '71', 'Roadmap ideas', '5%', 'purple', Sparkles],
  ['Resolved Items', '94', 'Completed responses', '7%', 'teal', CheckCircle2],
]

const feedbackUsage = [
  ['Bug Reports', '38 open', 'Issues from customers', AlertTriangle],
  ['Feature Requests', '24 open', 'Product improvements', Sparkles],
  ['With Attachments', '57 items', 'Screenshots and files', FileUp],
  ['Assigned Items', '29 active', 'Owned by team', UserCheck],
]

const feedbackRows = [
  ['FB-1021', 'Invoice layout issue', 'Ahmad & Associates', 'Billing', 'Bug', 'High', 'Open', '2 files'],
  ['FB-1022', 'Add Urdu template option', 'Hamaad Legal Practice', 'Documents', 'Feature', 'Medium', 'Review', '1 file'],
  ['FB-1023', 'Calendar reminder timing', 'Adv. Ayesha Noor', 'Hearings', 'Improvement', 'Medium', 'Planned', 'No files'],
  ['FB-1024', 'AI answer export formatting', 'Karachi Corporate Counsel', 'Ask Lex AI', 'Bug', 'High', 'Open', '3 files'],
  ['FB-1025', 'Client portal access notes', 'Islamabad Legal Chamber', 'Client Portal', 'Improvement', 'Low', 'Resolved', 'No files'],
]

const roadmapRows = [
  ['Urdu legal templates', 'Documents', 'Feature', 'Planned'],
  ['Invoice PDF alignment', 'Billing', 'Bug', 'In Progress'],
  ['Court reminder controls', 'Hearings', 'Improvement', 'Review'],
  ['AI export options', 'Ask Lex AI', 'Feature', 'Planned'],
]

const feedbackActions = [
  ['Open Feedback', Eye],
  ['Assign Owner', UserCheck],
  ['Send Response', Send],
  ['Change Status', RefreshCw],
  ['Tag Feedback', Tags],
  ['View Attachments', FileUp],
  ['Mark Resolved', CheckCircle2],
  ['Export Feedback', Download],
]

const feedbackControls = [
  ['Assign Owner', 'Send feedback to the right product or support owner.', UserCheck],
  ['Send Response', 'Reply to the customer with a clear update.', Send],
  ['Tag Feedback', 'Organize by module, priority, type, or roadmap area.', Tags],
  ['Export Feedback', 'Download feedback data for product review.', Download],
]

function getTone(value) {
  if (value === 'Resolved' || value === 'In Progress') return 'success'
  if (value === 'Open' || value === 'High') return 'danger'
  if (value === 'Review' || value === 'Planned') return 'info'
  return 'warning'
}

function SuperAdminFeedback() {
  const [flow, setFlow] = useState('idle')
  const [selectedAction, setSelectedAction] = useState('')
  const [selectedFeedback, setSelectedFeedback] = useState('')
  const [feedbackItems, setFeedbackItems] = useState([])
  const [conversationItem, setConversationItem] = useState(null)
  const [reply, setReply] = useState('')
  const [replyError, setReplyError] = useState('')
  const [sendingReply, setSendingReply] = useState(false)
  const replyRunning = useRef(false)

  useEffect(() => {
    let active = true
    fetchAdminFeedback().then((data) => {
      const items = Array.isArray(data) ? data : data.results || []
      if (active) setFeedbackItems(items)
    }).catch(() => {})
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!conversationItem) return undefined
    let active = true
    const loadConversation = async () => {
      try {
        const detail = await fetchAdminFeedbackDetail(conversationItem.id)
        if (!active) return
        setConversationItem((current) => current?.id === detail.id ? { ...current, ...detail } : current)
        setFeedbackItems((items) => items.map((item) => item.id === detail.id ? { ...item, ...detail } : item))
      } catch (error) {
        if (active) setReplyError(error.message || 'Unable to load the conversation.')
      }
    }
    loadConversation()
    const refreshTimer = window.setInterval(loadConversation, 10000)
    return () => { active = false; window.clearInterval(refreshTimer) }
  }, [conversationItem?.id])

  async function submitAdminReply(event) {
    event.preventDefault()
    if (!conversationItem || !reply.trim() || replyRunning.current) return
    // A state update is too late for a second click in the same instant; this ref is not.
    replyRunning.current = true
    setSendingReply(true)
    setReplyError('')
    try {
      const activity = await sendAdminFeedbackReply(conversationItem.id, reply.trim())
      setConversationItem((current) => ({ ...current, activities: [...(current.activities || []), activity] }))
      setFeedbackItems((items) => items.map((item) => item.id === conversationItem.id ? { ...item, activities: [...(item.activities || []), activity] } : item))
      setReply('')
    } catch (error) {
      setReplyError(error.message || 'Unable to send the reply.')
    } finally {
      replyRunning.current = false
      setSendingReply(false)
    }
  }

  function openFlow(action, feedback = 'FB-1021') {
    setSelectedAction(action)
    setSelectedFeedback(feedback)
    setFlow('confirm')
  }

  function processAction() {
    setFlow('saving')
    window.setTimeout(() => setFlow('success'), 650)
  }

  return (
    <section className="super-admin-feedback-page super-admin-page" aria-label="Super Admin Feedback">
      <PageHeader
        backLabel="Back to Super Admin"
        backTo="/super-admin"
        eyebrow="Product Feedback"
        title="Feedback"
        description="Manage customer feedback, bug reports, feature requests, attachments, assignments, and response status."
        action={<button className="primary-button local-action-flow" onClick={() => openFlow('Create Feedback', 'New Feedback')} type="button"><Plus size={17} />Create Feedback</button>}
      />

      <section className="cases-stat-grid" aria-label="Feedback summary">
        {feedbackStats.map(([label, value, detail, trend, tone, Icon]) => (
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

      <section className="super-admin-usage-grid" aria-label="Feedback categories">
        {feedbackUsage.map(([label, value, detail, Icon]) => (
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

      <ContentCard title="Feedback Queue" description="Submitted items, customer, module, type, priority, status, and attachments.">
        <Toolbar
          placeholder="Search feedback, customer, module, type..."
          filters={[
            { label: 'Module', options: ['Billing', 'Documents', 'Hearings', 'Ask Lex AI', 'Client Portal'] },
            { label: 'Type', options: ['Bug', 'Feature request', 'Workflow improvement', 'Support question', 'Other'] },
            { label: 'Priority', options: ['High', 'Medium', 'Low'] },
            { label: 'Status', options: ['Open', 'Review', 'Planned', 'Resolved'] },
          ]}
          actions={<button className="secondary-button local-action-flow" onClick={() => openFlow('Export Feedback', 'All Feedback')} type="button"><Download size={16} />Export Feedback</button>}
        />
        <div className="data-table super-admin-feedback-table" aria-label="Feedback queue table">
          <div className="data-row data-head"><span>ID</span><span>Subject</span><span>Customer</span><span>Module</span><span>Type</span><span>Priority</span><span>Status</span><span>Attachments</span><span>Action</span></div>
          {(feedbackItems.length ? feedbackItems.map((item) => [item.ticket_number, item.subject, item.workspace_name, item.module, item.category, item.priority, item.status, `${item.attachments_count || 0} files`, item]) : feedbackRows.map((row) => [...row, null])).map(([id, subject, customer, module, type, priority, status, attachments, item]) => (
            <div className="data-row" key={id}>
              <strong>{id}</strong><span>{subject}</span><span>{customer}</span><span>{module}</span><span>{type}</span>
              <Badge tone={getTone(priority)}>{priority}</Badge><Badge tone={getTone(status)}>{status}</Badge><span>{attachments}</span>
              <div className="super-admin-row-actions">
                {feedbackActions.map(([action, Icon]) => (
                  <button aria-label={`${action} ${id}`} key={action} onClick={() => item && ['Open Feedback', 'Send Response'].includes(action) ? setConversationItem(item) : openFlow(action, id)} type="button">
                    <Icon size={15} />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </ContentCard>

      <section className="super-admin-grid">
        <ContentCard title="Roadmap Snapshot" description="Feedback items grouped for product planning.">
          <div className="data-table super-admin-roadmap-table" aria-label="Roadmap feedback table">
            <div className="data-row data-head"><span>Item</span><span>Module</span><span>Type</span><span>Status</span></div>
            {roadmapRows.map(([item, module, type, status]) => (
              <div className="data-row" key={item}>
                <strong>{item}</strong>
                <span>{module}</span>
                <span>{type}</span>
                <Badge tone={getTone(status)}>{status}</Badge>
              </div>
            ))}
          </div>
        </ContentCard>

        <ContentCard title="Feedback Controls" description="Common product feedback actions.">
          <div className="super-admin-role-grid">
            {feedbackControls.map(([title, detail, Icon]) => (
              <button className="local-action-flow" key={title} onClick={() => openFlow(title, 'Feedback Queue')} type="button">
                <Icon size={18} />
                <span><strong>{title}</strong><small>{detail}</small></span>
              </button>
            ))}
          </div>
        </ContentCard>
      </section>

      <div className="client-sticky-footer">
        <Link className="secondary-button" to="/super-admin"><ArrowLeft size={16} />Back</Link>
        <button className="secondary-button local-action-flow" onClick={() => openFlow('Export Feedback', 'All Feedback')} type="button"><Download size={16} />Export Feedback</button>
        <button className="primary-button local-action-flow" onClick={() => openFlow('Create Feedback', 'New Feedback')} type="button"><Plus size={16} />Create Feedback</button>
      </div>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Feedback action" aria-modal="true" role="dialog">
            {flow === 'confirm' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon"><CircleHelp size={21} /></span>
                  <div>
                    <strong>{selectedAction}?</strong>
                    <p>Please confirm this feedback action for {selectedFeedback}.</p>
                  </div>
                </div>
                {(selectedAction === 'Mark Resolved' || selectedAction === 'Send Response') && (
                  <div className="action-warning-box"><AlertTriangle size={17} />This action may update customer communication, product status, or feedback history.</div>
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
                <div><strong>Processing...</strong><p>Please wait while Legal World updates this feedback action.</p></div>
                <div className="action-loading-bar"><span /></div>
              </div>
            )}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span>
                  <div><strong>Action Completed Successfully</strong><p>The selected feedback action has been completed and logged.</p></div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Back to Feedback</button>
                  <button className="primary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Open Feedback</button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
      {conversationItem && <AccessibleModal canClose={!sendingReply} className="feedback-detail-modal" onClose={() => setConversationItem(null)} title="feedback conversation" titleId="admin-feedback-dialog-title"><div className="action-modal-heading"><span className="action-modal-icon"><MessageSquareText size={21} /></span><div><strong id="admin-feedback-dialog-title">{conversationItem.subject}</strong><p>{conversationItem.ticket_number}</p></div></div><div className="feedback-detail-message"><span>Customer feedback</span><p>{conversationItem.description}</p></div><FeedbackAttachments attachments={conversationItem.attachments} /><section className="feedback-conversation"><div className="feedback-conversation-heading"><h3>Conversation</h3><span>{(conversationItem.activities || []).filter((item) => item.action === 'reply').length} messages</span></div><div className="feedback-message-list">{(conversationItem.activities || []).filter((item) => item.action === 'reply').length ? (conversationItem.activities || []).filter((item) => item.action === 'reply').map((item) => <article className={`feedback-message ${item.actor_is_staff ? 'is-admin' : 'is-client'}`} key={item.id}><header><strong>{item.actor_is_staff ? 'Legal World support' : item.actor_name || 'Customer'}</strong><time>{formatDateTime(item.created_at)}</time></header><p>{item.notes}</p></article>) : <p className="feedback-empty-conversation">No messages yet. Send the first response below.</p>}</div></section>{!['Resolved', 'Closed', 'Rejected'].includes(conversationItem.status) && <form onSubmit={submitAdminReply}><label className="feedback-reply-compose"><span>Reply to customer</span><textarea maxLength={4000} onChange={(event) => setReply(event.target.value)} placeholder="Write a helpful response…" required rows={4} value={reply} /><small>{reply.length}/4000</small></label>{replyError && <p role="alert">{replyError}</p>}<button className="primary-button" disabled={sendingReply || !reply.trim()} type="submit">{sendingReply ? 'Sending…' : 'Send Reply'}</button></form>}<button className="secondary-button" disabled={sendingReply} onClick={() => setConversationItem(null)} type="button">Close</button></AccessibleModal>}
    </section>
  )
}

export default SuperAdminFeedback
