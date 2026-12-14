import { isIndividualWorkspace } from './workspaceAccess'

export const FEEDBACK_MODULES = ['Dashboard', 'Ask Lex AI', 'Clients', 'Case Management', 'Hearings & Calendar', 'Tasks & Reminders', 'My Briefcase', 'Conflict Check', 'Billing & Invoices', 'Firm Reports', 'Team & Users', 'Settings', 'Other']
// Modules an individual lawyer's plan does not include.
const INDIVIDUAL_EXCLUDED_MODULES = new Set(['Conflict Check', 'Firm Reports', 'Team & Users'])

export function visibleFeedbackModules() {
  return isIndividualWorkspace() ? FEEDBACK_MODULES.filter((module) => !INDIVIDUAL_EXCLUDED_MODULES.has(module)) : FEEDBACK_MODULES
}

// Customer-facing statuses; the API maps each to its internal statuses.
export const FEEDBACK_STATUS_FILTERS = ['Received', 'Under review', 'In progress', 'Waiting for your reply', 'Resolved', 'Closed', 'Not planned']

// The only category names the API saves (FeedbackSerializer.CUSTOMER_CATEGORIES).
export const FEEDBACK_CATEGORIES = ['Bug', 'Feature request', 'Workflow improvement', 'Support question', 'Other']

// Attachments: what the API accepts (FeedbackAttachmentUploadAPIView).
export const ATTACHMENT_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp', 'pdf', 'doc', 'docx']
export const ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024
export const ATTACHMENT_HELP = 'PNG, JPG, WEBP, PDF, DOC or DOCX · up to 10 MB'

/** The problem with a chosen file, or '' when it can be attached. */
export function attachmentError(file) {
  if (!file) return ''
  const name = String(file.name || '').toLowerCase()
  const extension = name.includes('.') ? name.split('.').pop() : ''
  if (!ATTACHMENT_EXTENSIONS.includes(extension)) return `“${file.name}” can’t be attached. Use ${ATTACHMENT_HELP.split(' · ')[0]}.`
  if (file.size > ATTACHMENT_MAX_BYTES) return `“${file.name}” is ${(file.size / (1024 * 1024)).toFixed(1)} MB. Attachments can be up to 10 MB.`
  return ''
}
