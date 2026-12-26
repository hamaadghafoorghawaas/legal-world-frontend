import { useRef, useState } from 'react'
import { BLANK, createTicket, feedbackErrors } from './feedbackData'
import useTicketFiles from './useTicketFiles'

const newKey = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`

/** The state behind the New feedback page and the "Report a problem" panel. "root" is the ref of the form. */
function useFeedbackForm(start, onSent, root) {
  const [initial] = useState({ ...BLANK, ...start })
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState({})
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  // Set once the ticket exists but some of its files are still missing.
  const [ticket, setTicket] = useState(null)
  const files = useTicketFiles()
  const running = useRef(false)
  // One key for each version of the text: sending the same text again returns the first ticket.
  const key = useRef('')

  const set = (next) => {
    key.current = ''
    setValues((current) => ({ ...current, ...next }))
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([name]) => !(name in next))))
    setProblem('')
  }
  const reset = () => { key.current = ''; setValues({ ...BLANK }); setErrors({}); setProblem(''); files.clear() }

  const submit = async () => {
    if (running.current) return
    const found = ticket ? {} : feedbackErrors(values)
    const missing = Object.keys(found)
    const refused = files.rows.some((row) => row.status === 'refused')
    if (missing.length || refused) {
      setErrors(found)
      setProblem(missing.length ? `Check ${missing.length} required ${missing.length === 1 ? 'field' : 'fields'} to send your feedback.` : 'Remove the files that cannot be sent.')
      setTimeout(() => {
        const field = missing.length && root.current?.querySelector(`[name="${missing[0]}"]`)
        field?.closest('.cl-field')?.scrollIntoView({ block: 'center' })
        field?.focus({ preventScroll: true })
      }, 0)
      return
    }
    running.current = true
    setBusy(true)
    setProblem('')
    let made = ticket
    try {
      if (!made) {
        key.current ||= newKey()
        made = await createTicket(values, key.current)
        setTicket(made)
      }
      const failed = await files.send(made.id)
      if (failed) setProblem(`Ticket ${made.ticket_number} was created, but ${failed === 1 ? 'one file' : `${failed} files`} did not upload.`)
      else onSent(made)
    } catch (error) {
      setProblem(error instanceof TypeError ? 'Your feedback was not sent. Check your connection and try again.' : error.message)
    } finally {
      running.current = false
      setBusy(false)
    }
  }
  const isDirty = !ticket && (files.rows.length > 0 || Object.keys(BLANK).some((name) => values[name] !== initial[name]))
  return { values, errors, problem, busy, ticket, files, isDirty, set, reset, submit }
}

export default useFeedbackForm
