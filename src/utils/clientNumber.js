/**
 * The client's reference number (CL-029 for client 29). The server sends it as
 * client_number; this keeps every screen on the same format, and the client
 * list search finds it.
 */
export function displayClientNumber(client) {
  if (client?.client_number) return client.client_number
  const id = Number(client?.id)
  return Number.isInteger(id) && id > 0 ? `CL-${String(id).padStart(3, '0')}` : ''
}
