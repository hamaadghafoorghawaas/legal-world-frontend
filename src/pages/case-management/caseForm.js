import { isFirmWorkspace } from '../../data/workspaceAccess'
import { formatDate } from '../../utils/datePreferences'
import { typeLabel } from './caseData'

// The Add / Edit Case form's fields, checks and saved values.

const TEAM_ROLES = ['responsible_lawyer', 'partner', 'associate', 'paralegal', 'clerk']

export const emptyCase = {
  assigned: '', case_number: '', case_type: '', city: '', client: '', client_email: '', client_name: '', client_phone: '',
  court: '', description: '', name: '', opposing_party: '', priority: 'Normal', fir_diary: '', judge_bench_officer: '',
  police_station: '', opposing_counsel: '', responsible_lawyer: '', partner: '', associate: '', paralegal: '', clerk: '',
  start_date: '', fee_arrangement: '', advance_retainer: '', approval_required: true, matter_status: 'Open matter', status: 'New',
}

export const BASIC_FIELDS = [['client', 'Client'], ['case_type', 'Case Type'], ['start_date', 'Opening Date'], ['name', 'Case Title'], ['responsible_lawyer', 'Responsible Lawyer'], ['description', 'Case Summary']]
export const COURT_FIELDS = [
  ['court', 'Court / Forum'], ['city', 'City / District'], ['case_number', 'Case Number'], ['judge_bench_officer', 'Judge / Bench'],
  ['fir_diary', 'FIR / Diary No.'], ['police_station', 'Police Station'], ['opposing_party', 'Opposing Party'], ['opposing_counsel', 'Opposing Counsel'],
]
export const FIELDS = [...BASIC_FIELDS, ...COURT_FIELDS].map(([field]) => field)

const text = (value) => String(value ?? '').trim()

export function formFromCase(data) {
  const values = Object.fromEntries(Object.entries(emptyCase).map(([field, fallback]) => [field, data[field] ?? fallback]))
  return {
    ...values,
    client: data.client ? String(data.client?.id || data.client) : '',
    start_date: String(data.start_date || '').slice(0, 10),
    ...Object.fromEntries(TEAM_ROLES.map((role) => [role, data[role] ? String(data[role]?.id || data[role]) : ''])),
    approval_required: Boolean(data.approval_required),
    matter_status: data.matter_status || 'Open matter',
    status: data.status || 'New',
  }
}

/**
 * What is sent on save. Tasks and documents are managed from the case's own
 * tabs, so they are never part of this form.
 */
export function payloadFromCase(values, client) {
  const firm = isFirmWorkspace()
  return {
    ...Object.fromEntries(['case_type', 'court', 'city', 'case_number', 'fir_diary', 'judge_bench_officer', 'police_station', 'opposing_counsel', 'opposing_party', 'name', 'description'].map((field) => [field, text(values[field])])),
    assigned: values.assigned || '',
    client: values.client || '',
    client_email: client?.email || values.client_email,
    client_name: client?.display_name || client?.name || values.client_name,
    client_phone: client?.phone || values.client_phone,
    // Individual workspaces have no team roles. Older records can hold member
    // IDs that are no longer valid, so those are never sent back.
    ...(firm ? Object.fromEntries(TEAM_ROLES.map((role) => [role, values[role] || null])) : {}),
    priority: values.priority,
    status: values.status,
    fee_arrangement: values.fee_arrangement || undefined,
    advance_retainer: values.advance_retainer ? Number(values.advance_retainer) : 0,
    approval_required: firm ? values.approval_required : false,
    matter_status: values.matter_status || undefined,
    start_date: values.start_date || null,
  }
}

export function caseErrors(values) {
  const required = { client: 'Select a client to continue.', name: 'Enter a case title.', case_type: 'Select a case type.' }
  return Object.fromEntries(Object.entries(required).filter(([field]) => !text(values[field])))
}

export const hasContent = (values) => FIELDS.some((field) => field !== 'responsible_lawyer' && text(values[field]))
export const changedFields = (values, saved) => FIELDS.filter((field) => text(values[field]) !== text(saved[field]))

/** A field's value as text. "names" gives the client's and the lawyer's names by id. */
export function fieldText(field, value, names) {
  if (!text(value)) return ''
  if (field === 'client') return names.clients.get(String(value)) || 'Selected client'
  if (field === 'responsible_lawyer') return names.lawyers.get(String(value)) || 'Selected lawyer'
  if (field === 'start_date') return formatDate(value)
  return field === 'case_type' ? typeLabel(value) : text(value)
}
