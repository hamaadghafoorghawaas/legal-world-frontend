// fetch() rejects with a TypeError when the server cannot be reached; its own text ("Failed to fetch") means nothing to a visitor.
export function requestErrorMessage(error, fallback) {
  if (error instanceof TypeError) return 'Could not connect. Please check your internet connection and try again.'
  return error?.message || fallback
}
