import { AlarmClock, CalendarDays, CheckCircle2, Gavel, Plus, TrendingUp } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import { ActionMenu, Badge, Tabs, Toolbar, ViewToggle } from '../../components/UI'

const tasks = [
  ['Prepare interim application', 'Khan v Federation', 'Ahmed Khan', 'Sara Malik', 'Today', 'High', 'In Progress'],
  ['Client strategy meeting', 'Apex Textiles', 'Apex Textiles', 'Omar Raza', 'Tomorrow', 'Medium', 'Scheduled'],
  ['Evidence index review', 'Naveed Employment Claim', 'Naveed Ali', 'Hina Shah', '02 Jun', 'High', 'Pending'],
  ['Retainer follow-up', 'Estate of Rahman', 'Rahman Family', 'Bilal Noor', '05 Jun', 'Low', 'Pending'],
  ['Draft reply', 'Zara Retail Pvt Ltd', 'Zara Retail', 'Sara Malik', '07 Jun', 'Medium', 'Pending'],
  ['File certified copy', 'M/s Builders Dispute', 'M/s Builders', 'Omar Raza', '10 Jun', 'High', 'Scheduled'],
  ['Call client for documents', 'John Doe v Police', 'John Doe', 'Hina Shah', '12 Jun', 'Low', 'Pending'],
]

const priorityTone = { High: 'danger', Medium: 'warning', Low: 'success' }
const statusTone = { 'In Progress': 'info', Scheduled: 'purple', Pending: 'neutral' }

const stats = [
  ['Today', '8', 'Due today', '12%', 'blue', CheckCircle2],
  ['Hearings', '6', 'Next 7 days', '8%', 'teal', Gavel],
  ['Overdue', '3', 'Need action', '5%', 'purple', AlarmClock],
  ['Deadlines', '14', 'Upcoming', '7%', 'orange', CalendarDays],
]

function Tasks() {
  const [viewMode, setViewMode] = useState('list')

  return (
    <section className="tasks-page" aria-label="Tasks and Reminders workspace">
      <PageHeader
        backLabel="Back to Dashboard"
        backTo="/dashboard"
        eyebrow="Tasks & Reminders"
        title="Tasks"
        description="Track work, reminders, hearings, and filing deadlines."
        action={<Link className="primary-button" to="/calendar/new"><Plus size={17} />Add Task</Link>}
      />

      <section className="cases-stat-grid" aria-label="Task summary">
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

      <ContentCard title="Task List" description="Search and manage work.">
        <Tabs tabs={['All', 'Today', 'Overdue', 'Hearings', 'Deadlines']} />
        <Toolbar
          placeholder="Search task, case, client, lawyer..."
          filters={[
            { label: 'Priority', options: ['High', 'Medium', 'Low'] },
            { label: 'Status', options: ['Pending', 'In Progress', 'Scheduled'] },
            { label: 'Lawyer', options: ['Sara Malik', 'Omar Raza', 'Hina Shah'] },
          ]}
          actions={<ViewToggle onChange={setViewMode} value={viewMode} />}
        />
        <div className="pipeline" aria-label="Task stages">
          {['All', 'High', 'Today', 'This Week', 'Overdue', 'Completed'].map((stage) => <span key={stage}>{stage}</span>)}
        </div>
        {viewMode === 'list' ? (
          <div className="data-table tasks-table" aria-label="Task list table">
            <div className="data-row data-head">
              <span>Task</span><span>Case</span><span>Client</span><span>Lawyer</span><span>Due</span><span>Priority</span><span>Status</span><span>Action</span>
            </div>
            {tasks.map(([task, matter, client, lawyer, due, priority, status]) => (
              <div className="data-row" key={task}>
                <strong>{task}</strong>
                <span>{matter}</span>
                <span>{client}</span>
                <span>{lawyer}</span>
                <span>{due}</span>
                <Badge tone={priorityTone[priority]}>{priority}</Badge>
                <Badge tone={statusTone[status] || 'neutral'}>{status}</Badge>
                <ActionMenu items={['Open', 'Edit', 'Complete', 'Reassign', 'Delete']} />
              </div>
            ))}
          </div>
        ) : (
          <div className="module-grid-view" aria-label="Task grid">
            {tasks.map(([task, matter, client, lawyer, due, priority, status]) => (
              <article className="module-grid-card" key={task}>
                <div className="module-grid-card-head"><strong>{task}</strong><ActionMenu items={['Open', 'Edit', 'Complete', 'Reassign', 'Delete']} /></div>
                <div className="module-grid-card-meta">
                  <span><b>Case</b>{matter}</span><span><b>Client</b>{client}</span><span><b>Lawyer</b>{lawyer}</span><span><b>Due</b>{due}</span>
                  <span><b>Priority</b><Badge tone={priorityTone[priority]}>{priority}</Badge></span><span><b>Status</b><Badge tone={statusTone[status] || 'neutral'}>{status}</Badge></span>
                </div>
              </article>
            ))}
          </div>
        )}
      </ContentCard>
    </section>
  )
}

export default Tasks
