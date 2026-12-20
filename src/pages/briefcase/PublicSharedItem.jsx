import { Download, FileText, FolderOpen, LinkIcon, LockKeyhole } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { baseUrl } from '../../@utils/constants'

// Same words for unknown, revoked and expired links (as the server says).
const UNAVAILABLE_MESSAGE = 'This link has expired or been withdrawn. Please contact your lawyer.'

function PublicSharedItem({ folder = false }) {
  const { token } = useParams()
  const [item, setItem] = useState(null)
  const [protectedItem, setProtectedItem] = useState(false)
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [unavailable, setUnavailable] = useState(false)
  const endpoint = `${baseUrl}/briefcase/${folder ? 'shared-folder' : 'shared'}/${token}/`

  // Shared URLs are capability links, not public pages. The API already sends
  // X-Robots-Tag; this covers the SPA document that search engines receive.
  useEffect(() => {
    const applyMeta = (name, content) => {
      let element = document.head.querySelector(`meta[name="${name}"]`)
      const existed = Boolean(element)
      const previousContent = element?.getAttribute('content')
      if (!element) {
        element = document.createElement('meta')
        element.setAttribute('name', name)
        document.head.appendChild(element)
      }
      element.setAttribute('content', content)
      return () => {
        if (!existed) element.remove()
        else if (previousContent === null) element.removeAttribute('content')
        else element.setAttribute('content', previousContent)
      }
    }

    const restoreRobots = applyMeta('robots', 'noindex, nofollow')
    const restoreReferrer = applyMeta('referrer', 'no-referrer')
    return () => {
      restoreRobots()
      restoreReferrer()
    }
  }, [])

  const load = useCallback(async () => {
    let response
    try {
      response = await fetch(folder ? endpoint : `${endpoint}metadata/`, { credentials: 'include' })
    } catch {
      setError('We could not reach Legal World. Check your connection and try again.')
      return
    }
    const data = await response.json().catch(() => ({}))
    if (response.status === 403 && data.protected) {
      setProtectedItem(true)
      setItem(null)
      return
    }
    if (response.status === 429) {
      setError(data.detail || 'Too many attempts. Try again later.')
      return
    }
    if (!response.ok) {
      // Missing, revoked, expired or malformed: one page, never server text.
      setUnavailable(true)
      setProtectedItem(false)
      setItem(null)
      return
    }
    setProtectedItem(false)
    setItem(data)
  }, [endpoint, folder])

  useEffect(() => { load() }, [load])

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
    if (response.status === 404) {
      setProtectedItem(false)
      setUnavailable(true)
      return
    }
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
        {unavailable ? (
          <>
            <LinkIcon aria-hidden="true" size={34} />
            <h1>Link unavailable</h1>
            <p>{UNAVAILABLE_MESSAGE}</p>
          </>
        ) : protectedItem ? (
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
