import { useEffect, useState } from 'react'
import Dialog from '../../components/Dialog'
import Sym from '../../components/Sym'
import { dayParts } from './caseData'

/** Outlined choices; the chosen ones are filled and ticked. Options: values or [value, label] pairs. */
export function Chips({ label, options, value, onPick }) {
  const chosen = Array.isArray(value) ? value : [value]
  return (
    <div aria-label={label} className="cl-filters cs-chips" role="group">
      {options.map((option) => (Array.isArray(option) ? option : [option, option])).map(([key, text]) => (
        <button aria-pressed={chosen.includes(key)} key={key} onClick={() => onPick(key)} type="button">{chosen.includes(key) && <Sym name="check" size={18} />}{text}</button>
      ))}
    </div>
  )
}

export function Chip({ tone, icon, children }) {
  return <span className={`lw-chip ${tone ? `tone-${tone}` : ''}`}><Sym name={icon} size={16} />{children}</span>
}

export function DateTile({ value }) {
  const [day, month] = dayParts(value)
  return <span className="cs-date"><b>{day}</b><small>{month}</small></span>
}

/** The message at the bottom of the page: { text, action: { label, run } }. */
export function Snack({ snack, onClose }) {
  useEffect(() => {
    if (!snack) return undefined
    const timer = setTimeout(onClose, snack.action ? 8000 : 4000)
    return () => clearTimeout(timer)
  // A new message starts a new timer; a re-render of the page does not.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snack])
  if (!snack) return null
  return (
    <div className="lw-snack" role={snack.error ? 'alert' : 'status'}>
      <span>{snack.text}</span>
      {snack.action && <button onClick={() => { onClose(); snack.action.run() }} type="button">{snack.action.label}</button>}
      <button aria-label="Dismiss" onClick={onClose} type="button"><Sym name="close" size={20} /></button>
    </div>
  )
}

/** A small "are you sure" dialog. "run" does the work; a failure stays in the dialog. */
export function Confirm({ title, children, confirm, busyLabel = 'Saving…', cancelLabel, run, onClose }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async () => {
    setBusy(true)
    setError('')
    try {
      await run()
      onClose()
    } catch (reason) {
      setError(reason.message)
      setBusy(false)
    }
  }
  return (
    <Dialog busy={busy} cancelLabel={cancelLabel} className="is-small" footer={<button className="lw-btn is-primary" disabled={busy} type="submit">{busy ? busyLabel : confirm}</button>} onClose={onClose} onSubmit={submit} title={title}>
      <p>{children}</p>
      {error && <p className="is-alert" role="alert">{error}</p>}
    </Dialog>
  )
}

/** The heading of one tab: title, a line of detail, and its actions. */
export function TabHead({ title, detail, children }) {
  return <header className="cs-tab-head"><div><h2>{title}</h2><p>{detail}</p></div>{children && <div className="cl-actions">{children}</div>}</header>
}
