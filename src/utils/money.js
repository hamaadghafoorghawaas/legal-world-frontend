/**
 * Display monetary values consistently throughout the application.
 * Financial values are stored to two decimal places; the formatter intentionally
 * retains both places so a valid 50 paisa value is never visually rounded away.
 */
export function formatMoney(value, currency = 'PKR') {
  const amount = Number(value ?? 0)
  const code = String(currency || 'PKR').toUpperCase()
  const safeAmount = Number.isFinite(amount) ? amount : 0

  return `${code} ${new Intl.NumberFormat('en-PK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safeAmount)}`
}
