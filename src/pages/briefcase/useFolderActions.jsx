import { useRef, useState } from 'react'
import Sym from '../../components/Sym'
import { deleteBriefcaseFolder, downloadBriefcaseFolder, restoreBriefcaseRecycleItem, updateBriefcaseFolder } from '../../services/briefcaseService'
import { Confirm, Snack } from '../case-management/CaseParts'
import { plural } from '../clients/clientData'
import { RenameFolder, ShareLink, StopSharing } from './BriefcaseDialogs'
import { accessOf, copyText } from './briefcaseData'

/**
 * Everything the ⋮ menu of a folder does, for the folder list and the folder page.
 * "refresh" reads the page again; "onDeleted" is called after a move to the Recycle Bin.
 */
function useFolderActions({ refresh, onDeleted }) {
  const [dialog, setDialog] = useState(null)
  const [snack, setSnack] = useState(null)
  const [download, setDownload] = useState(null)
  const stop = useRef(null)
  const say = (text, action) => setSnack({ text, action })
  const fail = (error) => setSnack({ text: error.message || 'Something went wrong. Try again.', error: true })
  const close = () => setDialog(null)

  const restore = (kind, id, name) => restoreBriefcaseRecycleItem(kind, id).then(() => { refresh(); say(`“${name}” restored.`) }).catch(fail)
  const pin = (folder) => updateBriefcaseFolder(folder.id, { is_pinned: !folder.is_pinned }).then(() => { refresh(); say(folder.is_pinned ? `“${folder.name}” unpinned.` : `“${folder.name}” pinned to the top.`) }).catch(fail)
  const copyLink = (item) => copyText(item.share_url).then(() => say('Client link copied.')).catch(fail)
  const zip = async (folder) => {
    if (stop.current) { say('Wait for the current download to finish.'); return }
    stop.current = new AbortController()
    setDownload({ name: `${folder.name}.zip`, progress: 0 })
    try {
      await downloadBriefcaseFolder(folder.id, `${folder.name}.zip`, { signal: stop.current.signal, onProgress: (progress) => setDownload({ name: `${folder.name}.zip`, progress }) })
    } catch (error) {
      if (error.name !== 'AbortError') fail(error)
    }
    stop.current = null
    setDownload(null)
  }

  const items = (folder, { open } = {}) => {
    const shared = accessOf(folder).key === 'shared'
    return [
      { label: 'Open', icon: 'folder_open', to: `/documents/${folder.id}`, hidden: !open },
      { label: 'Rename', icon: 'edit', onClick: () => setDialog({ type: 'rename', folder }) },
      { label: 'Edit folder', icon: 'tune', to: `/documents/create-folder?edit=${folder.id}${open ? '' : `&returnTo=${encodeURIComponent(`/documents/${folder.id}`)}`}` },
      { label: 'New subfolder', icon: 'create_new_folder', to: `/documents/create-folder?parent=${folder.id}&returnTo=${encodeURIComponent(`/documents/${folder.id}`)}` },
      { label: folder.is_pinned ? 'Unpin' : 'Pin to top', icon: folder.is_pinned ? 'keep_off' : 'keep', onClick: () => pin(folder) },
      { label: 'Share', icon: 'share', onClick: () => setDialog({ type: 'share', folder }) },
      { label: 'Copy link', icon: 'content_copy', onClick: () => copyLink(folder), hidden: !shared || !folder.share_url },
      { label: 'Stop sharing', icon: 'link_off', onClick: () => setDialog({ type: 'stop', folder }), hidden: !folder.share_with_client_portal },
      { label: 'Download as ZIP', icon: 'download', onClick: () => zip(folder), hidden: !folder.file_count },
      { label: 'Move to Recycle Bin', icon: 'delete', onClick: () => setDialog({ type: 'delete', folder }), danger: true },
    ]
  }

  const folder = dialog?.folder
  const view = <>
    {dialog?.type === 'rename' && <RenameFolder folder={folder} onClose={close} onDone={(updated) => { close(); refresh(); say(`Folder renamed to “${updated.name}”.`) }} />}
    {dialog?.type === 'share' && <ShareLink item={folder} kind="folder" onClose={close} onDone={refresh} onStop={(current) => setDialog({ type: 'stop', folder: current })} />}
    {dialog?.type === 'stop' && <StopSharing item={folder} kind="folder" onClose={close} onDone={() => { refresh(); say(`“${folder.name}” is private again.`) }} />}
    {dialog?.type === 'delete' && <Confirm busyLabel="Moving…" confirm="Move to Recycle Bin" onClose={close} run={async () => {
      await deleteBriefcaseFolder(folder.id)
      if (onDeleted) onDeleted(folder)
      else { refresh(); say(`“${folder.name}” moved to Recycle Bin.`, { label: 'Undo', run: () => restore('folder', folder.id, folder.name) }) }
    }} title="Move to Recycle Bin?">“{folder.name}”{folder.file_count ? ` and its ${plural(folder.file_count, 'file')}` : ''} stays in the Recycle Bin for 30 days. You can restore it until then.</Confirm>}
    {download && <div className="lw-snack" role="status"><Sym className="lw-spin" name="progress_activity" size={20} /><span>Downloading {download.name}{download.progress > 0 && ` · ${download.progress}%`}</span><button onClick={() => stop.current?.abort()} type="button">Cancel</button></div>}
    <Snack onClose={() => setSnack(null)} snack={download ? null : snack} />
  </>
  return { items, view, say, fail, restore, copyLink, share: (item) => setDialog({ type: 'share', folder: item }) }
}

export default useFolderActions
