import { Bot, CheckCheck, Download, FileText, Folder, FolderOpen, Plus, TrendingUp, UploadCloud } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import { ActionMenu, Badge, Toolbar, ViewToggle } from '../../components/UI'

const folders = [
  ['High Court Petition', '34 files', '1.8 GB', 'Today', 'Khan v Federation', 'Indexed'],
  ['Corporate Advisory', '18 files', '640 MB', 'Yesterday', 'Apex Textiles', 'Indexed'],
  ['Evidence Bundles', '92 files', '4.6 GB', '12 May', 'Naveed Claim', 'Pending'],
  ['Property Dispute', '27 files', '890 MB', '8 May', 'Rahman Estate', 'Indexed'],
  ['Client KYC', '41 files', '320 MB', '7 May', 'General', 'Indexed'],
  ['Court Orders', '56 files', '1.1 GB', '3 May', 'All matters', 'Indexed'],
]

function Documents() {
  const [viewMode, setViewMode] = useState('list')

  const stats = [
    ['Folders', '42', 'Matter files', '11%', 'blue', Folder],
    ['Documents', '1,284', 'Saved files', '9%', 'teal', FileText],
    ['Storage', '28.6 GB', 'Used', '6%', 'purple', Download],
    ['AI Indexed', '1,019', 'Ready', '14%', 'orange', Bot],
  ]

  return (
    <section className="briefcase-page" aria-label="My Briefcase workspace">
      <PageHeader
        backLabel="Back to Dashboard"
        backTo="/dashboard"
        eyebrow="My Briefcase"
        title="Documents"
        description="Keep case files, evidence, orders, and client documents in one place."
        action={
          <div className="toolbar-actions">
            <Link className="secondary-button" to="/approvals"><CheckCheck size={17} />Approvals</Link>
            <Link className="secondary-button" to="/documents/create-folder"><Plus size={17} />Create Folder</Link>
            <Link className="primary-button" to="/documents/upload"><UploadCloud size={17} />Upload</Link>
          </div>
        }
      />

      <section className="cases-stat-grid briefcase-stat-grid" aria-label="Document summary">
        {stats.map(([label, value, detail, trend, tone, Icon]) => (
          <article className={`cases-stat cases-stat-${tone}`} key={label}>
            <div className="cases-stat-icon"><Icon aria-hidden="true" size={25} /></div>
            <span className="cases-stat-trend"><TrendingUp aria-hidden="true" size={14} />{trend}</span>
            <p>{label}</p>
            <strong>{value}</strong>
            <small>{detail}</small>
            <Icon aria-hidden="true" className="cases-stat-watermark" size={92} strokeWidth={1.1} />
          </article>
        ))}
      </section>

      <ContentCard title="Folders" description="Search and open document folders.">
        <Toolbar
          placeholder="Search folders, files, case, client..."
          filters={[
            { label: 'Type', options: ['Pleadings', 'Evidence', 'Orders', 'KYC', 'Contracts'] },
            { label: 'Case', options: ['Khan v Federation', 'Apex Textiles', 'Rahman Estate'] },
            { label: 'Status', options: ['Indexed', 'Pending'] },
          ]}
          actions={<ViewToggle onChange={setViewMode} value={viewMode} />}
        />
        {viewMode === 'list' ? (
          <div className="data-table briefcase-table" aria-label="Document folder table">
            <div className="data-row data-head">
              <span>Folder</span>
              <span>Files</span>
              <span>Size</span>
              <span>Modified</span>
              <span>Linked Case</span>
              <span>Status</span>
              <span>Action</span>
            </div>
            {folders.map(([name, files, size, modified, linkedCase, status]) => (
              <div className="data-row" key={name}>
                <strong><FolderOpen aria-hidden="true" size={17} />{name}</strong>
                <span>{files}</span>
                <span>{size}</span>
                <span>{modified}</span>
                <span>{linkedCase}</span>
                <Badge tone={status === 'Indexed' ? 'success' : 'warning'}>{status}</Badge>
                <ActionMenu items={['Open', 'Rename', 'Move', 'Download', 'Delete']} />
              </div>
            ))}
          </div>
        ) : (
          <div className="folder-grid-view" aria-label="Document folder grid">
            {folders.map(([name, files, size, modified, linkedCase, status]) => (
              <article className="folder-grid-card" key={name}>
                <div className="folder-grid-card-head">
                  <div className="folder-grid-icon"><FolderOpen aria-hidden="true" size={20} /></div>
                  <ActionMenu items={['Open', 'Rename', 'Move', 'Download', 'Delete']} />
                </div>
                <strong>{name}</strong>
                <div className="folder-grid-card-meta">
                  <span><b>Files</b>{files}</span>
                  <span><b>Size</b>{size}</span>
                  <span><b>Modified</b>{modified}</span>
                  <span><b>Linked Case</b>{linkedCase}</span>
                  <span><b>Status</b><Badge tone={status === 'Indexed' ? 'success' : 'warning'}>{status}</Badge></span>
                </div>
              </article>
            ))}
          </div>
        )}
      </ContentCard>
    </section>
  )
}

export default Documents
