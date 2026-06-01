export const workspaceProfiles = {
  individual: {
    tenantId: 'tenant_individual_demo',
    accountType: 'individual',
    workspaceName: 'Hamaad Legal Practice',
    userName: 'Hamaad',
    role: 'Individual Lawyer',
    initials: 'HL',
    plan: 'Individual Plan',
    permissions: [
      'cases:view',
      'clients:view',
      'documents:view',
      'chats:view',
      'billing:view',
      'tasks:view',
      'calendar:view',
      'ask_lex:view',
      'settings:view',
    ],
  },
  lawFirm: {
    tenantId: 'tenant_firm_demo',
    accountType: 'law_firm',
    workspaceName: 'Ahmad & Associates',
    userName: 'Adv. Ahmad Khan',
    role: 'Firm Administrator',
    initials: 'AK',
    plan: 'Law Firm Plan',
    permissions: ['*'],
  },
}

export const currentWorkspace = workspaceProfiles.lawFirm

export const firmOnlyRoutes = new Set([
  'reports',
  'team',
  'team/new',
  'team/permissions',
  'team/assign-work',
])

export function isFirmWorkspace(workspace = currentWorkspace) {
  return workspace.accountType === 'law_firm'
}

export function canAccessRoute(path, workspace = currentWorkspace) {
  if (firmOnlyRoutes.has(path)) {
    return isFirmWorkspace(workspace)
  }

  return true
}
