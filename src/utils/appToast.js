/** A red toast for a problem. Pass a plain message, never raw server text. */
export function showErrorToast(message) {
  window.dispatchEvent(new CustomEvent('legal-world:toast', {
    detail: { message, tone: 'error' },
  }))
}

export function showSuccessToast(message) {
  window.dispatchEvent(new CustomEvent('legal-world:toast', {
    detail: { message, tone: 'success' },
  }))
}
