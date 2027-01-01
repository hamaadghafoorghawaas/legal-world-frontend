export const CLIENT_IDENTITY_DOCUMENT_ACCEPT = '.pdf,.png,.jpg,.jpeg'
export const CLIENT_IDENTITY_DOCUMENT_MAX_BYTES = 10 * 1024 * 1024
export const CLIENT_IDENTITY_DOCUMENT_RULE = 'PDF, PNG or JPEG · up to 10 MB'

export const COMPANY_DOCUMENT_ACCEPT = '.pdf,.doc,.docx,.png,.jpg,.jpeg'

function problemWith(file, accept, message) {
  const extension = `.${String(file?.name || '').split('.').pop().toLowerCase()}`
  if (!file || !accept.split(',').includes(extension)) return message
  if (!file.size || file.size > CLIENT_IDENTITY_DOCUMENT_MAX_BYTES) return 'Choose a file up to 10 MB.'
  return ''
}

// The server checks the same rules, and the content of the file as well.
export const validateClientIdentityDocument = (file) => problemWith(file, CLIENT_IDENTITY_DOCUMENT_ACCEPT, 'Choose a PDF, PNG or JPEG file.')
export const validateCompanyDocument = (file) => problemWith(file, COMPANY_DOCUMENT_ACCEPT, 'Choose a PDF, Word, PNG or JPEG file.')
