import { useState } from 'react'
import { Download, Loader2, Paperclip } from 'lucide-react'
import { downloadFeedbackAttachment } from '../services/feedbackService'

const formatSize = (bytes) => {
  const value = Number(bytes) || 0
  if (value >= 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} MB`
  if (value >= 1024) return `${Math.round(value / 1024)} KB`
  return `${value} B`
}

/** Files attached to a feedback ticket, each downloaded through the API. */
function FeedbackAttachments({ attachments = [] }) {
  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState('')
  if (!attachments.length) return null

  const download = async (attachment) => {
    setBusyId(attachment.id)
    setError('')
    try {
      await downloadFeedbackAttachment(attachment.id, attachment.original_filename || 'attachment')
    } catch (downloadError) {
      setError(downloadError.message)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section className="feedback-attachments" aria-label="Attachments">
      <h3><Paperclip size={15} />Attachments ({attachments.length})</h3>
      <ul>
        {attachments.map((attachment) => (
          <li key={attachment.id}>
            <span className="feedback-attachment-name">{attachment.original_filename || 'Attachment'}</span>
            <small>{formatSize(attachment.file_size)}</small>
            <button className="secondary-button" disabled={busyId === attachment.id} onClick={() => download(attachment)} type="button">
              {busyId === attachment.id ? <Loader2 size={14} /> : <Download size={14} />}Download
            </button>
          </li>
        ))}
      </ul>
      {error && <p role="alert">{error}</p>}
    </section>
  )
}

export default FeedbackAttachments
