import { Download, ExternalLink, FileText, Share2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { fetchBriefcaseFileBlob, saveBriefcaseBlob } from '../../services/briefcaseService'

// Previews a Briefcase document inside Legal World. The file is read through
// the signed-in download endpoint, so nothing is opened at a public address.
// It is an overlay on the folder page: closing it leaves the folder, its
// filters and its scroll position exactly as they were.

const MIME_TYPES = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  txt: 'text/plain',
  csv: 'text/plain',
}

const extensionOf = (name = '') => String(name).split('.').pop()?.toLowerCase() || ''

// Most phones (Android Chrome among them) cannot draw a PDF inside a page;
// they report it here, and get the Download / Open in new tab choice instead.
const canShowPdf = () => typeof navigator === 'undefined' || navigator.pdfViewerEnabled !== false

function previewKind(name) {
  const extension = extensionOf(name)
  if (extension === 'pdf') return canShowPdf() ? 'pdf' : 'none'
  if (['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(extension)) return 'image'
  if (['txt', 'csv'].includes(extension)) return 'text'
  return 'none'
}

export default function DocumentViewer({ file, version, versionLabel, onClose, onShare, onOpenInNewTab }) {
  const name = version?.original_name || file.original_name
  const kind = previewKind(name)
  const [blob, setBlob] = useState(null)
  const [objectUrl, setObjectUrl] = useState('')
  const [text, setText] = useState('')
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const closeRef = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    let url = ''
    fetchBriefcaseFileBlob(file.id, { versionId: version?.id, signal: controller.signal, onProgress: setProgress })
      .then(async (response) => {
        // Give the blob the type its extension implies, so the browser's PDF
        // and image viewers render it whatever header the storage sent.
        const typed = MIME_TYPES[extensionOf(name)] ? new Blob([response], { type: MIME_TYPES[extensionOf(name)] }) : response
        setBlob(typed)
        if (kind === 'text') setText(await typed.text())
        else if (kind !== 'none') {
          url = URL.createObjectURL(typed)
          setObjectUrl(url)
        }
      })
      .catch((err) => { if (err.name !== 'AbortError') setError(err.message || 'Unable to load this document.') })
    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [file.id, version?.id, name, kind])

  const onCloseRef = useRef(onClose)
  useEffect(() => { onCloseRef.current = onClose }, [onClose])

  // Focus the close button once, and close on Escape. The element that had
  // focus before (the row's menu) gets it back on close.
  useEffect(() => {
    const previous = document.activeElement
    closeRef.current?.focus()
    const onKey = (event) => { if (event.key === 'Escape') { event.stopPropagation(); onCloseRef.current() } }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      if (previous instanceof HTMLElement && document.contains(previous)) previous.focus({ preventScroll: true })
    }
  }, [])

  const download = () => { if (blob) saveBriefcaseBlob(blob, name) }
  const loading = !blob && !error

  return (
    <div className="document-viewer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }} role="presentation">
      <section aria-label={`Preview of ${name}`} aria-modal="true" className="document-viewer" role="dialog">
        <header className="document-viewer-toolbar">
          <div className="document-viewer-title">
            <FileText aria-hidden="true" size={20} />
            <strong title={name}>{name}</strong>
            {versionLabel && <span className="document-viewer-version">{versionLabel}</span>}
            {file.size_label && !version && <small>{file.size_label}</small>}
          </div>
          <div className="document-viewer-actions">
            <button aria-label="Download" className="secondary-button" disabled={!blob} onClick={download} type="button"><Download size={16} /><span>Download</span></button>
            {onShare && !version && <button aria-label="Share with client" className="secondary-button" onClick={onShare} type="button"><Share2 size={16} /><span>Share</span></button>}
            <button aria-label="Open in new tab" className="secondary-button document-viewer-newtab" onClick={onOpenInNewTab} title="Open in a new browser tab" type="button"><ExternalLink size={16} /><span>Open in new tab</span></button>
            <button aria-label="Close preview" className="document-viewer-close" onClick={onClose} ref={closeRef} type="button"><X size={20} /></button>
          </div>
        </header>
        <div className="document-viewer-body">
          {loading && <div className="document-viewer-message" role="status"><p>Loading document… {progress > 0 && progress < 100 ? `${progress}%` : ''}</p><progress max="100" value={progress} /></div>}
          {error && <div className="document-viewer-message" role="alert"><p>{error}</p></div>}
          {blob && kind === 'pdf' && objectUrl && <iframe className="document-viewer-frame" src={objectUrl} title={name} />}
          {blob && kind === 'image' && objectUrl && <div className="document-viewer-image"><img alt={name} src={objectUrl} /></div>}
          {blob && kind === 'text' && <pre className="document-viewer-text">{text}</pre>}
          {blob && kind === 'none' && <div className="document-viewer-message"><FileText aria-hidden="true" size={40} /><p><strong>{extensionOf(name) === 'pdf' ? "This browser can't show PDFs inside Legal World." : `A preview isn't available for .${extensionOf(name) || 'this'} files inside Legal World.`}</strong></p><p>{extensionOf(name) === 'pdf' ? 'Download the document, or open it in a new tab to read it in your browser.' : "Download the document, or open it in a new tab to view it in Microsoft's online viewer."}</p><div className="document-viewer-message-actions"><button className="primary-button" onClick={download} type="button"><Download size={16} />Download</button><button className="secondary-button" onClick={onOpenInNewTab} type="button"><ExternalLink size={16} />Open in new tab</button></div></div>}
        </div>
      </section>
    </div>
  )
}
