import { useEffect, useRef } from 'react'

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

export default function useModalFocus({ onClose, canClose = true, returnFocusElement = null }) {
  const dialogRef = useRef(null)
  const closeRef = useRef(onClose)
  const canCloseRef = useRef(canClose)
  const returnFocusRef = useRef(returnFocusElement || (typeof document !== 'undefined' ? document.activeElement : null))

  useEffect(() => { closeRef.current = onClose }, [onClose])
  useEffect(() => { canCloseRef.current = canClose }, [canClose])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return undefined
    const elementToRestore = returnFocusRef.current

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const focusable = [...dialog.querySelectorAll(FOCUSABLE)]
    ;(focusable[0] || dialog).focus()

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && canCloseRef.current) {
        event.preventDefault()
        closeRef.current?.()
        return
      }
      if (event.key !== 'Tab') return
      const candidates = [...dialog.querySelectorAll(FOCUSABLE)].filter((element) => !element.hidden)
      if (!candidates.length) {
        event.preventDefault()
        dialog.focus()
        return
      }
      const first = candidates[0]
      const last = candidates[candidates.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      if (elementToRestore instanceof HTMLElement && document.contains(elementToRestore)) {
        elementToRestore.focus()
      }
    }
  }, [])

  return dialogRef
}
