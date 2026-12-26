/** A red toast for a problem. Pass a plain message, never raw server text. */
export function showErrorToast(message) {
  window.dispatchEvent(new CustomEvent('legal-world:toast', {
    detail: { message, tone: 'error' },
  }))
}

/** action: an optional link in the toast, { label, to }. */
export function showSuccessToast(message, action) {
  window.dispatchEvent(new CustomEvent('legal-world:toast', {
    detail: { message, tone: 'success', action },
  }))
}
