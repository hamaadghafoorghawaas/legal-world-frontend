import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Folder,
  FolderPlus,
  Loader2,
  Pin,
  Plus,
  Save,
  Settings,
  Star,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'
import { showSuccessToast } from '../../utils/appToast'
import useCaseOptions from '../../hooks/useCaseOptions'
import useClientOptions from '../../hooks/useClientOptions'
import { createBriefcaseFolder, createBriefcaseFolderType, deleteBriefcaseFolderType, fetchBriefcaseFolder, fetchBriefcaseFolders, fetchBriefcaseFolderTypes, renameBriefcaseFolderType, updateBriefcaseFolder } from '../../services/briefcaseService'
import { duplicateFolderWarning, folderOptionLabel } from '../../utils/folderLabels'

const sharedFolderTypes = ['Evidence', 'Court Orders', 'Contracts', 'Client Documents', 'KYC', 'Templates', 'General']
const sections = [
  ['folder-details', 'Create / Update Folder', FolderPlus],
  ['folder-advanced', 'Advanced Settings', Settings],
]

const hasValue = (value) => value !== null && value !== undefined && value !== false && String(value).trim().length > 0

const statusFromFields = (fields) => {
  const filledFields = fields.filter(hasValue).length
  if (filledFields === fields.length) return 'Completed'
  if (filledFields > 0) return 'In progress'
  return 'Not started'
}

const initialFolderForm = {
  name: '',
  folder_type: '',
  notes: '',
  client: '',
  case: '',
  share_with_client_portal: false,
  is_pinned: false,
  label_color: 'Purple',
  is_important: false,
  parent_id: '',
}

function SectionCard({ id, index, title, status, icon: Icon, isOpen, onToggle, children }) {
  return (
    <section className={`case-card client-accordion add-case-ref-accordion ${isOpen ? 'is-open' : ''}`} id={id}>
      <button aria-expanded={isOpen} className="client-accordion-head" onClick={onToggle} type="button">
        <span className="case-card-title">
          <span><Icon size={18} /></span>
          <div><h2>{index}. {title}</h2><p>{status}</p></div>
        </span>
        <span className="add-case-section-actions">
          <small className={status === 'Completed' ? 'is-complete' : status === 'In progress' ? 'is-active' : ''}>{status}</small>
          <ChevronDown size={18} />
        </span>
      </button>
      {isOpen && <div className="client-accordion-body">{children}</div>}
    </section>
  )
}

function CreateFolder() {
  const formRef = useRef(null)
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const editingFolderId = searchParams.get('edit')
  const returnTarget = searchParams.get('returnTo') || '/documents'
  const returnSelectFolder = searchParams.get('returnSelectFolder') === '1'
  const { clients, clientsLoading, clientsError } = useClientOptions()
  const { cases, casesLoading, casesError } = useCaseOptions()
  const [openSection, setOpenSection] = useState('folder-details')
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [pendingPayload, setPendingPayload] = useState(null)
  const [error, setError] = useState('')
  // Server warning that another folder already uses this name; the next save confirms it.
  const [duplicateWarning, setDuplicateWarning] = useState(null)
  const [folderForm, setFolderForm] = useState(() => ({
    ...initialFolderForm,
    client: searchParams.get('client') || '',
    case: searchParams.get('case') || '',
    parent_id: searchParams.get('parent') || '',
  }))
  const [folderOptions, setFolderOptions] = useState([])
  const [customFolderTypes, setCustomFolderTypes] = useState([])
  const [folderTypesLoading, setFolderTypesLoading] = useState(true)
  const [folderTypeDialogOpen, setFolderTypeDialogOpen] = useState(false)
  const [newFolderTypeName, setNewFolderTypeName] = useState('')
  const [folderTypeError, setFolderTypeError] = useState('')
  const [folderTypeSaving, setFolderTypeSaving] = useState(false)
  const [manageFolderTypesOpen, setManageFolderTypesOpen] = useState(false)
  const [editingFolderType, setEditingFolderType] = useState(null)

  useEffect(() => {
    fetchBriefcaseFolders().then((data) => setFolderOptions(Array.isArray(data) ? data : data.results || [])).catch(() => {})
  }, [])

  useEffect(() => {
    let active = true
    fetchBriefcaseFolderTypes()
      .then((types) => {
        if (active) setCustomFolderTypes(Array.isArray(types) ? types : types.results || [])
      })
      .catch((err) => {
        if (active) setFolderTypeError(err.message || 'Unable to load your folder types.')
      })
      .finally(() => {
        if (active) setFolderTypesLoading(false)
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!editingFolderId) return undefined
    let active = true
    fetchBriefcaseFolder(editingFolderId)
      .then((folder) => {
        if (!active) return
        setFolderForm({
          name: folder.name || '', folder_type: folder.folder_type || '', notes: folder.notes || '',
          client: folder.client ? String(folder.client) : '', case: folder.case ? String(folder.case) : '',
          share_with_client_portal: Boolean(folder.share_with_client_portal), is_pinned: Boolean(folder.is_pinned),
          label_color: folder.label_color || 'Purple', is_important: Boolean(folder.is_important),
          parent_id: folder.parent_id ? String(folder.parent_id) : '',
        })
      })
      .catch((err) => { if (active) setError(err.message || 'Unable to load this folder.') })
    return () => { active = false }
  }, [editingFolderId])

  const availableCases = useMemo(() => {
    if (!folderForm.client) return cases
    return cases.filter((caseItem) => String(caseItem.client?.id || caseItem.client || caseItem.client_id || '') === String(folderForm.client))
  }, [cases, folderForm.client])
  const duplicateNameMatches = useMemo(() => {
    const name = folderForm.name.trim().replace(/\s+/g, ' ').toLocaleLowerCase()
    if (!name) return []
    return folderOptions.filter((item) => (
      String(item.id) !== String(editingFolderId)
      && String(item.name || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase() === name
    ))
  }, [editingFolderId, folderForm.name, folderOptions])
  const duplicateNameHint = duplicateNameMatches.length
    ? `A folder with this name already exists: ${duplicateNameMatches.map((item) => folderOptionLabel(item)).join('; ')}. You can change the name or confirm a duplicate when saving.`
    : ''
  const sectionStatuses = useMemo(() => {
    const statuses = {
      'folder-details': statusFromFields([
        folderForm.name,
      ]),
      'folder-advanced': 'Optional',
    }
    return statuses
  }, [folderForm])

  const updateFolderField = (field, value) => {
    setFolderForm((current) => ({ ...current, [field]: value }))
  }

  const updateFolderInput = (event) => {
    const { name, type, checked, value } = event.target
    if (name === 'name') setDuplicateWarning(null)
    if (name === 'folder_type' && value === '__add_new_type__') {
      setFolderTypeError('')
      setNewFolderTypeName('')
      setFolderTypeDialogOpen(true)
      return
    }
    if (name === 'client') {
      setFolderForm((current) => ({ ...current, client: value, case: '' }))
      return
    }
    if (name === 'case') {
      const nextCase = cases.find((caseItem) => String(caseItem.id) === String(value))
      setFolderForm((current) => ({
        ...current,
        case: value,
        court_forum: current.court_forum || nextCase?.court || '',
      }))
      return
    }
    updateFolderField(name, type === 'checkbox' ? checked : value)
  }

  const closeFolderTypeDialog = () => {
    if (folderTypeSaving) return
    setFolderTypeDialogOpen(false)
    setFolderTypeError('')
  }

  const addFolderType = async (event) => {
    event.preventDefault()
    const name = newFolderTypeName.trim().replace(/\s+/g, ' ')
    if (!name) {
      setFolderTypeError('Enter a folder type name.')
      return
    }
    setFolderTypeSaving(true)
    setFolderTypeError('')
    try {
      const folderType = await createBriefcaseFolderType(name)
      setCustomFolderTypes((current) => [...current, folderType].sort((a, b) => a.name.localeCompare(b.name)))
      updateFolderField('folder_type', folderType.name)
      setFolderTypeDialogOpen(false)
      setNewFolderTypeName('')
    } catch (err) {
      setFolderTypeError(err.message || 'Unable to add this folder type.')
    } finally {
      setFolderTypeSaving(false)
    }
  }

  const renameFolderType = async (event) => {
    event.preventDefault()
    const name = newFolderTypeName.trim().replace(/\s+/g, ' ')
    if (!name || !editingFolderType) return
    setFolderTypeSaving(true)
    try {
      const updated = await renameBriefcaseFolderType(editingFolderType.id, name)
      setCustomFolderTypes((items) => items.map((item) => item.id === updated.id ? updated : item))
      if (folderForm.folder_type === editingFolderType.name) updateFolderField('folder_type', updated.name)
      setEditingFolderType(null)
    } catch (err) { setFolderTypeError(err.message || 'Unable to rename this folder type.') } finally { setFolderTypeSaving(false) }
  }

  const removeFolderType = async (folderType) => {
    if (!window.confirm(`Remove “${folderType.name}”? Existing folders will keep their label.`)) return
    setFolderTypeSaving(true)
    try {
      await deleteBriefcaseFolderType(folderType.id)
      setCustomFolderTypes((items) => items.filter((item) => item.id !== folderType.id))
      if (folderForm.folder_type === folderType.name) updateFolderField('folder_type', '')
    } catch (err) { setFolderTypeError(err.message || 'Unable to remove this folder type.') } finally { setFolderTypeSaving(false) }
  }

  const toggleSection = (section) => {
    setOpenSection((current) => (current === section ? '' : section))
  }

  const jumpToSection = (section) => {
    setOpenSection(section)
    window.requestAnimationFrame(() => {
      document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  const scrollToFirstError = () => {
    const firstInvalid = formRef.current?.querySelector(':invalid')
    firstInvalid?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const getMissingRequiredSection = () => {
    if (!folderForm.name) return 'folder-details'
    return ''
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    setError('')

    const missingSection = getMissingRequiredSection()
    if (missingSection) {
      jumpToSection(missingSection)
      window.requestAnimationFrame(() => formRef.current?.reportValidity())
      return
    }

    if (!formRef.current?.reportValidity()) {
      scrollToFirstError()
      return
    }

    const {
      client,
      case: caseId,
      parent_id: parentId,
      ...folderFields
    } = folderForm
    const payload = {
      ...folderFields,
      ...(client ? { client: Number(client) } : {}),
      ...(caseId ? { case: Number(caseId) } : {}),
      parent_id: parentId ? Number(parentId) : null,
    }
    handleConfirm(payload)
  }

  const handleConfirm = async (payload = pendingPayload) => {
    setFlow('saving')
    if (duplicateWarning && duplicateWarning.name === payload?.name) payload = { ...payload, allow_duplicate_name: true }
    try {
      const savedFolder = editingFolderId
        ? await updateBriefcaseFolder(editingFolderId, payload)
        : await createBriefcaseFolder(payload)
      if (searchParams.get('returnTo')) {
        showSuccessToast(`Folder ${editingFolderId ? 'updated' : 'created'} successfully.`)
        if (returnSelectFolder && !editingFolderId && savedFolder?.id) {
          const separator = returnTarget.includes('?') ? '&' : '?'
          navigate(`${returnTarget}${separator}selectedFolder=${encodeURIComponent(savedFolder.id)}`, { state: location.state })
        } else {
          navigate(returnTarget)
        }
        return
      }
      showSuccessToast(`Folder ${editingFolderId ? 'updated' : 'created'} successfully.`)
      navigate('/documents')
    } catch (err) {
      const warning = duplicateFolderWarning(err)
      if (warning) {
        setDuplicateWarning({ name: payload?.name, message: warning })
        jumpToSection('folder-details')
      } else {
        setError(err.message || 'Unable to create folder.')
      }
      setFlow('idle')
    }
  }

  const resetFlow = () => {
    formRef.current?.reset()
    setFolderForm(initialFolderForm)
    setOpenSection('folder-details')
    setPendingPayload(null)
    setError('')
    setFlow('idle')
  }

  const hasUnsavedChanges = () => {
    return Object.entries(initialFolderForm).some(([key, value]) => folderForm[key] !== value)
  }

  const requestLeave = () => {}

  const saveAndLeave = () => {
    setFlow('saving')
    window.setTimeout(() => navigate(leaveTarget ?? '/documents'), 650)
  }

  const leaveWithoutSaving = () => {
    navigate(leaveTarget ?? '/documents')
  }

  return (
    <section className="add-case-page add-case-page--clean add-case-entry-page add-case-reference-page briefcase-form-page" aria-label="Create folder workspace">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back local-action-flow" onClick={(event) => requestLeave(event, returnTarget)} to={returnTarget}><ArrowLeft size={14} />{searchParams.get('returnTo') ? 'Back to Case' : 'Back to Briefcase'}</Link>
          <h1>{editingFolderId ? 'Edit Folder' : 'Create Folder'}</h1>
          <p>{editingFolderId ? 'Update this folder’s details and preferences.' : 'Create a folder for case papers, evidence, orders, contracts, or client KYC.'}</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="CreateFolder" />
        </div>
      </header>

      <nav className="add-case-progress briefcase-form-progress briefcase-form-progress--two" aria-label="Create folder progress">
        {sections.map(([id, title], index) => {
          const status = sectionStatuses[id]
          return <button className={[openSection === id ? 'is-active' : '', status === 'Completed' ? 'is-complete' : ''].filter(Boolean).join(' ')} key={id} onClick={() => jumpToSection(id)} type="button">
            <span>{status === 'Completed' ? <CheckCircle2 size={14} /> : index + 1}</span>
            <strong>{title}</strong>
            <small>{status}</small>
          </button>
        })}
      </nav>

      <section className="case-create-shell">
        <form aria-label="Create folder form" className="case-create-form client-short-form" id="create-folder-form" ref={formRef} onSubmit={handleSubmit}>
          {sections.map(([id, title, Icon], index) => (
            <SectionCard
              icon={Icon}
              id={id}
              index={index + 1}
              isOpen={openSection === id}
              key={id}
              onToggle={() => toggleSection(id)}
              status={sectionStatuses[id]}
              title={title}
            >
              {id === 'folder-details' && (
                <div className="form-grid case-form-grid">
                  <label><span>Folder Name *</span><input aria-describedby={duplicateNameHint ? 'duplicate-folder-name-help' : undefined} name="name" onChange={updateFolderInput} placeholder="Evidence Bundle" required value={folderForm.name} />{duplicateNameHint && <small className="folder-name-duplicate-hint" id="duplicate-folder-name-help" role="status"><AlertTriangle size={14} />{duplicateNameHint}</small>}</label>
                  <label><span>Folder Type <em>Optional</em></span><span className="briefcase-type-control"><select disabled={folderTypesLoading} name="folder_type" onChange={updateFolderInput} value={folderForm.folder_type}><option value="">{folderTypesLoading ? 'Loading types...' : 'Select type (optional)'}</option>{sharedFolderTypes.map((folderType) => <option key={folderType} value={folderType}>{folderType}</option>)}{customFolderTypes.map((folderType) => <option key={folderType.id} value={folderType.name}>{folderType.name}</option>)}<option value="__add_new_type__">+ Add New Type...</option></select></span></label>
                  <label><span>Parent Folder <em>Optional</em></span><select name="parent_id" onChange={updateFolderInput} value={folderForm.parent_id}><option value="">Top level</option>{folderOptions.filter((item) => String(item.id) !== String(editingFolderId)).map((item) => <option key={item.id} value={item.id}>{folderOptionLabel(item, item.path?.map((part) => part.name).join(' / ') || item.name)}</option>)}</select></label>
                  <label><span>Link to Client <em>Optional</em></span><select disabled={clientsLoading} name="client" onChange={updateFolderInput} value={folderForm.client}><option value="">{clientsLoading ? 'Loading clients...' : 'No client selected'}</option>{clients.map((client) => <option key={client.id} value={String(client.id)}>{client.name || client.display_name || `Client ${client.id}`}</option>)}</select>{clientsError && <small role="alert">{clientsError}</small>}</label>
                  <label><span>Link to Case <em>Optional</em></span><select disabled={casesLoading} name="case" onChange={updateFolderInput} value={folderForm.case}><option value="">{casesLoading ? 'Loading cases...' : 'No case selected'}</option>{availableCases.map((caseItem) => <option key={caseItem.id} value={String(caseItem.id)}>{caseItem.name || caseItem.case_no || `Case ${caseItem.id}`}</option>)}</select>{casesError && <small role="alert">{casesError}</small>}</label>
                  <label className="case-wide"><span>Internal Notes <em>Only your team sees these, never the client</em></span><textarea name="notes" onChange={updateFolderInput} placeholder="Strategy, fee remarks or other internal notes..." value={folderForm.notes} /></label>
                </div>
              )}

              {id === 'folder-advanced' && (
                <div className="briefcase-advanced-section">
                  <p className="briefcase-advanced-description">Pin, highlight and color-code folders. Changes appear immediately in the folder list.</p>
                  <div className="briefcase-advanced-options">
                    <label className="briefcase-preference-card">
                      <span className="briefcase-checkbox"><input checked={folderForm.is_pinned} name="is_pinned" onChange={updateFolderInput} type="checkbox" /><Check size={21} strokeWidth={4} /></span>
                      <span className="briefcase-preference-icon"><Pin size={25} /></span>
                      <span><strong>Pin Folder</strong><small>Keep at the top of your folders</small></span>
                    </label>
                    <label className="briefcase-preference-card">
                      <span className="briefcase-checkbox"><input checked={folderForm.is_important} name="is_important" onChange={updateFolderInput} type="checkbox" /><Check size={21} strokeWidth={4} /></span>
                      <span className="briefcase-preference-icon"><Star size={25} /></span>
                      <span><strong>Mark as Important</strong><small>Highlight priority documents</small></span>
                    </label>
                    <section className="briefcase-color-card" aria-label="Folder color">
                      <span className={`briefcase-folder-swatch is-${folderForm.label_color.toLowerCase()}`}><Folder size={28} /></span>
                      <div>
                        <strong>Folder Color</strong>
                        <div className="briefcase-color-options" role="radiogroup" aria-label="Choose folder color">
                          {['Purple', 'Blue', 'Green', 'Orange', 'Red'].map((color) => <button aria-checked={folderForm.label_color === color} aria-label={`${color}${folderForm.label_color === color ? ', selected' : ''}`} className={`is-${color.toLowerCase()} ${folderForm.label_color === color ? 'is-selected' : ''}`} key={color} onClick={() => updateFolderField('label_color', color)} role="radio" type="button">{folderForm.label_color === color && <Check size={19} />}</button>)}
                        </div>
                        <small>{folderForm.label_color} selected</small>
                      </div>
                    </section>
                  </div>
                  <p className="briefcase-sharing-note">To share, save the folder first and select Share with Client from its actions.</p>
                </div>
              )}
            </SectionCard>
          ))}
        </form>
        {duplicateWarning && <div className="folder-duplicate-warning" role="alert"><p>{duplicateWarning.message}</p><div><button className="secondary-button" onClick={() => { setDuplicateWarning(null); jumpToSection('folder-details'); document.querySelector('#create-folder-form [name="name"]')?.focus() }} type="button">Change name</button><button className="primary-button" disabled={flow === 'saving'} form="create-folder-form" type="submit">{editingFolderId ? 'Save anyway' : 'Create anyway'}</button></div></div>}
        {error && <p className="form-error">{error}</p>}
      </section>

      <footer className="client-sticky-footer add-case-reference-footer">
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, returnTarget)} to={returnTarget}><ArrowLeft size={15} />Back</Link>
        <span>
          <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, returnTarget)} to={returnTarget}>Cancel</Link>
          <button className="secondary-button" type="button"><Save size={16} />Save Draft</button>
          <button className="primary-button local-action-flow" form="create-folder-form" type="submit">{editingFolderId ? 'Save Changes' : 'Create Folder'} <ArrowRight size={16} /></button>
        </span>
      </footer>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Folder action status" aria-modal="true" role="dialog">
            {flow === 'confirm' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon"><CircleHelp size={21} /></span>
                  <div><strong>{editingFolderId ? 'Save Folder Changes?' : 'Create Folder?'}</strong><p>Please confirm the folder information before continuing.</p></div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button>
                  <button className="primary-button local-action-flow" onClick={handleConfirm} type="button">{editingFolderId ? 'Save Changes' : 'Create Folder'}</button>
                </div>
              </>
            )}
            {flow === 'saving' && (
              <div className="action-modal-heading">
                <span className="action-modal-icon is-loading"><Loader2 size={21} /></span>
                  <div><strong>{editingFolderId ? 'Saving Folder...' : 'Creating Folder...'}</strong><p>Please wait while Legal World saves the folder.</p></div>
                <div className="action-loading-bar"><span /></div>
              </div>
            )}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span>
                  <div><strong>{editingFolderId ? 'Folder Updated Successfully' : 'Folder Created Successfully'}</strong><p>The folder is ready for documents.</p></div>
                </div>
                <div className="action-modal-actions">
                  <Link className="secondary-button local-action-flow" to="/documents">Open Folder</Link>
                  <button className="secondary-button local-action-flow" onClick={resetFlow} type="button">Add Another Folder</button>
                  <Link className="primary-button local-action-flow" to="/documents">Go to Briefcase</Link>
                </div>
              </>
            )}
            {flow === 'leave' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span>
                  <div><strong>Unsaved Folder Information</strong><p>You have unsaved folder details.</p></div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button>
                  <button className="secondary-button local-action-flow" onClick={leaveWithoutSaving} type="button">Leave Without Saving</button>
                  <button className="primary-button local-action-flow" onClick={saveAndLeave} type="button">Save & Leave</button>
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {folderTypeDialogOpen && (
        <div className="action-modal-backdrop" onClick={(event) => event.target === event.currentTarget && closeFolderTypeDialog()} role="presentation">
          <section aria-labelledby="add-folder-type-title" aria-modal="true" className="action-modal folder-type-modal" role="dialog">
            <form onSubmit={addFolderType}>
              <div className="action-modal-heading">
                <span className="action-modal-icon"><Plus size={21} /></span>
                <div><strong id="add-folder-type-title">Add Folder Type</strong><p>Create a reusable type for your document folders.</p></div>
              </div>
              <label className="folder-type-input"><span>Folder type name</span><input autoFocus maxLength="80" onChange={(event) => setNewFolderTypeName(event.target.value)} placeholder="e.g. Affidavits, Tax Records, Property Documents" value={newFolderTypeName} /></label>
              <p className="folder-type-help">Names must be unique. This type will appear in Create Folder and the Type filter.</p>
              {folderTypeError && <p className="form-error" role="alert">{folderTypeError}</p>}
              <div className="action-modal-actions">
                <button className="secondary-button" disabled={folderTypeSaving} onClick={closeFolderTypeDialog} type="button">Cancel</button>
                <button className="primary-button" disabled={folderTypeSaving} type="submit">{folderTypeSaving ? <><Loader2 size={16} />Adding...</> : 'Add Type'}</button>
              </div>
            </form>
          </section>
        </div>
      )}
      {manageFolderTypesOpen && <div className="action-modal-backdrop" role="presentation"><section aria-modal="true" className="action-modal folder-type-modal" role="dialog"><div className="action-modal-heading"><span className="action-modal-icon"><Settings size={21} /></span><div><strong>Manage Folder Types</strong><p>Add, rename or remove your reusable folder types.</p></div></div><div className="folder-type-list">{customFolderTypes.length ? customFolderTypes.map((folderType) => <div className="folder-type-list-item" key={folderType.id}><span><strong>{folderType.name}</strong><small>{folderType.usage_count || 0} folders using this type</small></span><span><button className="secondary-button" disabled={folderTypeSaving} onClick={() => { setEditingFolderType(folderType); setNewFolderTypeName(folderType.name) }} type="button">Rename</button><button className="secondary-button" disabled={folderTypeSaving} onClick={() => removeFolderType(folderType)} type="button">Delete</button></span></div>) : <p className="folder-type-help">No custom types yet.</p>}</div><div className="action-modal-actions"><button className="secondary-button" onClick={() => setManageFolderTypesOpen(false)} type="button">Close</button><button className="primary-button" onClick={() => { setManageFolderTypesOpen(false); setFolderTypeDialogOpen(true) }} type="button"><Plus size={16} />Add New Type</button></div></section></div>}
      {editingFolderType && <div className="action-modal-backdrop" role="presentation"><section aria-modal="true" className="action-modal folder-type-modal" role="dialog"><form onSubmit={renameFolderType}><div className="action-modal-heading"><span className="action-modal-icon"><Settings size={21} /></span><div><strong>Rename Folder Type</strong><p>Existing folders using this type will be updated.</p></div></div><label className="folder-type-input"><span>Folder type name</span><input autoFocus maxLength="80" onChange={(event) => setNewFolderTypeName(event.target.value)} value={newFolderTypeName} /></label>{folderTypeError && <p className="form-error">{folderTypeError}</p>}<div className="action-modal-actions"><button className="secondary-button" onClick={() => setEditingFolderType(null)} type="button">Cancel</button><button className="primary-button" disabled={folderTypeSaving} type="submit">Save Name</button></div></form></section></div>}
    </section>
  )
}

export default CreateFolder
