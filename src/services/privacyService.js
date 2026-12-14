// Settings > Privacy & account.
import { baseUrl, getAuthHeaders } from '../@utils/constants'

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, { ...options, headers: getAuthHeaders() })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(data.detail || 'Something went wrong. Please try again.')
    const fields = Object.fromEntries(Object.entries(data).filter(([key]) => key !== 'detail').map(([key, value]) => [key, Array.isArray(value) ? value[0] : String(value)]))
    if (Object.keys(fields).length) error.fields = fields
    throw error
  }
  return data
}

export const fetchPrivacy = () => request('/account/privacy/')

export const requestAccountDeletion = ({ password, confirmation }) => request('/account/privacy/deletion/', { method: 'POST', body: JSON.stringify({ password, confirmation }) })

export const cancelAccountDeletion = () => request('/account/privacy/deletion/', { method: 'DELETE' })

/** Signs out every other session; this tab keeps working with the new token. */
export async function signOutOtherSessions() {
  const data = await request('/account/privacy/sign-out-others/', { method: 'POST' })
  if (data.access_token) {
    window.localStorage.setItem('access_token', data.access_token)
    window.localStorage.setItem('token', data.access_token)
  }
  return data.overview
}

/** Downloads the JSON export. Resolves to null (nothing on screen changes). */
export async function downloadDataExport() {
  const response = await fetch(`${baseUrl}/account/privacy/export/`, { headers: getAuthHeaders() })
  if (!response.ok) throw new Error('Unable to export your data. Please try again.')
  const blob = await response.blob()
  const name = /filename="([^"]+)"/.exec(response.headers.get('Content-Disposition') || '')?.[1] || 'legal-world-export.json'
  const url = URL.createObjectURL(blob)
  const link = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.append(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
  return null
}
