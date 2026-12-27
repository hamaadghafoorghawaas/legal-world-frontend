import { formatDate } from './datePreferences'

/** The server counts AI tokens per calendar month, so they start again on the 1st. "Resets 01 Jan 2027", or '' when unknown. */
export function tokenReset(periodStart) {
  const [year, month] = String(periodStart || '').split('-').map(Number)
  if (!year || !month) return ''
  return `Resets ${formatDate(month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`)}`
}
