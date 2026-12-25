import {
  Bot,
  CalendarDays,
  Check,
  Clipboard,
  Download,
  ExternalLink,
  FileText,
  Link2,
  Loader2,
  Users,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import { Badge, EmptyState } from '../../components/UI'
import { downloadBriefcaseFile, fetchBriefcaseFile, openBriefcaseFile } from '../../services/briefcaseService'
import DocumentViewer from './DocumentViewer'
import { formatDate, formatDateTime } from '../../utils/datePreferences'

const getStatus = (status) => {
  if (status === 'Completed') return ['success', 'AI processing complete']
  if (status === 'Failed') return ['danger', 'AI processing failed']
  if (status === 'Not requested') return ['neutral', 'AI processing not requested']
  return ['warning', 'AI processing in progress']
}

function DocumentDetails() {
  const { folderId, fileId } = useParams()
  const [file, setFile] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const [copyToast, setCopyToast] = useState('')
  const [viewerOpen, setViewerOpen] = useState(false)

  useEffect(() => {
    let mounted = true
    fetchBriefcaseFile(fileId)
      .then((data) => {
        if (!mounted) return
        setFile(data)
        setError('')
      })
      .catch((err) => {
        if (mounted) setError(err.message || 'Unable to load document details.')
      })
      .finally(() => {
        if (mounted) setIsLoading(false)
      })
    return () => { mounted = false }
  }, [fileId])

  const handleOpen = () => setViewerOpen(true)
  const closeViewer = () => setViewerOpen(false)
  const openInNewTab = async () => {
    try {
      await openBriefcaseFile(file)
    } catch (err) {
      setError(err.message || 'Unable to open document.')
    }
  }

  const handleDownload = async () => {
    try {
      await downloadBriefcaseFile(file.id, file.original_name)
    } catch (err) {
      setError(err.message || 'Unable to download document.')
    }
  }

  const copyShareLink = async () => {
    if (!file?.share_url) return
    try {
      await navigator.clipboard.writeText(file.share_url)
      setCopied(true)
      setCopyToast('Link copied to clipboard.')
      window.setTimeout(() => {
        setCopied(false)
        setCopyToast('')
      }, 2500)
    } catch {
      setError('Unable to copy the share link. Select and copy it manually.')
    }
  }

  if (isLoading) {
    return <section className="briefcase-page document-detail-page"><EmptyState icon={Loader2} title="Loading document" description="Fetching the document and its saved results." /></section>
  }

  if (!file) {
    return (
      <section className="briefcase-page document-detail-page">
        <PageHeader backLabel="Back to folder" backTo={`/documents/${folderId}`} eyebrow="My Briefcase" title="Document unavailable" description={error || 'This document could not be found.'} />
      </section>
    )
  }

  const [statusTone, statusLabel] = getStatus(file.ai_processing_status)
  const extension = String(file.original_name || '').split('.').pop().toLowerCase()
  const isOfficeDocument = ['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'].includes(extension)

  return (
    <section className="briefcase-page document-detail-page" aria-label="Document details">
      <PageHeader
        backLabel="Back to folder"
        backTo={`/documents/${folderId}`}
        eyebrow="Document details"
        title={file.original_name}
        description={`${file.folder_name} · ${file.document_type || 'Document'} · ${file.size_label}`}
        action={(
          <div className="toolbar-actions">
            {/* {file.file_url && <a className="secondary-button" href={file.file_url} rel="noreferrer" target="_blank"><ExternalLink size={16} />Open Document</a>} */}
            <button className="primary-button" onClick={handleDownload} type="button"><Download size={16} />Download</button>
          </div>
        )}
      />

      {error && <p className="form-error">{error}</p>}
      {copyToast && <div className="action-toast" role="status"><Check size={16} />{copyToast}</div>}

      <div className="document-detail-layout">
        <div className="document-detail-main">
          <ContentCard title="Document" description="Open the original file in a separate browser tab.">
            <div className="document-file-tile">
              <FileText size={30} />
              <div><strong>{file.original_name}</strong><span>{isOfficeDocument ? 'Opens in Microsoft Office for the web.' : 'Opens using your browser’s default file viewer.'}</span></div>
              {file.file_url && <button className="primary-button" onClick={handleOpen} type="button"><ExternalLink size={16} />Open Document</button>}
            </div>
          </ContentCard>

          {/* <ContentCard title="AI summary" description="Generated from the uploaded document.">
            {file.ai_summary
              ? <p className="document-ai-summary">{file.ai_summary}</p>
              : <p className="document-empty-copy">{file.create_ai_summary ? (file.ai_processing_error || 'No summary is available yet.') : 'AI summary was not selected during upload.'}</p>}
          </ContentCard> */}

          {/* <div className="document-extraction-grid">
            <ContentCard title="Extracted dates" description="Material dates found in the document.">
              {file.extracted_dates?.length ? (
                <div className="document-result-list">
                  {file.extracted_dates.map((item, index) => (
                    <div key={`${item.date}-${index}`}><CalendarDays size={17} /><span><strong>{item.date || 'Date'}</strong><small>{item.context || 'No additional context'}</small></span></div>
                  ))}
                </div>
              ) : <p className="document-empty-copy">{file.extract_dates_and_parties ? 'No dates were extracted.' : 'Date extraction was not selected during upload.'}</p>}
            </ContentCard>

            <ContentCard title="Extracted parties" description="People and organizations named in the document.">
              {file.extracted_parties?.length ? (
                <div className="document-result-list">
                  {file.extracted_parties.map((item, index) => (
                    <div key={`${item.name}-${index}`}><Users size={17} /><span><strong>{item.name || 'Party'}</strong><small>{item.role || 'Role not specified'}</small></span></div>
                  ))}
                </div>
              ) : <p className="document-empty-copy">{file.extract_dates_and_parties ? 'No parties were extracted.' : 'Party extraction was not selected during upload.'}</p>}
            </ContentCard>
          </div> */}
          <ContentCard title="Client share link" description="Anyone with this private link can open the document.">
            {file.share_url ? (
              <div className="document-share-link">
                <Link2 size={18} />
                <input aria-label="Shareable document link" readOnly value={file.share_url} />
                <button className="icon-button" onClick={copyShareLink} title="Copy share link" type="button">{copied ? <Check size={16} /> : <Clipboard size={16} />}</button>
              </div>
            ) : <p className="document-empty-copy">Client sharing was not selected for this document.</p>}
            {file.share_url && (
              <dl className="document-share-record">
                <div><dt>Shared with</dt><dd>{file.share_recipient_name || 'Client name not entered'}</dd></div>
                <div><dt>Link expires</dt><dd>{file.share_expires_at ? formatDate(file.share_expires_at, '--', { timeZone: 'Asia/Karachi' }) : 'No expiry'}</dd></div>
              </dl>
            )}
            {file.share_url && <p className="document-share-delivery">Copy this link and send it to {file.share_recipient_name || 'your client'} yourself, for example by email or WhatsApp. LegalWorld does not send it for you.</p>}
          </ContentCard>
        </div>

        <aside className="document-detail-sidebar">
          <ContentCard title="File information">
            <dl className="document-metadata">
              <div><dt>Folder</dt><dd>{file.folder_name || '—'}</dd></div>
              <div><dt>Client</dt><dd>{file.client_name || '—'}</dd></div>
              <div><dt>Case</dt><dd>{file.case_name || '—'}</dd></div>
              <div><dt>Type</dt><dd>{file.document_type || 'Document'}</dd></div>
              <div><dt>Size</dt><dd>{file.size_label}</dd></div>
              <div><dt>Uploaded</dt><dd>{formatDateTime(file.created_at)}</dd></div>
              <div><dt>Tags</dt><dd>{file.tags || 'None'}</dd></div>
              <div><dt>AI status</dt><dd><Badge tone={statusTone}><Bot size={13} />{statusLabel}</Badge></dd></div>
            </dl>
          </ContentCard>

          
        </aside>
      </div>
      {viewerOpen && <DocumentViewer file={file} onClose={closeViewer} onOpenInNewTab={openInNewTab} />}
    </section>
  )
}

export default DocumentDetails
