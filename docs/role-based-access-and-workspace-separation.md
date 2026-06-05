# Role-Based Access & Workspace Separation

Legal World must operate as a multi-tenant SaaS platform. Every customer has a separate workspace, and every record must be linked to that workspace.

## Workspace Types

### Individual Lawyer

Used by:

- Individual Lawyer Basic
- Individual Lawyer Pro

Purpose:

- Solo lawyer workspace.
- The lawyer sees only their own cases, clients, documents, tasks, invoices, calendar events, Ask Lex AI chats, and usage.
- Law firm features are hidden, including Team & Users, Firm Reports, firm approvals, multi-user permissions, staff management, and firm-wide controls.

### Law Firm

Used by:

- Law Firm Basic
- Law Firm Pro

Purpose:

- Shared law firm workspace.
- The workspace belongs to the firm, not only one user.
- Firm owner/admin can manage users, lawyers, staff, clients, cases, documents, tasks, billing, approvals, permissions, reports, and audit controls.
- Firm members see data according to role, assignment, and permission.

### Enterprise

Used by:

- Enterprise

Purpose:

- Large firm, organization, institution, or corporate legal department workspace.
- Supports future departments, branches, advanced permissions, custom storage, custom AI token limits, analytics, audit logs, and enterprise controls.

### Super Admin

Used by:

- Legal World platform administrators only.

Purpose:

- Platform-level management for tenants, users, subscriptions, payments, AI tokens, storage, support, notifications, audit logs, and system settings.
- Super Admin must not appear inside normal lawyer or law firm workspaces.

## Subscription Types

The frontend access layer uses these subscription keys:

- `individual_basic`
- `individual_pro`
- `law_firm_basic`
- `law_firm_pro`
- `enterprise`
- `super_admin`

## Roles

The centralized role keys are:

- `owner`
- `admin`
- `lawyer`
- `staff`
- `viewer`
- `super_admin`

Role scope:

- `owner`: full workspace control.
- `admin`: workspace administration except platform-only controls.
- `lawyer`: assigned or created legal work.
- `staff`: assigned support work.
- `viewer`: read-only assigned work.
- `super_admin`: platform control only.

## Tenant Isolation

Every business record must include:

- `workspace_id`
- `tenant_id`
- `created_by`
- `updated_by`
- `created_at`
- `updated_at`

This applies to:

- Cases
- Clients
- Documents
- Invoices
- Payments
- Tasks
- Calendar events
- Hearings
- Ask Lex AI chats
- AI usage records
- Notes
- Approvals
- Audit logs
- Settings

Frontend visibility is not security. The backend must filter every API request and database query by `workspace_id`, `tenant_id`, and user permission.

## Frontend Access Helpers

Access rules live in:

`src/data/workspaceAccess.js`

Use these helpers instead of hardcoding permission checks inside UI components:

- `getWorkspaceType()`
- `canAccessModule()`
- `canPerformAction()`
- `hasPlanFeature()`
- `canAccessRoute()`
- `getVisibleRoutes()`
- `getWorkspaceHeaderLabel()`

## Module Rules

Shared modules:

- Dashboard
- Ask Lex AI
- Cases
- Clients
- Documents
- Tasks
- Calendar
- Conflict Check
- Billing & Invoices
- Settings
- Feedback
- Subscription & Usage

Firm and enterprise modules:

- Team & Users
- Firm Reports
- Approvals
- Client Portal
- Communications
- Trust & Expenses
- Audit Trail
- Security & Compliance

Super Admin modules:

- Platform dashboard
- Users
- Law firms
- Individual lawyers
- Subscriptions
- Billing & payments
- AI tokens
- Storage
- Support tickets
- Feedback
- Notifications
- Roles & permissions
- Content & templates
- Audit logs
- System settings

## Adding New Modules

When adding a new module:

1. Add a module key to `MODULES`.
2. Add it to the correct plan modules inside `PLAN_CONFIG`.
3. Add route inference in `inferModuleFromRoute()`.
4. Use `canAccessRoute()` for route protection.
5. Use `canPerformAction()` for buttons and sensitive actions.
6. Ensure backend APIs require `workspace_id`, `tenant_id`, and permission checks.

This keeps Legal World scalable for Individual Lawyers, Law Firms, Enterprise customers, and Super Admin users without mixing workspaces or exposing the wrong data.
