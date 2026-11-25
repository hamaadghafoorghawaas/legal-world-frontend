export const RESULT_LABELS = {
  no_match: 'No matches',
  'No matches': 'No matches',
  'No Matches': 'No matches',
  review_match: 'Review match',
  'Review match': 'Review match',
  priority_review: 'Priority review',
  'Priority review': 'Priority review',
}

export const emptyConflictForm = {
  clientId: '',
  clientName: '',
  opposingParties: [],
  relatedParties: [],
  matterType: '',
  clientCnic: '',
  opposingCnic: '',
  identifierType: 'NTN',
  identifierValue: '',
}

export const resultLabel = (check = {}) => {
  if (RESULT_LABELS[check.result]) return RESULT_LABELS[check.result]
  if (check.risk === 'Clear' || check.matches?.length === 0) return 'No matches'
  if (check.risk === 'High Risk' || check.matches?.some((match) => match.severity === 'priority_review')) return 'Priority review'
  return 'Review match'
}

export const resultTone = (value) => {
  const label = typeof value === 'string' ? (RESULT_LABELS[value] || value) : resultLabel(value)
  return label === 'No matches' ? 'success' : label === 'Priority review' ? 'orange' : 'purple'
}

export const decisionLabel = (value) => {
  if (value === 'Approved') return 'Proceed'
  if (['Review', 'Hold', 'Partner Review'].includes(value)) return 'Needs review'
  return value || 'Not decided'
}

export const decisionValue = (value) => decisionLabel(value) === 'Not decided' ? '' : decisionLabel(value)

export const decisionApiValue = (value) => value === 'Proceed' ? 'Approved' : value === 'Needs review' ? 'Review' : value

export const matchKey = (match, index) => `${match.source_type}-${match.source_id}-${index}`

export const humanize = (value, fallback = 'Not available') => {
  if (!value) return fallback
  return String(value)
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

export const formatConflictDate = (value, includeTime = false) => {
  if (!value) return 'Not available'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(undefined, includeTime
    ? { dateStyle: 'medium', timeStyle: 'short' }
    : { dateStyle: 'medium' }).format(date)
}

export const maskCnic = (value) => {
  const digits = String(value || '').replace(/\D/g, '')
  if (!digits) return 'Not provided'
  if (digits.length < 6) return `${digits.slice(0, 2)}•••`
  return `${digits.slice(0, 5)}-•••••••-${digits.slice(-1)}`
}

export const validateCnic = (value) => {
  if (!String(value || '').trim()) return ''
  if (!/^[\d-]+$/.test(value) || String(value).replaceAll('-', '').length !== 13) {
    return 'Enter 13 digits. Hyphens are optional.'
  }
  return ''
}

export const toList = (value) => {
  if (Array.isArray(value)) return value
  if (value === null || value === undefined || value === '') return []
  if (typeof value === 'object') return value.name ? [value.name] : []
  if (typeof value !== 'string') return []
  const trimmed = value.trim()
  if (!trimmed) return []
  try {
    const parsed = JSON.parse(trimmed)
    if (parsed !== trimmed) return toList(parsed)
  } catch {
    // Legacy text values are comma-separated rather than JSON.
  }
  return trimmed.split(',').map((item) => item.trim()).filter(Boolean)
}

const cleanNames = (value) => {
  const names = toList(value).flatMap((item) => {
    if (item && typeof item === 'object') return toList(item)
    return toList(String(item || ''))
  })
  return names.reduce((result, name) => {
    const cleanName = String(name || '').trim()
    if (cleanName && !result.some((item) => item.toLocaleLowerCase() === cleanName.toLocaleLowerCase())) result.push(cleanName)
    return result
  }, [])
}

export const formFromCheck = (check = {}) => {
  const companyIdentifier = check.company_identifier || (check.ntn
    ? { type: 'NTN', value: check.ntn }
    : check.seck_or_registration ? { type: 'SECP', value: check.seck_or_registration } : null)
  const relatedParties = toList(check.related_parties)
    .map((party) => typeof party === 'object'
      ? { name: String(party.name || '').trim(), side: party.side === 'opposing' ? 'opposing' : 'client' }
      : { name: String(party || '').trim(), side: 'client' })
    .filter((party) => party.name)

  return {
    clientId: check.prospective_client_id ? String(check.prospective_client_id) : '',
    clientName: check.client_name || check.client || '',
    opposingParties: cleanNames(toList(check.opposing_parties).length ? check.opposing_parties : check.opposing_party),
    relatedParties,
    matterType: check.matter_type === 'General' ? '' : check.matter_type || '',
    clientCnic: check.client_cnic || '',
    opposingCnic: check.opposing_cnic || '',
    identifierType: companyIdentifier?.type || 'NTN',
    identifierValue: companyIdentifier?.value || '',
  }
}

export const partyPayload = (form, opposingDraft = '') => {
  const opposingParties = cleanNames([...toList(form.opposingParties), opposingDraft])
  const relatedParties = toList(form.relatedParties)
    .map((party) => ({ name: String(party.name || '').trim(), side: party.side === 'opposing' ? 'opposing' : 'client' }))
    .filter((party) => party.name)
  const identifierValue = String(form.identifierValue || '').trim()

  return {
    prospective_client_id: form.clientId ? Number(form.clientId) : null,
    client_name: String(form.clientName || '').trim(),
    opposing_parties: opposingParties,
    related_parties: relatedParties,
    matter_type: form.matterType || 'General',
    client_cnic: String(form.clientCnic || '').trim(),
    opposing_cnic: String(form.opposingCnic || '').trim(),
    company_identifier: identifierValue ? { type: form.identifierType || 'NTN', value: identifierValue } : null,
  }
}

export const partyFingerprint = (form, opposingDraft = '') => JSON.stringify(partyPayload(form, opposingDraft))
