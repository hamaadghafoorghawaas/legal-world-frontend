import { useState } from 'react'
import Dialog from '../../components/Dialog'
import { archiveClient, updateClientStatus } from '../../services/clientService'
import { showSuccessToast } from '../../utils/appToast'
import { isArchived } from './clientData'

function ArchiveDialog({ client, onClose, onDone }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const restore = isArchived(client)
  const confirm = async () => {
    setBusy(true)
    setError('')
    try {
      if (restore) await updateClientStatus(client.id, 'Active')
      else await archiveClient(client.id)
      showSuccessToast(restore ? 'Client restored.' : 'Client archived.')
      onDone()
    } catch (reason) {
      setError(reason.message || 'Could not save this change. Try again.')
      setBusy(false)
    }
  }
  return (
    <Dialog busy={busy} className="is-small" footer={<button className="lw-btn is-primary" disabled={busy} type="submit">{busy ? 'Saving…' : restore ? 'Restore client' : 'Archive client'}</button>} onClose={onClose} onSubmit={confirm} title={restore ? 'Restore this client?' : 'Archive this client?'}>
      <p>{restore ? `${client.name} will be an active client again.` : `${client.name} moves to archived clients. Cases, documents and invoices are kept, and you can restore the client anytime.`}</p>
      {error && <p className="is-alert" role="alert">{error}</p>}
    </Dialog>
  )
}

export default ArchiveDialog
