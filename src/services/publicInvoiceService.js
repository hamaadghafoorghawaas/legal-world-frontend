import { baseUrl } from '../@utils/constants'

const PUBLIC_INVOICE_ERROR = 'This invoice link is invalid or has expired'

export async function fetchPublicInvoice(token) {
  try {
    const response = await fetch(`${baseUrl}/public/invoices/${encodeURIComponent(token)}/`, {
      method: 'GET',
      credentials: 'omit',
      headers: { Accept: 'application/json' },
      referrerPolicy: 'no-referrer',
    })
    if (!response.ok) throw new Error(PUBLIC_INVOICE_ERROR)
    return await response.json()
  } catch {
    throw new Error(PUBLIC_INVOICE_ERROR)
  }
}

export async function fetchLegacyPublicInvoice(invoiceId, accessToken) {
  try {
    const response = await fetch(
      `${baseUrl}/billing-invoice/invoices/${encodeURIComponent(invoiceId)}/public-pdf/?access=${encodeURIComponent(accessToken)}`,
      {
        method: 'GET',
        credentials: 'omit',
        headers: { Accept: 'application/json' },
        referrerPolicy: 'no-referrer',
      },
    )
    if (!response.ok) throw new Error(PUBLIC_INVOICE_ERROR)
    return await response.json()
  } catch {
    throw new Error(PUBLIC_INVOICE_ERROR)
  }
}

export { PUBLIC_INVOICE_ERROR }
