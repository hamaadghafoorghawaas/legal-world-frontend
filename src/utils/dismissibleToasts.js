const AUTO_DISMISS_MS = 6000
const SWIPE_DISMISS_DISTANCE = 64
const timers = new WeakMap()

function dismissToast(toast, direction = 1) {
  window.clearTimeout(timers.get(toast))
  toast.style.setProperty('--toast-exit-x', `${direction * 130}%`)
  toast.classList.add('is-dismissing')
  window.setTimeout(() => {
    toast.hidden = true
  }, 240)
}

function armAutoDismiss(toast) {
  window.clearTimeout(timers.get(toast))
  toast.hidden = false
  toast.classList.remove('is-dismissing', 'is-dragging', 'is-returning')
  toast.style.removeProperty('--toast-drag-x')
  toast.style.removeProperty('--toast-drag-opacity')
  const timer = window.setTimeout(() => dismissToast(toast), AUTO_DISMISS_MS)
  timers.set(toast, timer)
}

function makeToastDismissible(toast) {
  if (!(toast instanceof HTMLElement)) return

  if (toast.dataset.dismissibleToast !== 'true') {
    toast.dataset.dismissibleToast = 'true'
    let startX = 0
    let startY = 0
    let dragX = 0
    let dragging = false

    toast.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return
      startX = event.clientX
      startY = event.clientY
      dragX = 0
      dragging = true
      toast.classList.remove('is-returning')
      toast.classList.add('is-dragging')
      toast.setPointerCapture?.(event.pointerId)
    })

    toast.addEventListener('pointermove', (event) => {
      if (!dragging) return
      const nextX = event.clientX - startX
      const nextY = event.clientY - startY
      if (Math.abs(nextY) > Math.abs(nextX) && Math.abs(nextY) > 10) return
      dragX = nextX
      toast.style.setProperty('--toast-drag-x', `${dragX}px`)
      toast.style.setProperty('--toast-drag-opacity', String(Math.max(0.3, 1 - Math.abs(dragX) / 180)))
    })

    const finishSwipe = (event) => {
      if (!dragging) return
      dragging = false
      toast.releasePointerCapture?.(event.pointerId)
      toast.classList.remove('is-dragging')

      if (Math.abs(dragX) >= SWIPE_DISMISS_DISTANCE) {
        dismissToast(toast, dragX < 0 ? -1 : 1)
        return
      }

      toast.classList.add('is-returning')
      toast.style.removeProperty('--toast-drag-x')
      toast.style.removeProperty('--toast-drag-opacity')
      window.setTimeout(() => toast.classList.remove('is-returning'), 220)
    }

    toast.addEventListener('pointerup', finishSwipe)
    toast.addEventListener('pointercancel', finishSwipe)
  }

  armAutoDismiss(toast)
}

export function installDismissibleToasts() {
  if (typeof window === 'undefined' || !document.body) return

  document.querySelectorAll('.action-toast').forEach(makeToastDismissible)

  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      if (mutation.type === 'characterData') {
        const toast = mutation.target.parentElement?.closest('.action-toast')
        if (toast) armAutoDismiss(toast)
        return
      }

      mutation.addedNodes.forEach((node) => {
        if (!(node instanceof HTMLElement)) return
        if (node.matches('.action-toast')) makeToastDismissible(node)
        node.querySelectorAll?.('.action-toast').forEach(makeToastDismissible)
      })
    })
  })

  observer.observe(document.body, { childList: true, characterData: true, subtree: true })
}
