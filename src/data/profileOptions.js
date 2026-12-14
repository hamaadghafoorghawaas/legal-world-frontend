// Mirrors LegalWorld/account/profile_options.py: the API accepts only these values.
export const PROVINCES = [
  'Punjab', 'Sindh', 'Khyber Pakhtunkhwa', 'Balochistan', 'Islamabad Capital Territory', 'Gilgit-Baltistan', 'Azad Jammu and Kashmir',
]

export const BAR_COUNCILS = [
  'Pakistan Bar Council', 'Punjab Bar Council', 'Sindh Bar Council', 'Khyber Pakhtunkhwa Bar Council', 'Balochistan Bar Council',
  'Islamabad Bar Council', 'Gilgit-Baltistan Bar Council', 'Azad Jammu and Kashmir Bar Council',
]

export const PRACTISING_COURTS = [
  'Supreme Court of Pakistan', 'Federal Shariat Court', 'Lahore High Court', 'Sindh High Court', 'Peshawar High Court',
  'Balochistan High Court', 'Islamabad High Court', 'District & Sessions Court', 'Civil Court', 'Family Court', 'Banking Court',
  'Labour Court', 'Anti-Terrorism Court', 'Accountability Court', 'Special Court', 'Tribunal',
]

const PROVINCE_ALIASES = { ict: 'Islamabad Capital Territory', islamabad: 'Islamabad Capital Territory', kp: 'Khyber Pakhtunkhwa', kpk: 'Khyber Pakhtunkhwa', gb: 'Gilgit-Baltistan', ajk: 'Azad Jammu and Kashmir' }

/** Maps saved free text such as "ICT" or "punjab" to the list value; other text is returned unchanged. */
export function normalizeProvince(value) {
  const text = String(value || '').trim().replace(/\s+/g, ' ')
  const key = text.toLowerCase()
  return PROVINCES.find((name) => name.toLowerCase() === key) || PROVINCE_ALIASES[key] || text
}
