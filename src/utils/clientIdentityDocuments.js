export const CLIENT_IDENTITY_DOCUMENT_ACCEPT = '.pdf,.png,.jpg,.jpeg'
export const CLIENT_IDENTITY_DOCUMENT_MAX_BYTES = 10 * 1024 * 1024
export const CLIENT_IDENTITY_DOCUMENT_RULE = 'PDF, PNG or JPEG · up to 10 MB'

const allowedExtensions = new Set(['pdf', 'png', 'jpg', 'jpeg'])

export function validateClientIdentityDocument(file) {
  const extension = String(file?.name || '').split('.').pop().toLowerCase()
  if (!file || !allowedExtensions.has(extension)) return 'Choose a PDF, PNG or JPEG file.'
  if (!file.size || file.size > CLIENT_IDENTITY_DOCUMENT_MAX_BYTES) return 'Choose a file up to 10 MB.'
  return ''
}
