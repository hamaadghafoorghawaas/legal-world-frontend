/**
 * Shared Pakistan court / forum directory used by Add Case, hearing forms and
 * the Hearings & Calendar court filter. Keep in step with
 * LegalWorld/hearing/courts.py (COURT_OPTIONS), which also maps common
 * spellings ("LHC", "High Court of Sindh") to these names.
 */
export const COURT_OPTIONS = [
  'Supreme Court of Pakistan',
  'Federal Shariat Court',
  'Islamabad High Court',
  'Lahore High Court',
  'Sindh High Court',
  'Peshawar High Court',
  'Balochistan High Court',
  'District & Sessions Court',
  'Civil Court',
  'Family Court',
  'Banking Court',
  'Labor Court',
  'Anti-Terrorism Court',
  'Accountability Court',
  'Consumer Court',
]

/** The directory entry matching a typed name (case and spacing ignored), if any. */
export const matchCourtOption = (value, options = COURT_OPTIONS) => {
  const key = String(value || '').trim().replace(/\s+/g, ' ').toLowerCase()
  return key ? options.find((option) => option.toLowerCase() === key) || '' : ''
}
