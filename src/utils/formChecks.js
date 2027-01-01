import { nationalDigits } from './phoneNumber'

/** Stricter than the browser, which accepts an address without a full domain ("a@b"). */
export const isEmail = (value) => /^[^\s@]+@([a-z\d-]+\.)+[a-z]{2,}$/i.test(value)

export function isPhone(value) {
  if (!/^\+?[\d\s().-]+$/.test(value)) return false
  const digits = value.replace(/\D/g, '')
  const foreign = /^(\+|00)/.test(value) && !/^(\+|00)\s*92/.test(value)
  return foreign ? digits.length >= 8 && digits.length <= 15 : /^[1-9]\d{8,9}$/.test(nationalDigits(value))
}

/** Points at a field with the browser's own message. The form clears it with clearFieldProblem on input. */
export function showFieldProblem(form, [name, message]) {
  const field = form.elements[name]
  field.setCustomValidity(message)
  field.reportValidity()
}

export const clearFieldProblem = (event) => event.target.setCustomValidity('')
