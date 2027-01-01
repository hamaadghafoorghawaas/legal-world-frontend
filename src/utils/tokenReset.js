import { formatTokens } from '../data/workspaceAccess'
import { formatDate } from './datePreferences'

/** The server counts AI tokens per calendar month, so they start again on the 1st. "Resets 01 Jan 2027", or '' when unknown. */
export function tokenReset(periodStart) {
  const [year, month] = String(periodStart || '').split('-').map(Number)
  if (!year || !month) return ''
  return `Resets ${formatDate(month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`)}`
}

/**
 * AI use as customers see it: the share of this month's allowance, not a token count.
 * `percent` is null when the plan has no fixed allowance, and `label` is then the plain count.
 */
export function tokenShare(summary) {
  const used = Math.max(0, Number(summary?.used_tokens) || 0)
  const allowance = Number(summary?.allocated_tokens) || 0
  if (allowance <= 0) return { percent: null, label: `${formatTokens(used)} tokens used` }
  const exact = Math.min((used / allowance) * 100, 100)
  // Never round up to 100% while some of the allowance is left.
  const percent = exact > 99 ? Math.floor(exact) : Math.round(exact)
  return { percent, label: used > 0 && exact < 1 ? 'Less than 1% used' : `${percent}% used` }
}
