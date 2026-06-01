# Role-Based Access & Workspace Separation Requirement

Legal World supports two distinct customer types: Individual Lawyers and Law Firms. The product must keep their workspaces, data, permissions, and management features clearly separated.

## 1. Individual Lawyer

An Individual Lawyer registers and subscribes as a single lawyer.

They can access only their own data:

- Cases
- Clients
- Documents
- Chats
- Billing & Invoices
- Tasks & Calendar
- Ask Lex AI conversations
- Settings

An Individual Lawyer must not be able to:

- Create team members
- Create staff accounts
- View law firm management features
- Access another lawyer's data
- Access any law firm's data

## 2. Law Firm

A Law Firm registers as an organization. The law firm owner becomes the Firm Administrator.

The Firm Administrator can create users with roles and permissions, such as:

- Managing Partner
- Partner
- Associate Lawyer
- Paralegal
- Accountant
- Receptionist
- Admin Staff

Firm users can collaborate on shared cases, clients, documents, tasks, billing, internal notes, approvals, and workflows according to their assigned permissions.

## Workspace Isolation

The system must maintain complete data isolation between all tenants.

Examples:

- An Individual Lawyer must never see law firm features, users, teams, or firm data.
- A Law Firm user must only access data belonging to their own firm.
- One law firm must never access another law firm's information.
- Cases, clients, documents, AI chats, invoices, storage, settings, audit logs, and reports must be tenant-specific.

## Required Architecture

Legal World must use a multi-tenant SaaS architecture.

- Each Individual Lawyer is a separate tenant.
- Each Law Firm is a separate tenant.
- Every record must be linked to a `tenant_id`.
- Every user must be linked to a `tenant_id`.
- Every query must be filtered by `tenant_id`.
- Every protected action must check both `tenant_id` and user permissions.

## Required Backend Rule

Frontend hiding is not security.

The backend and database must enforce tenant isolation for every API request, database query, file upload, AI chat, invoice, document, audit log, and settings update.

## Recommended Core Tables

- `tenants`
- `users`
- `roles`
- `permissions`
- `user_roles`
- `cases`
- `clients`
- `documents`
- `tasks`
- `hearings`
- `invoices`
- `payments`
- `ai_chats`
- `audit_logs`
- `settings`

Every business table should include:

- `tenant_id`
- `created_by`
- `updated_by`
- `created_at`
- `updated_at`

## Product Behavior

For Individual Lawyers:

- Hide Team & Users.
- Hide firm member permissions.
- Show only personal workspace data.

For Law Firms:

- Show Team & Users.
- Show role and permission controls.
- Show firm-wide reports according to permissions.

This requirement is mandatory for enterprise-grade security, scalability, and a professional Legal World experience.
