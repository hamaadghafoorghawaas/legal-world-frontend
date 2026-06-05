import { useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  CalendarClock,
  CheckCircle2,
  CircleHelp,
  Download,
  Eye,
  Loader2,
  Mail,
  Megaphone,
  Plus,
  RefreshCw,
  Send,
  Smartphone,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import ContentCard from '../components/ContentCard'
import PageHeader from '../components/PageHeader'
import { Badge, Toolbar } from '../components/UI'

const notificationStats = [
  ['Sent This Month', '48,920', 'All channels', '12%', 'blue', Send],
  ['Scheduled', '18', 'Pending delivery', '8%', 'purple', CalendarClock],
  ['Failed Delivery', '143', 'Need review', '5%', 'orange', AlertTriangle],
  ['Read Rate', '82%', 'Average engagement', '7%', 'teal', Eye],
]

const channelStats = [
  ['Email', '26,400 sent', 'Platform notices', Mail],
  ['In-app', '18,900 sent', 'Dashboard alerts', Bell],
  ['SMS', '2,820 sent', 'Urgent notices', Smartphone],
  ['Announcements', '800 sent', 'System-wide updates', Megaphone],
]

const notificationRows = [
  ['NOT-3001', 'AI token warning', 'Law Firms', 'In-app + Email', 'High', 'Sent', '01 Jun 2026'],
  ['NOT-3002', 'Payment reminder', 'Overdue accounts', 'Email', 'Medium', 'Scheduled', '03 Jun 2026'],
  ['NOT-3003', 'Storage limit alert', 'Selected tenants', 'In-app', 'High', 'Sent', 'Today'],
  ['NOT-3004', 'New feature announcement', 'All users', 'In-app + Email', 'Low', 'Draft', 'Not sent'],
  ['NOT-3005', 'Security notice', 'Firm admins', 'SMS + Email', 'High', 'Failed', 'Yesterday'],
]

const templateRows = [
  ['Billing Reminder', 'Billing', 'Email', 'Active'],
  ['AI Token Warning', 'AI Tokens', 'In-app + Email', 'Active'],
  ['Storage Limit Alert', 'Storage', 'In-app', 'Active'],
  ['Security Notice', 'Security', 'SMS + Email', 'Review'],
]

const notificationActions = [
  ['Open Notification', Eye],
  ['Send Now', Send],
  ['Schedule Notification', CalendarClock],
  ['Duplicate Notification', RefreshCw],
  ['View Recipients', Users],
  ['Export Delivery', Download],
]

const notificationControls = [
  ['Send Announcement', 'Send a platform-wide update to selected users.', Megaphone],
  ['Schedule Notice', 'Prepare a notification for a future delivery date.', CalendarClock],
  ['Review Failures', 'Check failed email, SMS, and in-app delivery.', AlertTriangle],
  ['Export Delivery Report', 'Download notification delivery and read status.', Download],
]

function getTone(value) {
  if (value === 'Sent' || value === 'Active') return 'success'
  if (value === 'Failed' || value === 'High') return 'danger'
  if (value === 'Scheduled' || value === 'Review') return 'info'
  return 'warning'
}

function SuperAdminNotifications() {
  const [flow, setFlow] = useState('idle')
  const [selectedAction, setSelectedAction] = useState('')
  const [selectedNotification, setSelectedNotification] = useState('')

  function openFlow(action, notification = 'NOT-3001') {
    setSelectedAction(action)
    setSelectedNotification(notification)
    setFlow('confirm')
  }

  function processAction() {
    setFlow('saving')
    window.setTimeout(() => setFlow('success'), 650)
  }

  return (
    <section className="super-admin-notifications-page super-admin-page" aria-label="Super Admin Notifications">
      <PageHeader
        backLabel="Back to Super Admin"
        backTo="/super-admin"
        eyebrow="Platform Messaging"
        title="Notifications"
        description="Manage announcements, user warnings, billing notices, AI and storage alerts, scheduled messages, and delivery tracking."
        action={<button className="primary-button local-action-flow" onClick={() => openFlow('Create Notification', 'New Notification')} type="button"><Plus size={17} />Create Notification</button>}
      />

      <section className="cases-stat-grid" aria-label="Notification summary">
        {notificationStats.map(([label, value, detail, trend, tone, Icon]) => (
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

      <section className="super-admin-usage-grid" aria-label="Notification channels">
        {channelStats.map(([label, value, detail, Icon]) => (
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

      <ContentCard title="Notification Center" description="Messages, audience, channel, priority, status, and delivery date.">
        <Toolbar
          placeholder="Search notification, audience, channel, status..."
          filters={[
            { label: 'Audience', options: ['All users', 'Law Firms', 'Individual Lawyers', 'Firm admins', 'Selected tenants'] },
            { label: 'Channel', options: ['Email', 'In-app', 'SMS', 'In-app + Email', 'SMS + Email'] },
            { label: 'Priority', options: ['High', 'Medium', 'Low'] },
            { label: 'Status', options: ['Draft', 'Scheduled', 'Sent', 'Failed'] },
          ]}
          actions={<button className="secondary-button local-action-flow" onClick={() => openFlow('Export Delivery', 'All Notifications')} type="button"><Download size={16} />Export Delivery</button>}
        />
        <div className="data-table super-admin-notification-table" aria-label="Notification table">
          <div className="data-row data-head"><span>ID</span><span>Subject</span><span>Audience</span><span>Channel</span><span>Priority</span><span>Status</span><span>Delivery Date</span><span>Action</span></div>
          {notificationRows.map(([id, subject, audience, channel, priority, status, deliveryDate]) => (
            <div className="data-row" key={id}>
              <strong>{id}</strong>
              <span>{subject}</span>
              <span>{audience}</span>
              <span>{channel}</span>
              <Badge tone={getTone(priority)}>{priority}</Badge>
              <Badge tone={getTone(status)}>{status}</Badge>
              <span>{deliveryDate}</span>
              <div className="super-admin-row-actions">
                {notificationActions.map(([action, Icon]) => (
                  <button aria-label={`${action} ${id}`} key={action} onClick={() => openFlow(action, id)} type="button">
                    <Icon size={15} />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </ContentCard>

      <section className="super-admin-grid">
        <ContentCard title="Message Templates" description="Reusable notification templates by module and channel.">
          <div className="data-table super-admin-message-template-table" aria-label="Message template table">
            <div className="data-row data-head"><span>Template</span><span>Module</span><span>Channel</span><span>Status</span></div>
            {templateRows.map(([template, module, channel, status]) => (
              <div className="data-row" key={template}>
                <strong>{template}</strong>
                <span>{module}</span>
                <span>{channel}</span>
                <Badge tone={getTone(status)}>{status}</Badge>
              </div>
            ))}
          </div>
        </ContentCard>

        <ContentCard title="Notification Controls" description="Common platform messaging actions.">
          <div className="super-admin-role-grid">
            {notificationControls.map(([title, detail, Icon]) => (
              <button className="local-action-flow" key={title} onClick={() => openFlow(title, 'Notification Center')} type="button">
                <Icon size={18} />
                <span><strong>{title}</strong><small>{detail}</small></span>
              </button>
            ))}
          </div>
        </ContentCard>
      </section>

      <div className="client-sticky-footer">
        <Link className="secondary-button" to="/super-admin"><ArrowLeft size={16} />Back</Link>
        <button className="secondary-button local-action-flow" onClick={() => openFlow('Export Delivery', 'All Notifications')} type="button"><Download size={16} />Export Delivery</button>
        <button className="primary-button local-action-flow" onClick={() => openFlow('Create Notification', 'New Notification')} type="button"><Plus size={16} />Create Notification</button>
      </div>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Notification action" aria-modal="true" role="dialog">
            {flow === 'confirm' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon"><CircleHelp size={21} /></span>
                  <div>
                    <strong>{selectedAction}?</strong>
                    <p>Please confirm this notification action for {selectedNotification}.</p>
                  </div>
                </div>
                {(selectedAction === 'Send Now' || selectedAction === 'Send Announcement') && (
                  <div className="action-warning-box"><AlertTriangle size={17} />This action may send a live notification to selected users or tenants.</div>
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
                <div><strong>Processing...</strong><p>Please wait while Legal World updates this notification action.</p></div>
                <div className="action-loading-bar"><span /></div>
              </div>
            )}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span>
                  <div><strong>Action Completed Successfully</strong><p>The selected notification action has been completed and logged.</p></div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Back to Notifications</button>
                  <button className="primary-button local-action-flow" onClick={() => setFlow('idle')} type="button">View Delivery</button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </section>
  )
}

export default SuperAdminNotifications
