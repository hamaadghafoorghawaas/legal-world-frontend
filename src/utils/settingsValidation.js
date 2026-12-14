// Format checks for Settings > Profile and Settings > Invoices. The server
// applies the same rules (account/serializers.py, billing_invoice/serializers.py).
// Each check returns '' when the value is fine, otherwise the message to show.

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export const MESSAGES = {
  fullName: 'Enter your full name.',
  cnic: 'CNIC must have 13 digits in the format #####-#######-# (e.g. 35202-1234567-1).',
  mobile: 'Enter a Pakistani mobile number in the format 03XX-XXXXXXX (e.g. 0300-1234567).',
  phone: 'Enter a Pakistani phone number (e.g. 051-1234567 or 0300-1234567).',
  iban: 'IBAN must start with PK followed by 22 letters and digits (e.g. PK36SCBL0000001123456702).',
  email: 'Enter a valid email address (e.g. name@example.com).',
}

const text = (value) => String(value ?? '').trim()

function nationalDigits(value) {
  let digits = String(value || '').replace(/\D/g, '')
  if (digits.startsWith('92')) digits = digits.slice(2)
  if (digits.startsWith('0')) digits = digits.slice(1)
  return digits
}

export const requiredNameError = (value) => (text(value) ? '' : MESSAGES.fullName)

export function cnicError(value) {
  const value_ = text(value)
  if (!value_) return ''
  return /^[\d\s-]+$/.test(value_) && value_.replace(/\D/g, '').length === 13 ? '' : MESSAGES.cnic
}

export function mobileError(value) {
  const value_ = text(value)
  if (!value_) return ''
  if (/[a-z]/i.test(value_)) return MESSAGES.mobile
  return /^3\d{9}$/.test(nationalDigits(value_)) ? '' : MESSAGES.mobile
}

export function phoneError(value) {
  const value_ = text(value)
  if (!value_) return ''
  if (/[a-z]/i.test(value_)) return MESSAGES.phone
  return [9, 10].includes(nationalDigits(value_).length) ? '' : MESSAGES.phone
}

export function ibanError(value) {
  const value_ = text(value)
  if (!value_) return ''
  return /^PK[A-Z0-9]{22}$/.test(value_.replace(/[\s-]/g, '').toUpperCase()) ? '' : MESSAGES.iban
}

export function emailError(value) {
  const value_ = text(value)
  if (!value_) return ''
  return EMAIL_PATTERN.test(value_) ? '' : MESSAGES.email
}

/** "35202123" -> "35202-123": the #####-#######-# mask while typing. */
export function formatCnicInput(value) {
  const digits = String(value || '').replace(/\D/g, '').slice(0, 13)
  if (digits.length <= 5) return digits
  if (digits.length <= 12) return `${digits.slice(0, 5)}-${digits.slice(5)}`
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`
}

/** Errors for the Profile tab, keyed by field name. Empty object when valid. */
/** Bar enrolment numbers vary by council (e.g. "LHC/12345", "A-1234"); only obvious junk is refused. */
export function enrolmentError(value) {
  const value_ = text(value)
  if (!value_) return ''
  return /^[A-Za-z0-9/().\- ]{2,40}$/.test(value_) ? '' : 'Use letters, digits, spaces and / - . ( ) only (e.g. LHC/12345).'
}

export function validateProfile(values) {
  const errors = {
    full_name: requiredNameError(values.full_name),
    cnic: cnicError(values.cnic),
    phone: mobileError(values.phone),
    enrolment_number: enrolmentError(values.enrolment_number),
  }
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message))
}

/** Errors for the Invoices tab: "chamber_email", "chamber_phone", "iban_number-<index>". */
export function validateInvoice(values) {
  const errors = {
    chamber_email: emailError(values.chamber_email),
    chamber_phone: phoneError(values.chamber_phone),
  }
  ;(values.bank_accounts || []).forEach((account, index) => {
    errors[`iban_number-${index}`] = ibanError(account?.iban_number)
  })
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message))
}

// Password rules shown on Settings > Security; the server checks the same
// ones (password_rule_problems in account/serializers.py).
export const PASSWORD_RULES = [
  ['length', 'At least 8 characters', (value) => value.length >= 8],
  ['upper', 'One uppercase letter', (value) => /[A-Z]/.test(value)],
  ['lower', 'One lowercase letter', (value) => /[a-z]/.test(value)],
  ['numberOrSymbol', 'One number or special character', (value) => /[^A-Za-z]/.test(value)],
]

export function passwordRuleStatus(value) {
  const text = String(value || '')
  return PASSWORD_RULES.map(([key, label, test]) => ({ key, label, met: test(text) }))
}

export const PASSWORD_MISMATCH = 'Passwords do not match.'

/** Errors for the password form. Nothing to check when no new password is typed. */
export function validatePasswordChange({ current_password: current, new_password: next, confirm_password: confirm }) {
  if (!next && !confirm && !current) return {}
  const errors = {}
  if (!current) errors.current_password = 'Enter your current password.'
  if (passwordRuleStatus(next).some((rule) => !rule.met)) errors.new_password = 'The new password does not meet every rule below.'
  if (next !== confirm) errors.confirm_password = PASSWORD_MISMATCH
  return errors
}
