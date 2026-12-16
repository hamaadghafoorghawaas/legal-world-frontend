/**
 * The one list of document types, used by the Upload page, the folder table's
 * Type filter and Details. A custom type typed on upload is kept as written and
 * appears in filters alongside these.
 */
export const DOCUMENT_TYPES = ['Pleading', 'Evidence', 'Court Order', 'Contract', 'CNIC / KYC', 'Affidavit', 'Correspondence', 'General']

/** "urgent, exhibit A" → ["urgent", "exhibit A"] (trimmed, no blanks or repeats). */
export function parseTags(value) {
  const seen = new Set()
  return String(value || '')
    .split(',')
    .map((tag) => tag.trim())
    .filter((tag) => {
      const key = tag.toLowerCase()
      if (!tag || seen.has(key)) return false
      seen.add(key)
      return true
    })
}

/** The shared types plus any custom type already used, for filter menus. */
export function documentTypeOptions(files = []) {
  const custom = files.map((file) => file.document_type).filter((type) => type && !DOCUMENT_TYPES.includes(type))
  return [...DOCUMENT_TYPES, ...new Set(custom)]
}
