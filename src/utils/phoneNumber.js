// Client phone numbers are shown and stored one way: "+92 300 1234567", or
// "+92 51 1234567" for a landline. The server applies the same rules
// (billing_invoice/client_validation.py).
const TWO_DIGIT_AREA_CODES = ['21', '42', '51', '61', '91']

/** Digits after the country code: "+92 300 1234567" -> "3001234567". */
export function nationalDigits(value) {
  let digits = String(value || '').replace(/\D/g, '')
  if (digits.startsWith('0092')) digits = digits.slice(2)
  if (digits.startsWith('92')) digits = digits.slice(2)
  if (digits.startsWith('0')) digits = digits.slice(1)
  return digits
}

/** Groups the national digits; also used while a number is being typed. */
export function groupNationalDigits(digits) {
  const code = TWO_DIGIT_AREA_CODES.includes(digits.slice(0, 2)) ? 2 : 3
  return digits.length <= code ? digits : `${digits.slice(0, code)} ${digits.slice(code)}`
}

/** A stored number for display. Incomplete or foreign numbers are shown as stored. */
export function displayPhone(value) {
  const text = String(value || '').trim()
  if (/[a-z]/i.test(text) || (text.startsWith('+') && !/^\+\s*92/.test(text))) return text
  const digits = nationalDigits(text)
  return /^[1-9]\d{8,9}$/.test(digits) ? `+92 ${groupNationalDigits(digits)}` : text
}
