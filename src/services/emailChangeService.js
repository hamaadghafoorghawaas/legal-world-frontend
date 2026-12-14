import { baseUrl, getAuthHeaders } from '../@utils/constants'

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, { ...options, headers: getAuthHeaders() })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(data.detail || 'Something went wrong. Please try again.')
    error.fields = Object.fromEntries(Object.entries(data).filter(([key]) => key !== 'detail').map(([key, value]) => [key, Array.isArray(value) ? value[0] : String(value)]))
    throw error
  }
  return data
}

export const fetchPendingEmailChange = () => request('/account/email/change/')
export const requestEmailChange = (newEmail, password) => request('/account/email/change/', { method: 'POST', body: JSON.stringify({ new_email: newEmail, password }) })
export const cancelEmailChange = () => request('/account/email/change/', { method: 'DELETE' })
export const verifyEmailChange = (otp) => request('/account/email/change/verify/', { method: 'POST', body: JSON.stringify({ otp }) })
