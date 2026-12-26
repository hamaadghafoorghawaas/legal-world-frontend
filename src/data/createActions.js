import { canAccessRoute } from './workspaceAccess'

const actions = [
  { label: 'Add case', to: '/cases/new', icon: 'work' },
  { label: 'Add hearing', to: '/court-deadlines/new', icon: 'gavel' },
  { label: 'Add task', to: '/calendar/new', icon: 'add_task' },
  { label: 'Create invoice', to: '/billing/new', icon: 'receipt_long' },
  { label: 'Add client', to: '/clients/new', icon: 'groups' },
  { label: 'Upload document', to: '/documents/upload', icon: 'upload_file' },
]

/** The "create something" shortcuts this user is allowed to open. */
export const getCreateActions = () => actions.filter(({ to }) => canAccessRoute(to.slice(1)))
