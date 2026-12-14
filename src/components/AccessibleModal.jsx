import { X } from 'lucide-react'
import useModalFocus from '../hooks/useModalFocus'

/**
 * A modal panel with dialog semantics: labelled by its title, focus kept
 * inside while open, Escape and a visible close button to close it.
 */
export default function AccessibleModal({ title, titleId, onClose, canClose = true, className = '', children }) {
  const dialogRef = useModalFocus({ onClose, canClose })
  return (
    <div className="action-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && canClose) onClose() }}>
      <section aria-labelledby={titleId} aria-modal="true" className={`action-modal ${className}`} ref={dialogRef} role="dialog" tabIndex={-1}>
        <button aria-label={`Close ${title}`} className="accessible-modal-close" disabled={!canClose} onClick={onClose} type="button"><X aria-hidden="true" size={18} /></button>
        {children}
      </section>
    </div>
  )
}
