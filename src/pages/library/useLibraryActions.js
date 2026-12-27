import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { canAccessRoute } from '../../data/workspaceAccess'
import { downloadLibraryRecord, fetchLibraryRecordFile, setLibraryBookmark } from '../../services/libraryService'
import { canView, lexPromptFor, niceFileName, sourceLink, viewLabel } from './libraryData'

/** What can be done with a record, the same from a row's menu and from the side panel. */
export default function useLibraryActions({ onSavedChange }) {
  const navigate = useNavigate()
  const [snack, setSnack] = useState(null)
  const [busyId, setBusyId] = useState('')
  const [saving, setSaving] = useState(null)
  // What was changed here since the rows were loaded.
  const [changed, setChanged] = useState({})

  const isSaved = (record) => changed[record.id] ?? Boolean(record.is_saved)
  const fail = (error) => setSnack({ text: error.message, error: true })

  const run = async (record, work) => {
    if (busyId) return
    setBusyId(record.id)
    try { await work() } catch (error) { fail(error) }
    setBusyId('')
  }

  const download = (record) => run(record, () => downloadLibraryRecord(record.id, niceFileName(record)))

  const view = (record) => {
    if (busyId) return
    // Opened during the click, or the browser blocks it as a pop-up. The
    // file needs a signed-in request, so its address is filled in after.
    const tab = window.open('', '_blank')
    run(record, async () => {
      try {
        const blob = await fetchLibraryRecordFile(record.id)
        if (!tab || !/^(application\/pdf|image\/(png|jpe?g))$/.test(blob.type)) {
          tab?.close()
          await downloadLibraryRecord(record.id, niceFileName(record))
          setSnack({ text: 'The file was downloaded instead of opening in a new tab.' })
          return
        }
        const url = window.URL.createObjectURL(blob)
        tab.location.replace(url)
        // Long enough for the tab to read it; then the memory is given back.
        window.setTimeout(() => window.URL.revokeObjectURL(url), 5 * 60 * 1000)
      } catch (error) {
        tab?.close()
        throw error
      }
    })
  }

  const setSaved = async (record, saved, undo = true) => {
    setChanged((current) => ({ ...current, [record.id]: saved }))
    try {
      await setLibraryBookmark(record.id, saved)
      setSnack({
        text: saved ? `“${record.title}” added to saved items.` : `“${record.title}” removed from saved items.`,
        action: !saved && undo ? { label: 'Undo', run: () => setSaved(record, true, false) } : null,
      })
      onSavedChange()
    } catch (error) {
      setChanged((current) => ({ ...current, [record.id]: !saved }))
      fail(error)
    }
  }

  const ask = (record) => navigate('/ask-lex-ai', { state: { lexPrompt: lexPromptFor(record) } })

  const items = (record) => [
    { label: viewLabel(record), icon: 'picture_as_pdf', onClick: () => view(record), hidden: !canView(record) },
    { label: 'Download', icon: 'download', onClick: () => download(record), hidden: !record.has_file },
    { label: 'Ask Lex AI', icon: 'auto_awesome', onClick: () => ask(record), hidden: record.group === 'drafts' || !canAccessRoute('ask-lex-ai') },
    { label: isSaved(record) ? 'Remove bookmark' : 'Bookmark', icon: 'bookmark', onClick: () => setSaved(record, !isSaved(record)) },
    { label: 'Save to briefcase', icon: 'folder', onClick: () => setSaving({ record, to: 'briefcase' }), hidden: !record.has_file || !canAccessRoute('documents') },
    { label: 'Save to case', icon: 'work', onClick: () => setSaving({ record, to: 'case' }), hidden: !record.has_file || !canAccessRoute('cases') || !canAccessRoute('documents') },
    { label: 'Official source', icon: 'open_in_new', href: sourceLink(record), hidden: !sourceLink(record) },
  ]

  return { items, view, isSaved, busyId, snack, setSnack, saving, setSaving }
}
