import { authHeaders, baseUrl } from '../@utils/constants'

export const SEARCH_MIN_LENGTH = 2

// Order the groups appear in the top-bar search panel.
export const SEARCH_GROUPS = [
  ['cases', 'Cases'],
  ['clients', 'Clients'],
  ['documents', 'Documents'],
  ['folders', 'Folders'],
]

export async function globalSearch(query, { limit = 5, signal } = {}) {
  const params = new URLSearchParams({ q: query, limit: String(limit) })
  const response = await fetch(`${baseUrl}/search/?${params}`, {
    headers: { 'Content-Type': 'application/json', ...authHeaders.headers },
    signal,
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.detail || 'Search is unavailable right now.')
  return data
}
