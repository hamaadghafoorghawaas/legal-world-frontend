import { useEffect, useRef } from 'react'
import Sym from './Sym'

/** The new design's dialog: a form with a title, Cancel and one main button. */
function Dialog({ title, busy, onClose, onSubmit, className = '', children, footer, cancelLabel = 'Cancel', onCancel = onClose, tools }) {
  const formRef = useRef(null)
  const closeRef = useRef(null)
  useEffect(() => { closeRef.current = busy ? null : onClose })
  // Focus moves into the dialog, stays there with Tab, and goes back on close.
  useEffect(() => {
    const opener = document.activeElement
    const fields = () => [...formRef.current.querySelectorAll('button:not(:disabled), input:not(:disabled), select, textarea')].filter((item) => item.getClientRects().length)
    if (!formRef.current.contains(opener)) fields().find((item) => !item.closest('header'))?.focus()
    const onKey = (event) => {
      // Only the dialog on top listens.
      if ([...document.querySelectorAll('[role="dialog"][aria-modal]')].at(-1) !== formRef.current) return
      if (event.key === 'Escape') closeRef.current?.()
      if (event.key !== 'Tab') return
      const items = fields()
      const edge = event.shiftKey ? items[0] : items.at(-1)
      if (document.activeElement !== edge) return
      event.preventDefault()
      ;(event.shiftKey ? items.at(-1) : items[0])?.focus()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      opener?.focus?.()
    }
  }, [])
  return (
    <div className="lx-scrim" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose() }} role="presentation">
      <form aria-label={title} aria-modal="true" className={`lx-dialog ${className}`} onSubmit={(event) => { event.preventDefault(); onSubmit() }} ref={formRef} role="dialog">
        <header><h2>{title}</h2>{tools}<button aria-label="Close" className="lw-icon-btn" disabled={busy} onClick={onClose} type="button"><Sym name="close" /></button></header>
        {children}
        <footer><button className="lw-btn is-text" disabled={busy} onClick={onCancel} type="button">{cancelLabel}</button>{footer}</footer>
      </form>
    </div>
  )
}

export default Dialog
