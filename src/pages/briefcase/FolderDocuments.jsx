import { ArrowLeft, Bot, Download, ExternalLink, FileText, FolderOpen, UploadCloud } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import { Badge, EmptyState, Toolbar } from '../../components/UI'
import {
  downloadBriefcaseFile,
  downloadBriefcaseFolder,
  fetchBriefcaseFiles,
  fetchBriefcaseFolder,
} from '../../services/briefcaseService'

function FolderDocuments() {
  const { folderId } = useParams()
  const [folder, setFolder] = useState(null)
  const [files, setFiles] = useState([])
  const [searchValue, setSearchValue] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  const fileParams = useMemo(() => ({ folder: folderId, search: searchValue }), [folderId, searchValue])

  useEffect(() => {
    let mounted = true
    Promise.all([fetchBriefcaseFolder(folderId), fetchBriefcaseFiles(fileParams)])
      .then(([folderData, fileData]) => {
        if (!mounted) return
        setFolder(folderData)
        setFiles(Array.isArray(fileData?.results) ? fileData.results : Array.isArray(fileData) ? fileData : [])
        setError('')
      })
      .catch((err) => {
        if (mounted) setError(err.message || 'Unable to open this folder.')
      })
      .finally(() => {
        if (mounted) setIsLoading(false)
      })
    return () => { mounted = false }
  }, [fileParams, folderId])

  const handleFileDownload = async (file) => {
    try {
      await downloadBriefcaseFile(file.id, file.original_name)
    } catch (err) {
      setError(err.message || 'Unable to download document.')
    }
  }

  const handleSearchChange = (value) => {
    setIsLoading(true)
    setSearchValue(value)
  }

  const handleFolderDownload = async () => {
    try {
      await downloadBriefcaseFolder(folderId, `${folder?.name || 'briefcase-folder'}.zip`)
    } catch (err) {
      setError(err.message || 'Unable to download folder.')
    }
  }

  return (
    <section className="briefcase-page" aria-label="Folder documents workspace">
      <PageHeader
        backLabel="Back to Briefcase"
        backTo="/documents"
        eyebrow="My Briefcase"
        title={folder?.name || 'Folder'}
        description={folder ? `${folder.folder_type} · ${folder.linked_case || 'No linked case'} · ${folder.files_label}` : 'Loading folder details...'}
        action={
          <div className="toolbar-actions">
            <button className="secondary-button" disabled={!folder} onClick={handleFolderDownload} type="button"><Download size={17} />Download Folder</button>
            <Link className="primary-button" to={`/documents/upload?folder=${folderId}`}><UploadCloud size={17} />Upload</Link>
          </div>
        }
      />

      <ContentCard title="Documents" description="Files saved in this folder.">
        <Toolbar
          placeholder="Search documents..."
          onSearchChange={handleSearchChange}
          searchValue={searchValue}
        />
        {error && <p className="form-error">{error}</p>}
        {isLoading ? (
          <EmptyState icon={FolderOpen} title="Loading documents" description="Fetching the contents of this folder." />
        ) : !files.length ? (
          <EmptyState
            icon={FileText}
            title="No documents found"
            description={searchValue ? 'Try a different search.' : 'Upload the first document to this folder.'}
            action={!searchValue && <Link className="primary-button" to={`/documents/upload?folder=${folderId}`}><UploadCloud size={17} />Upload Document</Link>}
          />
        ) : (
          <div className="data-table folder-documents-table" aria-label="Folder document table">
            <div className="data-row data-head">
              <span>Document</span><span>Type</span><span>Size</span><span>AI Status</span><span>Updated</span><span>Action</span>
            </div>
            {files.map((file) => (
              <div className="data-row" key={file.id}>
                <strong><FileText aria-hidden="true" size={17} />{file.original_name}</strong>
                <span>{file.document_type || 'Document'}</span>
                <span>{file.size_label}</span>
                <Badge tone={file.ai_indexed ? 'success' : 'warning'}><Bot size={13} />{file.ai_indexed ? 'Indexed' : 'Pending'}</Badge>
                <span>{new Date(file.updated_at).toLocaleDateString()}</span>
                <div className="toolbar-actions">
                  {file.file_url && <a className="icon-button" href={file.file_url} rel="noreferrer" target="_blank" title="Open document"><ExternalLink size={16} /></a>}
                  <button className="icon-button" onClick={() => handleFileDownload(file)} title="Download document" type="button"><Download size={16} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </ContentCard>

      <Link className="secondary-button" to="/documents"><ArrowLeft size={16} />Back to Briefcase</Link>
    </section>
  )
}

export default FolderDocuments
