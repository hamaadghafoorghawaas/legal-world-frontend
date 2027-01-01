import { groupNationalDigits, nationalDigits } from '../../utils/phoneNumber'

// The Add / Edit Client form's fields and checks. The checks are the same
// rules as the server (billing_invoice/client_validation.py); an empty value
// is fine here, required fields are checked by the form.

// Fields the form does not show keep their stored value when a client is saved.
export const emptyForm = {
  clientType: 'individual', client_category: 'Individual', name: '', source: 'Referral',
  cnic_number: '', passport_number: '', ntn_number: '', registration_number: '', authorized_representative: '',
  kyc_status: 'Pending', kyc_notes: '', phone: '', whatsapp: '', email: '', city: '', country: 'Pakistan', address: '',
  related_parties: '', related_companies: '', previous_counsel_or_referral: '', conflict_status: 'Pending',
  practice_area: '', risk_level: 'Normal', responsible_lawyer_user: '', billing_type: '', opening_retainer: '',
  tax_or_withholding: 'Not applicable', portal_invite_status: 'Later', preferred_update_channel: 'WhatsApp', portal_internal_notes: '',
}

export function formFromClient(client) {
  const company = client.client_type === 'Company'
  const values = Object.fromEntries(Object.entries(emptyForm).map(([field, fallback]) => [field, client[field] || fallback]))
  return {
    ...values,
    clientType: company ? 'company' : 'individual',
    client_category: client.client_category || (company ? 'Company' : 'Individual'),
    responsible_lawyer_user: client.responsible_lawyer_user ? String(client.responsible_lawyer_user) : '',
    opening_retainer: client.opening_retainer ?? '',
  }
}

export function payloadFromForm({ clientType, ...values }, documents) {
  const company = clientType === 'company'
  const { billing_type: billingType, ...rest } = values
  return {
    ...rest,
    client_type: company ? 'Company' : 'Individual',
    // Never keep identity fields that the selected client type hides.
    cnic_number: company ? '' : values.cnic_number,
    passport_number: company ? '' : values.passport_number,
    ntn_number: company ? values.ntn_number : '',
    registration_number: company ? values.registration_number : '',
    authorized_representative: company ? values.authorized_representative.trim() : '',
    kyc_documents: documents.map((item) => ({ name: item.name, file: item.file || item.path || item.full_url || item.url })),
    responsible_lawyer_user: values.responsible_lawyer_user ? Number(values.responsible_lawyer_user) : null,
    ...(String(billingType || '').trim() ? { billing_type: billingType.trim() } : {}),
    opening_retainer: values.opening_retainer ? Number(values.opening_retainer) : 0,
    // Status is not sent: only Archive and Restore change it.
  }
}

// One field takes a CNIC or a passport number. With a letter in it, it is a
// passport (upper case, no mask); digits only get the 5-7-1 CNIC mask.
export function formatIdentity(value) {
  const source = String(value || '')
  if (/[a-z]/i.test(source)) return source.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 20)
  const digits = source.replace(/\D/g, '').slice(0, 13)
  return [digits.slice(0, 5), digits.slice(5, 12), digits.slice(12)].filter(Boolean).join('-')
}

/** "300 1234567": what follows the fixed +92. */
export const localPhone = (value) => groupNationalDigits(nationalDigits(value).slice(0, 10))

function identityError(value) {
  const text = String(value || '').trim()
  if (!text) return ''
  if (/[a-z]/i.test(text)) return /^[a-z0-9]{6,20}$/i.test(text) && /\d/.test(text) ? '' : 'Passport number must be 6 to 20 letters and digits.'
  return text.replace(/\D/g, '').length === 13 ? '' : 'Enter 13 digits, e.g. 35202-1234567-1'
}

export function phoneError(value, company) {
  if (!String(value || '').trim()) return ''
  const digits = nationalDigits(value)
  if (!company) return /^3\d{9}$/.test(digits) ? '' : 'Enter a 10-digit mobile number, e.g. 300 1234567'
  return [9, 10].includes(digits.length) ? '' : 'Enter 9 or 10 digits, e.g. 51 1234567'
}

/** { field: message } for every shown field that cannot be saved as it is. */
export function formErrors(form) {
  const company = form.clientType === 'company'
  const errors = {}
  const need = (field, message) => { if (!String(form[field] || '').trim()) errors[field] = message }
  const check = (field, message) => { if (!errors[field] && message) errors[field] = message }
  need('name', company ? 'Enter the company or firm name.' : 'Enter the client’s full name.')
  if (company) need('email', 'Enter an official email address.')
  else need('cnic_number', 'Enter a CNIC or passport number.')
  need('phone', company ? 'Enter an office number.' : 'Enter a mobile number.')
  if (!company) check('cnic_number', identityError(form.cnic_number))
  check('phone', phoneError(form.phone, company))
  check('email', form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim()) ? 'Enter a full email address, e.g. name@example.com' : '')
  if (company) check('ntn_number', form.ntn_number.trim() && !/^\d{7}-\d$/.test(form.ntn_number.trim()) ? 'Enter 7 digits, a hyphen and 1 digit, e.g. 1234567-8' : '')
  return errors
}

export const IDENTIFIERS = ['cnic_number', 'passport_number', 'ntn_number', 'registration_number', 'phone', 'email']
export const sameIdentifier = (a, b) => [a, b].map((value) => String(value || '').replace(/[^a-z0-9]/gi, '').toUpperCase()).every((value, _, all) => value === all[0])
