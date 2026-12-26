import { useEffect, useRef, useState } from 'react'
import { uploadBriefcaseFiles } from '../../services/briefcaseService'
import { uploadProblems } from '../../utils/uploadPolicy'

const sameFile = (a, b) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified

/**
 * A list of files that are sent one after another.
 * Row: { id, file, status: waiting | uploading | done | failed | refused, progress, error }.
 * "question" is set while the user must say what to do with a name that is already taken.
 */
function useUploads() {
  const [rows, setRows] = useState([])
  const [question, setQuestion] = useState(null)
  const [busy, setBusy] = useState(false)
  const latest = useRef([])
  const running = useRef(false)
  const controllers = useRef(new Map())

  const change = (update) => { latest.current = update(latest.current); setRows(latest.current) }
  const patch = (id, values) => change((list) => list.map((row) => (row.id === id ? { ...row, ...values } : row)))

  const add = (files, policy) => change((list) => [
    ...list,
    ...Array.from(files || [])
      .filter((file) => !list.some((row) => row.status !== 'done' && sameFile(row.file, file)))
      .map((file) => {
        const [problem] = uploadProblems([file], policy)
        return { id: crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`, file, status: problem ? 'refused' : 'waiting', progress: 0, error: problem || '' }
      }),
  ])

  const send = async (row, fields) => {
    const body = new FormData()
    Object.entries(fields).forEach(([key, value]) => body.append(key, value))
    body.append('files', row.file)
    const controller = new AbortController()
    controllers.current.set(row.id, controller)
    const options = { signal: controller.signal, requestId: row.id, onProgress: (progress) => patch(row.id, { progress }) }
    try {
      return await uploadBriefcaseFiles(body, options)
    } catch (error) {
      if (error.status !== 409) throw error
      const answer = await new Promise((resolve) => setQuestion({ name: row.file.name, answer: resolve }))
      setQuestion(null)
      if (!answer) throw new Error('Not uploaded: a file with this name is already in the folder.', { cause: error })
      body.set('on_duplicate', answer)
      patch(row.id, { progress: 0 })
      return uploadBriefcaseFiles(body, options)
    } finally {
      controllers.current.delete(row.id)
    }
  }

  /** Sends every waiting row and returns the saved files. "fields" go with each file. */
  const start = async (fields) => {
    if (running.current) return []
    running.current = true
    setBusy(true)
    const saved = []
    let row = latest.current.find((item) => item.status === 'waiting')
    while (row) {
      patch(row.id, { status: 'uploading', progress: 0, error: '' })
      try {
        saved.push(...[await send(row, fields)].flat())
        patch(row.id, { status: 'done', progress: 100 })
      } catch (error) {
        if (error.name !== 'AbortError') patch(row.id, { status: 'failed', progress: 0, error: error.message || 'The upload did not finish.' })
      }
      row = latest.current.find((item) => item.status === 'waiting')
    }
    running.current = false
    setBusy(false)
    return saved
  }

  const remove = (id) => { controllers.current.get(id)?.abort(); change((list) => list.filter((row) => row.id !== id)) }
  const retry = (id) => patch(id, { status: 'waiting', progress: 0, error: '' })
  const clearDone = () => change((list) => list.filter((row) => row.status !== 'done'))

  // Closing the tab would stop an upload, so the browser asks first.
  useEffect(() => {
    if (!busy) return undefined
    const warn = (event) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [busy])

  return { rows, busy, question, add, start, remove, retry, clearDone }
}

export default useUploads
