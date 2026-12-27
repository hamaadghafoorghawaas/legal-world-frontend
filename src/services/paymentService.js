import { baseUrl, getAuthHeaders } from '../@utils/constants'

function getErrorMessage(data, fallback) {
  if (!data || typeof data !== 'object') return fallback
  if (data.detail || data.message || data.error) return data.detail || data.message || data.error

  const firstValue = Object.values(data)[0]
  if (Array.isArray(firstValue) && firstValue[0]) return firstValue[0]
  if (typeof firstValue === 'string') return firstValue
  return fallback
}

export class PaymentApiError extends Error {
  constructor(message, { code = '', data = {}, status = 0 } = {}) {
    super(message)
    this.name = 'PaymentApiError'
    this.code = code
    this.data = data
    this.status = status
  }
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
    const payload = typeof data === 'string' ? { message: data } : data
    throw new PaymentApiError(getErrorMessage(payload, 'Unable to process payment.'), {
      code: payload?.code || '',
      data: payload,
      status: response.status,
    })
  }

  return data
}

export async function createSafepayCheckout(planKey, billingCycle, seats = 1) {
  return request('/payment/safepay/checkout/', {
    method: 'POST',
    body: JSON.stringify({ plan_key: planKey, billing_cycle: billingCycle, seats }),
  })
}

export function fetchSafepayPaymentStatus(paymentId) {
  return request(`/payment/safepay/payments/${encodeURIComponent(paymentId)}/status/`)
}

export function fetchCurrentAccount() {
  return request('/account/me/')
}

export async function beginSafepayCheckout(planKey, billingCycle, seats = 1) {
  const payment = await createSafepayCheckout(planKey, billingCycle, seats)
  if (!payment.checkout_url) {
    throw new PaymentApiError('Safepay checkout is not ready yet. Please try again.', {
      code: 'checkout_not_ready',
      data: payment,
    })
  }
  window.sessionStorage.setItem('legal-world-pending-payment', JSON.stringify({
    id: payment.id,
    plan_key: payment.plan_key,
    billing_cycle: payment.billing_cycle,
    created_at: payment.created_at,
  }))
  window.location.assign(payment.checkout_url)
  return payment
}

export async function retrySafepayCheckout(payment) {
  if (!payment?.checkout_url) throw new PaymentApiError('This checkout can no longer be opened.')
  window.location.assign(payment.checkout_url)
}

export async function createCheckoutFromPayload(payload) {
  return beginSafepayCheckout(payload.plan_key, payload.billing_cycle, payload.seats || 1)
}

export async function postPaymentAction(path, payload) {
  return request(path, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}
