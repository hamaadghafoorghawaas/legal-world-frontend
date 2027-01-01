// Settings: loading, saving and naming the values of every tab.
import { baseUrl, isLoggedIn } from '../../@utils/constants'
import { normalizeProvince } from '../../data/profileOptions'
import { fetchNotificationPreferences, updateNotificationPreferences } from '../../services/notificationService'
import { DATE_FORMAT_OPTIONS, setDatePreferences } from '../../utils/datePreferences'
import { validateInvoice, validateProfile } from '../../utils/settingsValidation'

export const TABS = [
  ['profile', 'Profile'], ['invoice', 'Invoices'], ['security', 'Security'], ['notifications', 'Notifications'],
  ['preferences', 'Preferences'], ['privacy', 'Privacy & account'], ['usage', 'Plan & usage'],
]

/** What each tab saves: [field, name in "… changed"]. A field belongs to one tab only. */
export const FIELDS = {
  profile: [
    ['photo', 'Profile photo'], ['full_name', 'Full name'], ['designation', 'Professional title'], ['bar_council', 'Bar Council'], ['enrolment_number', 'Enrolment number'],
    ['practising_courts', 'Practising courts'], ['areas_of_expertise', 'Areas of expertise'], ['cnic', 'CNIC'], ['phone', 'Phone'], ['province', 'Province'], ['city', 'City'],
  ],
  invoice: [
    ['chamber_logo', 'Logo'], ['e_signature', 'Signature'], ['auto_apply_signature', 'Signature on invoices'], ['chamber_name', 'Name'], ['chamber_address', 'Address'],
    ['chamber_phone', 'Phone'], ['chamber_email', 'Billing email'], ['bank_accounts', 'Bank details'], ['payment_note', 'Payment note'],
  ],
  security: [['mfa_enabled', 'Two-step verification']],
  notifications: [['task_reminders_email', 'Email reminders'], ['task_reminders_in_app', 'In-app reminders']],
  preferences: [
    ['timezone', 'Time zone'], ['date_format', 'Date format'], ['notification_channel', 'Notification channel'], ['hearing_reminder_days', 'Hearing reminder'],
    ['task_default_priority', 'Task priority'],
    ['currency', 'Currency'], ['default_tax', 'Tax'], ['payment_due_days', 'Payment due'],
  ],
}

const ACCOUNT_DEFAULTS = {
  mfa_enabled: false, date_format: DATE_FORMAT_OPTIONS[0], timezone: 'Asia/Karachi', notification_channel: 'Email and in-app',
  hearing_reminder_days: '1 day before', task_default_priority: 'Normal',
}
const FILES = ['chamber_logo', 'e_signature']
const ME = FIELDS.profile.map(([name]) => name)
const NOTIFY = FIELDS.notifications.map(([name]) => name)
const INVOICE = [...FIELDS.invoice.map(([name]) => name), 'currency', 'default_tax', 'payment_due_days']

export const newAccount = () => ({ bank_name: '', account_holder_name: '', iban_number: '', account_number: '' })
const filled = (value) => Boolean(String(value || '').trim())
const isComplete = (account) => filled(account.bank_name) && filled(account.account_holder_name) && (filled(account.iban_number) || filled(account.account_number))
export const isBlank = (account) => !Object.keys(newAccount()).some((field) => filled(account[field]))

export async function request(path, { body, method = 'GET' } = {}) {
  const isFile = body instanceof FormData
  const response = await fetch(`${baseUrl}${path}`, {
    method, body: isFile || body === undefined ? body : JSON.stringify(body),
    headers: { ...(isFile ? {} : { 'Content-Type': 'application/json' }), Authorization: `Bearer ${isLoggedIn()}` },
  })
  const data = await response.json().catch(() => ({}))
  if (response.ok) return data
  const texts = (value) => (Array.isArray(value) ? value.flatMap(texts) : value && typeof value === 'object' ? Object.values(value).flatMap(texts) : [String(value ?? '')])
  const error = new Error(data.detail || data.message || 'Your changes could not be saved. Check your connection and try again.')
  error.fields = Object.fromEntries(Object.entries(data).filter(([key]) => !['detail', 'message', 'code'].includes(key)).map(([key, value]) => [key === 'image' || key === 'profile_image_file' ? 'photo' : key, texts(value).filter(Boolean).join(' ')]))
  throw error
}

const textList = (value) => (Array.isArray(value) ? value : String(value || '').split(',')).map((item) => String(item).trim()).filter(Boolean)

export function photoOf(user) {
  const value = String(user?.profile_image || user?.image || '').trim()
  return /Profile\/default\.jpeg(?:\?.*)?$/i.test(value) ? '' : value
}

function profileValues(user) {
  const text = Object.fromEntries(ME.map((name) => [name, user[name] ?? '']))
  return { ...text, photo: photoOf(user), province: normalizeProvince(user.province), practising_courts: textList(user.practising_courts), areas_of_expertise: textList(user.areas_of_expertise) }
}

function accountValues(data) {
  const values = Object.fromEntries(Object.entries(ACCOUNT_DEFAULTS).map(([name, value]) => [name, data[name] ?? value]))
  // "Urgent" is an old choice that tasks do not have.
  return { ...values, task_default_priority: values.task_default_priority === 'Urgent' ? 'High' : values.task_default_priority }
}

/**
 * The logo and signature always load through this API. The address the server sends back can start with http://
 * or point to the file storage, and the browser then refuses to load the picture.
 * They keep one address when they change, so the time is added to load the new picture.
 */
const fileUrl = (value, type) => (value ? `${baseUrl}/billing-invoice/invoice-assets/${type}/#${Date.now()}` : '')

function invoiceValues(data) {
  const accounts = (data.bank_accounts || []).map((account) => ({ ...newAccount(), ...Object.fromEntries(Object.entries(account).map(([key, value]) => [key, value ?? ''])) }))
  return {
    ...Object.fromEntries(INVOICE.map((name) => [name, data[name] ?? ''])), chamber_logo: fileUrl(data.chamber_logo, 'logo'), e_signature: fileUrl(data.e_signature, 'signature'),
    auto_apply_signature: Boolean(data.auto_apply_signature), bank_accounts: accounts.length ? accounts : [newAccount()],
    currency: data.currency || 'PKR', default_tax: String(data.default_tax ?? '0.00'), payment_due_days: String(data.payment_due_days ?? 7),
  }
}

const notifyValues = (data) => Object.fromEntries(NOTIFY.map((name) => [name, Boolean(data[name])]))

export async function loadSettings() {
  const [user, account, invoice, notify] = await Promise.all([request('/account/me/'), request('/account/settings/'), request('/billing-invoice/invoice-settings/'), fetchNotificationPreferences()])
  setDatePreferences(account)
  return { user, values: { ...profileValues(user), ...accountValues(account), ...invoiceValues(invoice), ...notifyValues(notify) } }
}

const pick = (values, names) => Object.fromEntries(names.map((name) => [name, values[name]]))
const fileForm = (name, file) => { const form = new FormData(); form.append(name, file); return form }

function keepUser(user) {
  let stored = {}
  try { stored = JSON.parse(window.localStorage.getItem('user_data') || '{}') } catch { /* Written anew below. */ }
  window.localStorage.setItem('user_data', JSON.stringify({ ...stored, user }))
  window.dispatchEvent(new Event('legal-world-profile-change'))
}

/**
 * Saves the changed fields only. The server keeps them in several places, so "onSaved" gets the values
 * (and user) of each part that went through, also when a later part fails.
 */
export async function saveSettings(values, changed, onSaved) {
  const me = changed.filter((name) => ME.includes(name) && name !== 'photo')
  const account = changed.filter((name) => name in ACCOUNT_DEFAULTS)
  const invoice = changed.filter((name) => INVOICE.includes(name) && !FILES.includes(name))
  const notify = changed.filter((name) => NOTIFY.includes(name))
  const saveUser = async (body) => {
    const user = await request('/account/me/', { method: 'PATCH', body })
    keepUser(user)
    return user
  }
  if (me.length) {
    const user = await saveUser(pick(values, me))
    onSaved(pick(profileValues(user), me), user)
  }
  if (changed.includes('photo')) {
    const user = await saveUser(values.photo ? fileForm('profile_image_file', values.photo.file) : { image: null })
    onSaved({ photo: photoOf(user) }, user)
  }
  if (account.length) {
    const saved = await request('/account/settings/', { method: 'PATCH', body: pick(values, account) })
    setDatePreferences(saved)
    onSaved(pick(accountValues(saved), account))
  }
  if (invoice.length) {
    const body = pick(values, invoice)
    if (body.bank_accounts) body.bank_accounts = body.bank_accounts.filter((item) => !isBlank(item))
    onSaved(pick(invoiceValues(await request('/billing-invoice/invoice-settings/', { method: 'PATCH', body })), invoice))
  }
  for (const name of FILES.filter((item) => changed.includes(item))) {
    const body = values[name] ? fileForm(name, values[name].file) : { [name]: null }
    onSaved(pick(invoiceValues(await request('/billing-invoice/invoice-settings/', { method: 'PATCH', body })), [name]))
  }
  if (notify.length) onSaved(pick(notifyValues(await updateNotificationPreferences(pick(values, notify))), notify))
}

/** Problems with the changed fields. Older values the user did not touch never block a save. */
export function settingsErrors(values, changed) {
  const errors = { ...validateProfile(values), ...validateInvoice(values) }
  if (!(Number(values.default_tax) >= 0 && Number(values.default_tax) <= 100) || String(values.default_tax).trim() === '') errors.default_tax = 'Enter a tax rate from 0 to 100.'
  if (!/^\d{1,4}$/.test(values.payment_due_days) || Number(values.payment_due_days) < 1) errors.payment_due_days = 'Enter the number of days, 1 or more.'
  const accounts = values.bank_accounts.filter((account) => !isBlank(account))
  values.bank_accounts.forEach((account, index) => {
    if (isComplete(account) || (isBlank(account) && (accounts.length || index))) return
    if (!filled(account.bank_name)) errors[`bank_name-${index}`] = 'Enter the bank’s name.'
    if (!filled(account.account_holder_name)) errors[`account_holder_name-${index}`] = 'Enter the account title.'
    if (!filled(account.iban_number) && !filled(account.account_number)) errors[`iban_number-${index}`] = 'Enter an IBAN or an account number.'
  })
  return Object.fromEntries(Object.entries(errors).filter(([key]) => changed.includes(/-\d+$/.test(key) ? 'bank_accounts' : key)))
}

/** "Practising courts and phone changed" */
export function changedText(names) {
  const [first, ...rest] = names
  const lower = rest.map((name) => (/^(CNIC|Bar|Lex|IBAN)/.test(name) ? name : name[0].toLowerCase() + name.slice(1)))
  if (names.length > 3) return `${first}, ${lower[0]} and ${names.length - 2} more changed`
  return `${[first, ...lower.slice(0, -1)].join(', ')}${lower.length ? ` and ${lower.at(-1)}` : ''} changed`
}

/** "Chrome on Mac", from the browser's own long description. */
export function deviceName(agent) {
  const find = (list) => list.find(([, test]) => test.test(agent || ''))?.[0]
  const browser = find([['Edge', /Edg/], ['Opera', /OPR/], ['Samsung Internet', /SamsungBrowser/], ['Firefox', /Firefox|FxiOS/], ['Chrome', /Chrome|CriOS/], ['Safari', /Safari/]])
  const system = find([['iPhone', /iPhone/], ['iPad', /iPad/], ['Android', /Android/], ['Windows', /Windows/], ['Mac', /Mac OS|Macintosh/], ['Linux', /Linux/]])
  return browser && system ? `${browser} on ${system}` : browser || system || 'Unknown device'
}
export const isPhone = (agent) => /iPhone|Android|Mobile/.test(agent || '')
