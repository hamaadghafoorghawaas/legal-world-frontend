import { useRef, useState } from 'react'
import { attachmentError } from '../../data/feedbackOptions'
import { uploadFeedbackAttachment } from '../../services/feedbackService'

const newId = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`

/** Files waiting to be added to a ticket. Row: { id, file, status: waiting | uploading | done | failed | refused, error }. */
function useTicketFiles() {
  const [rows, setRows] = useState([])
  const latest = useRef([])
  const change = (update) => { latest.current = update(latest.current); setRows(latest.current) }
  const patch = (id, values) => change((list) => list.map((row) => (row.id === id ? { ...row, ...values } : row)))

  const add = (files) => change((list) => [...list, ...Array.from(files || [])
    .filter((file) => !list.some((row) => row.file.name === file.name && row.file.size === file.size && row.file.lastModified === file.lastModified))
    .map((file) => { const error = attachmentError(file); return { id: newId(), file, status: error ? 'refused' : 'waiting', error } })])
  const remove = (id) => change((list) => list.filter((row) => row.id !== id))
  const clear = () => change(() => [])

  /** Sends what is not sent yet, one after another. Returns how many files did not go through. */
  const send = async (ticketId) => {
    for (const row of latest.current.filter((item) => ['waiting', 'failed'].includes(item.status))) {
      patch(row.id, { status: 'uploading', error: '' })
      try {
        const body = new FormData()
        body.append('file', row.file)
        await uploadFeedbackAttachment(ticketId, body)
        patch(row.id, { status: 'done' })
      } catch (error) {
        patch(row.id, { status: 'failed', error: error.message || 'The upload did not finish.' })
      }
    }
    return latest.current.filter((row) => row.status === 'failed').length
  }
  return { rows, add, remove, clear, send }
}

export default useTicketFiles
