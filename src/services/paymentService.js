import { baseUrl, getAuthHeaders } from '../@utils/constants'

function getErrorMessage(data, fallback) {
  if (!data || typeof data !== 'object') return fallback
  if (data.detail || data.message || data.error) return data.detail || data.message || data.error

  const firstValue = Object.values(data)[0]
  if (Array.isArray(firstValue) && firstValue[0]) return firstValue[0]
  if (typeof firstValue === 'string') return firstValue
  return fallback
}

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      ...getAuthHeaders().headers,
      ...options.headers,
    },
  })
  const contentType = response.headers.get('content-type') || ''
  const data = contentType.includes('application/json') ? await response.json().catch(() => ({})) : await response.text()

  if (!response.ok) {
    throw new Error(getErrorMessage(typeof data === 'string' ? { message: data } : data, 'Unable to process payment.'))
  }

  return data
}

export async function completeUserPayment(payload) {
  return request('/payment/complete/', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}
