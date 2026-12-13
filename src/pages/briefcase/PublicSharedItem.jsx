import { Download, FileText, FolderOpen, LockKeyhole } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { baseUrl } from '../../@utils/constants'

function PublicSharedItem({ folder = false }) {
  const { token } = useParams()
  const [item, setItem] = useState(null)
  const [protectedItem, setProtectedItem] = useState(false)
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const endpoint = `${baseUrl}/briefcase/${folder ? 'shared-folder' : 'shared'}/${token}/`

  const load = useCallback(async () => {
    const response = await fetch(folder ? endpoint : `${endpoint}metadata/`, { credentials: 'include' })
    const data = await response.json().catch(() => ({}))
    if (response.status === 403 && data.protected) {
      setProtectedItem(true)
      setItem(null)
      return
    }
    if (!response.ok) throw new Error(data.detail || 'This shared item is unavailable.')
    setProtectedItem(false)
    setItem(data)
  }, [endpoint, folder])

  useEffect(() => { load().catch((err) => setError(err.message)) }, [load])

  const verify = async (event) => {
    event.preventDefault()
    if (!code.trim()) {
      setError('Enter the access code supplied by the legal team.')
      return
    }
    setError('')
    const response = await fetch(endpoint, {
      method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ access_code: code }),
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      setError(data.detail || data.access_code?.[0] || 'The access code is incorrect.')
      return
    }
    setCode('')
    await load()
  }

  return (
    <main className="public-share-page">
      <section className="public-share-card">
        <Link className="public-share-brand" to="/">Legal World</Link>
        {protectedItem ? (
          <>
            <LockKeyhole aria-hidden="true" size={34} />
            <h1>{folder ? 'Protected folder' : 'Protected document'}</h1>
            <p>Enter the access code supplied by the legal team.</p>
            <form onSubmit={verify}>
              <label><span>Access code</span><input autoFocus onChange={(event) => setCode(event.target.value)} type="password" value={code} /></label>
              {error && <p role="alert">{error}</p>}
              <button className="primary-button" type="submit">Open securely</button>
            </form>
          </>
        ) : item ? (
          <>
            {folder ? <FolderOpen aria-hidden="true" size={34} /> : <FileText aria-hidden="true" size={34} />}
            <h1>{item.name}</h1>
            <p>{item.shared_by ? `Shared by ${item.shared_by}. ` : ''}This item was securely shared with you through Legal World.</p>
            {folder ? (
              <ul>{item.files?.length ? item.files.map((file) => <li key={file.share_url}><Link to={new URL(file.share_url).pathname}>{file.name}</Link><span>{file.size}</span></li>) : <li>No documents are currently available.</li>}</ul>
            ) : (
              <a className="primary-button" href={endpoint} rel="nofollow"><Download size={17} />{item.previewable ? 'Open / download' : 'Download'}</a>
            )}
          </>
        ) : <p>{error || 'Loading shared item...'}</p>}
      </section>
    </main>
  )
}

export default PublicSharedItem
