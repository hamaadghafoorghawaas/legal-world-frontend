import { fetchFeedback, submitFeedback } from '../../services/feedbackService'

export const HOME = '/feedback'
export const NEW = '/feedback?new=1'
export const ticketUrl = (id) => `/feedback?ticket=${id}`
/** Sent by the account menu to open "Report a problem" on the present screen. */
export const REPORT_EVENT = 'legal-world:report-problem'
export const REPLY_TIME = 'We reply within 2 working days.'

/** What the customer sees for each status: [tone, icon]. */
export const STATUSES = {
  Received: ['received', 'inbox'], 'Under review': ['review', 'visibility'], 'In progress': ['progress', 'autorenew'], 'Waiting for your reply': ['medium', 'reply'],
  Resolved: ['low', 'check_circle'], Closed: ['', 'lock'], 'Not planned': ['declined', 'do_not_disturb_on'],
}
export const CATEGORY_ICONS = { Bug: 'bug_report', 'Feature request': 'lightbulb', 'Workflow improvement': 'account_tree', 'Support question': 'help', Other: 'more_horiz' }
export const PRIORITIES = { Critical: ['high', 'error'], High: ['high', 'keyboard_double_arrow_up'], Medium: ['medium', 'equal'], Low: ['low', 'keyboard_arrow_down'] }

export const statusOf = (ticket) => ticket.customer_status?.label || ticket.status
// Tickets sent before the categories were renamed keep their old name on the server.
const OLD_CATEGORIES = { 'Bug Report': 'Bug', Improvement: 'Workflow improvement', 'General Feedback': 'Other' }
export const categoryOf = (ticket) => OLD_CATEGORIES[ticket.category] || ticket.category
export const isFinished = (ticket) => ['Resolved', 'Closed', 'Rejected'].includes(ticket.status)
// The server refuses files once it waits for the customer or the ticket is finished.
export const takesFiles = (ticket) => ['To do', 'New', 'Under Review', 'In Progress'].includes(ticket.status)

/** Every ticket of this person, newest first. They are searched and counted in the browser. */
export async function loadTickets() {
  const load = (page) => fetchFeedback({ page, page_size: 200 })
  const first = await load(1)
  const pages = Math.ceil((first.count || 0) / 200)
  const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, index) => load(index + 2)))
  return [first, ...rest].flatMap((page) => page.results)
}

const MODULE_PATHS = [
  ['dashboard', 'Dashboard'], ['ask-lex-ai', 'Ask Lex AI'], ['clients', 'Clients'], ['cases', 'Case Management'], ['court-deadlines', 'Hearings & Calendar'], ['calendar', 'Tasks & Reminders'],
  ['documents', 'My Briefcase'], ['briefcase', 'My Briefcase'], ['conflict-check', 'Conflict Check'], ['billing', 'Billing & Invoices'], ['accounting', 'Billing & Invoices'], ['reports', 'Firm Reports'], ['team', 'Team & Users'], ['settings', 'Settings'],
]
export const moduleOfPath = (path) => MODULE_PATHS.find(([start]) => path === `/${start}` || path.startsWith(`/${start}/`))?.[1] || 'Other'

/** The screens of each module, for the "Screen" list. */
export const SCREENS = {
  Dashboard: ['Dashboard'], 'Ask Lex AI': ['Chat', 'Chat history'], Clients: ['Client list', 'Client page', 'Add client'],
  'Case Management': ['Case list', 'Case page', 'Add case'], 'My Briefcase': ['Folders', 'Folder page', 'Document viewer', 'Create folder', 'Upload documents', 'Recycle Bin'],
  'Billing & Invoices': ['Invoice list', 'Invoice page', 'Create invoice', 'Record payment', 'Client ledger', 'Reports'],
  'Hearings & Calendar': ['My Hearings', 'Agenda', 'Official cause lists', 'Hearing page', 'Add hearing'], 'Tasks & Reminders': ['Task list', 'Board', 'Calendar', 'Add task'],
  Settings: ['Profile', 'Invoices', 'Security', 'Notifications', 'Preferences', 'Privacy & account', 'Plan & usage'],
}

export const BLANK = { subject: '', category: '', module: '', screen: '', details: '', blocking: false }
// The same limits as the server.
export const LIMITS = { subject: 240, screen: 120, details: 5000 }

export function feedbackErrors(values) {
  const errors = {}
  const subject = values.subject.trim()
  const details = values.details.trim()
  if (!subject) errors.subject = 'Add a subject'
  else if (subject.length < 5) errors.subject = 'Use at least 5 characters'
  if (!values.category) errors.category = 'Choose a category'
  if (!details) errors.details = 'Describe the problem in a few words'
  else if (details.length < 20) errors.details = 'Add a little more, at least 20 characters'
  return errors
}

export const createTicket = (values, key) => submitFeedback({
  subject: values.subject.trim(), category: values.category, module: values.module, screen: values.screen.trim(), description: values.details.trim(), blocking_work: values.blocking,
}, key)
