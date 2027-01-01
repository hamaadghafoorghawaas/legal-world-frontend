/** The payment id on a Safepay return address. */
export function paymentReference(pathId, search) {
  if (pathId) return pathId
  // Back-compat for in-flight checkouts built before payment_id moved into the path.
  // Safepay appends its own callback query string with a bare "?", so if payment_id
  // was itself a query param this collides into "payment_id=<id>?tracker=...".
  const fromQuery = new URLSearchParams(search).get('payment_id') || ''
  return fromQuery.split('?')[0]
}
