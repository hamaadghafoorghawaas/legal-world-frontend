import { baseUrl, getAuthHeaders, isLoggedIn } from '../@utils/constants'

/**
 * The Library: Legal Knowledge for the lawyer using the app. Records are
 * read-only; the one thing a reader changes is their own bookmarks.
 *
 * Every endpoint here is under `library/`, never `admin/`. The server draws
 * the same line, and the separation is worth keeping visible on both sides:
 * `admin/` is where the writing endpoints live.
 */

// baseUrl already ends in /api -- adding it again gave /api/api/ and a 404.
const API = `${baseUrl}/legal-knowledge/library`

function message(data, fallback) {
  if (!data || typeof data !== 'object') return fallback
  return data.detail || data.message || data.error || fallback
}

async function get(path, fallback, method = 'GET') {
  const response = await fetch(`${API}${path}`, { method, headers: getAuthHeaders() })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const failure = new Error(message(data, fallback))
    failure.status = response.status
    throw failure
  }
  return data
}

/** Counts per record type and the newest records, for the landing page. */
export function fetchLibraryOverview() {
  return get('/overview/', 'The Library could not be loaded.')
}

/**
 * Search, or browse when `q` is empty.
 *
 * `recordTypes` repeats the parameter, which is what the view reads; an
 * unknown value is dropped by the server rather than rejected, so a stale
 * bookmark still returns results.
 */
export function searchLibrary({
  q = '', recordTypes = [], jurisdiction = '', court = '', year = '',
  page = 1, pageSize = 20, sort = '', filters = {}, grouped = false,
} = {}) {
  const params = new URLSearchParams()
  if (q) params.set('q', q)
  recordTypes.filter(Boolean).forEach((type) => params.append('record_type', type))
  if (jurisdiction) params.set('jurisdiction', jurisdiction)
  if (court) params.set('court', court)
  if (year) params.set('year', year)
  if (sort) params.set('sort', sort)
  Object.entries(filters).forEach(([name, value]) => { if (value) params.set(name, value) })
  if (grouped) params.set('grouped', '1')
  params.set('page', String(page))
  params.set('page_size', String(pageSize))
  return get(`/search/?${params.toString()}`, 'The search could not be completed.')
}

/** What each filter offers, with counts, and how many records are saved. */
export function fetchLibraryFacets(filters = {}) {
  const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value))
  return get(`/facets/?${params.toString()}`, 'The filters could not be loaded.')
}

/** The records this user saved, latest first. */
export function fetchSavedRecords(page = 1) {
  return get(`/saved/?page=${page}`, 'Your saved items could not be loaded.')
}

/** Save or unsave a record. Safe to repeat. */
export function setLibraryBookmark(documentId, saved) {
  return get(
    `/records/${documentId}/bookmark/`,
    saved ? 'This record could not be saved.' : 'This record could not be removed from saved items.',
    saved ? 'PUT' : 'DELETE',
  )
}

/** One record in full: text, provisions, judgment details, related records. */
export function fetchLibraryRecord(documentId) {
  return get(`/records/${documentId}/`, 'This record could not be opened.')
}

/**
 * The original file as a blob.
 *
 * Fetched rather than linked because the endpoint authenticates with a
 * Bearer token and an `<iframe src>` cannot send a header. It also keeps the
 * stored path off the page: media is served without a permission check, so a
 * path in the markup would be a way around this endpoint entirely.
 */
export async function fetchLibraryRecordFile(documentId, { download = false } = {}) {
  const token = isLoggedIn()
  const response = await fetch(
    `${API}/records/${documentId}/file/${download ? '?download=1' : ''}`,
    { headers: token ? { Authorization: `Bearer ${token}` } : {} },
  )
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(message(data, 'The original file could not be opened.'))
  }
  return response.blob()
}

/** Save the original to disk, under the name it was uploaded with. */
export async function downloadLibraryRecord(documentId, filename) {
  const blob = await fetchLibraryRecordFile(documentId, { download: true })
  const url = window.URL.createObjectURL(blob)
  const anchor = window.document.createElement('a')
  anchor.href = url
  anchor.download = filename || 'document'
  window.document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.URL.revokeObjectURL(url)
}
