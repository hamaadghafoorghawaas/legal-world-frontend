export function showSuccessToast(message) {
  window.dispatchEvent(new CustomEvent('legal-world:toast', {
    detail: { message, tone: 'success' },
  }))
}
