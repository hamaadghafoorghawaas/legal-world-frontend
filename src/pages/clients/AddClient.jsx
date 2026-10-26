import {
  ArrowLeft,
  ArrowRight,
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Eye,
  FileCheck2,
  FileSignature,
  Loader2,
  Mail,
  Phone,
  Save,
  ScanSearch,
  ShieldCheck,
  Trash2,
  Upload,
  UserRound,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { baseUrlNoApi } from '../../@utils/constants'
import WatchGuide from '../../components/WatchGuide'
import {
  createClient,
  fetchClient,
  fetchResponsibleLawyers,
  uploadClientKycDocument,
  updateClient,
} from '../../services/clientService'
import { isFirmWorkspace } from '../../data/workspaceAccess'

const sections = [
  ['identity', 'Identity & KYC', FileCheck2],
  ['contact', 'Contact Information', Phone],
  ['conflict', 'Conflict Check', ScanSearch],
  ['profile', 'Legal Profile', ShieldCheck],
  ['billing', 'Billing Setup', FileSignature],
  ['portal', 'Portal Access', Mail],
]

const hasValue = (value) => {
  if (Array.isArray(value)) return value.length > 0
  if (value === null || value === undefined) return false
  return String(value).trim().length > 0
}

const statusFromFields = (fields) => {
  const filledFields = fields.filter(hasValue).length
  if (filledFields === fields.length) return 'Completed'
  if (filledFields > 0) return 'In progress'
  return 'Not started'
}

const getDocumentUrl = (documentItem) => {
  const path = documentItem.full_url || documentItem.file || documentItem.path || documentItem.url || ''
  if (!path || /^https?:\/\//i.test(path)) return path
  return `${baseUrlNoApi.replace(/\/$/, '')}/${path.replace(/^\//, '')}`
}

const initialForm = {
  clientType: 'individual',
  name: '',
  display_name: '',
  client_category: '',
  source: 'Referral',
  cnic_number: '',
  passport_number: '',
  ntn_number: '',
  registration_number: '',
  kyc_status: 'Pending',
  kyc_notes: '',
  phone: '',
  whatsapp: '',
  email: '',
  city: '',
  country: 'Pakistan',
  address: '',
  related_parties: '',
  related_companies: '',
  previous_counsel_or_referral: '',
  conflict_status: 'Pending',
  practice_area: '',
  risk_level: 'Normal',
  responsible_lawyer: '',
  responsible_lawyer_user: '',
  billing_type: '',
  opening_retainer: '',
  tax_or_withholding: 'Not applicable',
  portal_invite_status: 'Later',
  preferred_update_channel: 'WhatsApp',
  portal_internal_notes: '',
}

function normalizePayload(values, kycDocuments = []) {
  const billingType = String(values.billing_type || '').trim()
  return {
    client_type: values.clientType === 'company' ? 'Company' : 'Individual',
    client_category: values.client_category,
    source: values.source,
    name: values.name,
    display_name: values.display_name,
    cnic_number: values.cnic_number,
    passport_number: values.passport_number,
    ntn_number: values.ntn_number,
    registration_number: values.registration_number,
    kyc_status: values.kyc_status,
    kyc_notes: values.kyc_notes,
    kyc_documents: kycDocuments.map((documentItem) => ({
      name: documentItem.name,
      file: documentItem.file || documentItem.path || documentItem.full_url || documentItem.url,
    })),
    phone: values.phone,
    whatsapp: values.whatsapp,
    email: values.email,
    city: values.city,
    country: values.country,
    address: values.address,
    related_parties: values.related_parties,
    related_companies: values.related_companies,
    previous_counsel_or_referral: values.previous_counsel_or_referral,
    conflict_status: values.conflict_status,
    practice_area: values.practice_area,
    risk_level: values.risk_level,
    responsible_lawyer_user: values.responsible_lawyer_user ? Number(values.responsible_lawyer_user) : null,
    ...(billingType ? { billing_type: billingType } : {}),
    opening_retainer: values.opening_retainer ? Number(values.opening_retainer) : 0,
    tax_or_withholding: values.tax_or_withholding,
    portal_invite_status: values.portal_invite_status,
    preferred_update_channel: values.preferred_update_channel,
    portal_internal_notes: values.portal_internal_notes,
    status: 'Active',
  }
}

function SectionCard({ id, index, title, status, icon: Icon, isOpen, onToggle, children }) {
  return (
    <section className={`case-card add-case-ref-accordion ${isOpen ? 'is-open' : ''} client-accordion`} id={`client-${id}`}>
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

function ClientInput({ label, name, value, required, children, type = 'text', disabled, onChange, ...rest }) {
  return (
    <label>
      <span>{label}{required ? ' *' : ''}</span>
      {children || (
        <input
          disabled={disabled}
          name={name}
          onChange={onChange}
          required={required}
          type={type}
          value={value}
          {...rest}
        />
      )}
    </label>
  )
}

function AddClient() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const formRef = useRef(null)

  const clientId = searchParams.get('clientId')
  const readonly = searchParams.get('readonly') === '1'
  const isEdit = Boolean(clientId)
  const visibleSections = isFirmWorkspace()
    ? sections
    : sections.filter(([id]) => id !== 'profile')

  const [flow, setFlow] = useState('idle')
  const [clientType, setClientType] = useState(initialForm.clientType)
  const [openSection, setOpenSection] = useState('identity')
  const [uploadedFiles, setUploadedFiles] = useState([])
  const [initialUploadedFiles, setInitialUploadedFiles] = useState([])
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [loading, setLoading] = useState(false)
  const [uploadingKyc, setUploadingKyc] = useState(false)
  const [lawyersLoading, setLawyersLoading] = useState(true)
  const [lawyersError, setLawyersError] = useState('')
  const [lawyers, setLawyers] = useState([])
  const [error, setError] = useState('')
  const [initialValues, setInitialValues] = useState(initialForm)
  const [formData, setFormData] = useState(initialForm)

  const sectionStatuses = useMemo(() => ({
    information: statusFromFields([
      clientType,
      formData.name,
      formData.display_name,
      formData.client_category,
      formData.source,
    ]),
    identity: statusFromFields([
      ...(clientType === 'company'
        ? [formData.ntn_number, formData.registration_number]
        : [formData.cnic_number, formData.passport_number]),
      formData.kyc_status,
      formData.kyc_notes,
      uploadedFiles,
    ]),
    contact: statusFromFields([
      formData.phone,
      formData.whatsapp,
      formData.email,
      formData.city,
      formData.country,
      formData.address,
    ]),
    conflict: statusFromFields([
      formData.related_parties,
      formData.related_companies,
      formData.previous_counsel_or_referral,
      formData.conflict_status,
    ]),
    profile: statusFromFields([
      formData.practice_area,
      formData.risk_level,
      formData.responsible_lawyer_user || formData.responsible_lawyer,
    ]),
    billing: statusFromFields([
      formData.billing_type,
      formData.opening_retainer,
      formData.tax_or_withholding,
    ]),
    portal: statusFromFields([
      formData.portal_invite_status,
      formData.preferred_update_channel,
      formData.portal_internal_notes,
    ]),
  }), [clientType, formData, uploadedFiles])

  const title = isEdit ? (readonly ? 'Client Profile' : 'Edit Client') : 'Add New Client'

  useEffect(() => {
    let active = true

    fetchResponsibleLawyers()
      .then((items) => {
        if (active) setLawyers(items)
      })
      .catch((errorValue) => {
        if (active) setLawyersError(errorValue.message || 'Unable to load lawyers.')
      })
      .finally(() => {
        if (active) setLawyersLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    if (!isEdit) return

    const load = async () => {
      setLoading(true)
      setError('')
      try {
        const data = await fetchClient(clientId)
        if (!active) return

        const next = {
          clientType: data.client_type === 'Company' ? 'company' : 'individual',
          name: data.name || '',
          display_name: data.display_name || '',
          client_category: data.client_category || '',
          source: data.source || 'Referral',
          cnic_number: data.cnic_number || '',
          passport_number: data.passport_number || '',
          ntn_number: data.ntn_number || '',
          registration_number: data.registration_number || '',
          kyc_status: data.kyc_status || 'Pending',
          kyc_notes: data.kyc_notes || '',
          phone: data.phone || '',
          whatsapp: data.whatsapp || '',
          email: data.email || '',
          city: data.city || '',
          country: data.country || 'Pakistan',
          address: data.address || '',
          related_parties: data.related_parties || '',
          related_companies: data.related_companies || '',
          previous_counsel_or_referral: data.previous_counsel_or_referral || '',
          conflict_status: data.conflict_status || 'Pending',
          practice_area: data.practice_area || '',
          risk_level: data.risk_level || 'Normal',
          responsible_lawyer: data.responsible_lawyer || '',
          responsible_lawyer_user: data.responsible_lawyer_user ? String(data.responsible_lawyer_user) : '',
          billing_type: data.billing_type || '',
          opening_retainer: data.opening_retainer ?? '',
          tax_or_withholding: data.tax_or_withholding || 'Not applicable',
          portal_invite_status: data.portal_invite_status || 'Later',
          preferred_update_channel: data.preferred_update_channel || 'WhatsApp',
          portal_internal_notes: data.portal_internal_notes || '',
        }
        setFormData(next)
        setInitialValues(next)
        setClientType(next.clientType)
        const kycDocuments = (data.kyc_documents || []).map((documentItem) => ({
          ...documentItem,
          size: 'Uploaded document',
          progress: 100,
        }))
        setUploadedFiles(kycDocuments)
        setInitialUploadedFiles(kycDocuments)
        setOpenSection('identity')
      } catch (errorValue) {
        if (!active) return
        setError(errorValue.message || 'Unable to load client record.')
      } finally {
        if (active) setLoading(false)
      }
    }

    load()
    return () => {
      active = false
    }
  }, [clientId, isEdit])

  useEffect(() => {
    if (!readonly) return
    window.scrollTo({ behavior: 'smooth', top: 0 })
  }, [readonly])

  const setField = (field, value) => {
    setFormData((current) => ({ ...current, [field]: value }))
  }

  const toggleSection = (section) => {
    setOpenSection((current) => (current === section ? '' : section))
  }

  const jumpToSection = (target) => {
    if (target !== 'client-information') setOpenSection(target.replace('client-', ''))
    window.requestAnimationFrame(() => {
      document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  const handleFiles = async (event) => {
    const selectedFiles = Array.from(event.target.files ?? [])
    if (!selectedFiles.length) return

    setUploadingKyc(true)
    setError('')
    try {
      const nextFiles = await Promise.all(selectedFiles.map(async (file) => {
        const uploaded = await uploadClientKycDocument(file)
        return {
          name: file.name,
          size: `${Math.max(file.size / 1024, 1).toFixed(0)} KB`,
          file: uploaded.storage_path || uploaded.path || uploaded.full_url || uploaded.url,
          path: uploaded.path || uploaded.full_url || uploaded.url,
          full_url: uploaded.full_url,
          progress: 100,
        }
      }))
      setUploadedFiles((current) => [...current, ...nextFiles])
    } catch (errorValue) {
      setError(errorValue.message || 'Unable to upload KYC document.')
    } finally {
      setUploadingKyc(false)
      event.target.value = ''
    }
  }

  const removeFile = (fileName) => {
    setUploadedFiles((current) => current.filter((file) => file.name !== fileName))
  }

  const hasUnsavedChanges = useMemo(
    () => Object.keys(formData).some((field) => formData[field] !== initialValues[field])
      || JSON.stringify(uploadedFiles) !== JSON.stringify(initialUploadedFiles),
    [formData, initialUploadedFiles, initialValues, uploadedFiles],
  )

  const scrollToFirstError = () => {
    const firstInvalid = formRef.current?.querySelector(':invalid')
    firstInvalid?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const requestLeave = (event, target) => {
    if (!hasUnsavedChanges) return
    event.preventDefault()
    setLeaveTarget(target)
    setFlow('leave')
  }

  const handleSubmit = (event) => {
    event.preventDefault()

    if (!formRef.current?.reportValidity()) {
      scrollToFirstError()
      return
    }

    if (!hasUnsavedChanges && isEdit) {
      setFlow('success')
      return
    }

    setFlow('confirm')
  }

  const saveClient = async () => {
    setFlow('saving')
    setError('')
    try {
      const payload = normalizePayload(formData, uploadedFiles)
      if (isEdit && clientId) {
        await updateClient(clientId, payload)
      } else {
        await createClient(payload)
      }
      setFlow('success')
      return true
    } catch (errorValue) {
      setFlow('idle')
      setError(errorValue.message || 'Unable to save client.')
      return false
    }
  }

  const saveAndLeave = async () => {
    const success = await saveClient()
    if (success) {
      navigate(leaveTarget ?? '/clients')
    }
  }

  const leaveWithoutSaving = () => {
    navigate(leaveTarget ?? '/clients')
  }

  const resetFlow = () => {
    setFormData(initialForm)
    setClientType('individual')
    setUploadedFiles([])
    setInitialUploadedFiles([])
    setOpenSection('identity')
    setFlow('idle')
  }

  return (
    <section className="add-case-page add-client-page add-case-page--clean add-case-entry-page add-case-reference-page" aria-label="Add client workspace">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back local-action-flow" onClick={(event) => requestLeave(event, '/clients')} to="/clients"><ArrowLeft size={14} />Back to Clients</Link>
          <h1>{title}</h1>
          <p>Create a client profile and link it with cases, billing, documents, and portal access.</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="AddClient" />
        </div>
      </header>

      <nav className="add-case-progress add-client-progress" aria-label="Add client progress">
        {[
          ['client-information', 'Client Type', sectionStatuses.information],
          ...visibleSections.map(([id, title]) => [`client-${id}`, title, sectionStatuses[id]]),
        ].map(([target, title, status], index) => (
          <button
            className={[
              index === 0 || target === `client-${openSection}` ? 'is-active' : '',
              status === 'Completed' ? 'is-complete' : '',
            ].filter(Boolean).join(' ')}
            key={target}
            onClick={() => jumpToSection(target)}
            type="button"
          >
            <span>{status === 'Completed' ? <CheckCircle2 size={14} /> : index + 1}</span>
            <strong>{title}</strong>
            <small>{status}</small>
          </button>
        ))}
      </nav>

      <section className="case-create-shell">
        {loading ? (
          <div className="action-modal-backdrop" role="presentation">
            <section className="action-modal" aria-label="Loading client">
              <div className="action-modal-heading">
                <span className="action-modal-icon is-loading"><Loader2 size={21} /></span>
                <div><strong>Loading client profile</strong><p>Please wait while we load client details.</p></div>
                <div className="action-loading-bar"><span /></div>
              </div>
            </section>
          </div>
        ) : null}

        <form aria-label="Add client form" className="case-create-form client-short-form" id="add-client-form" ref={formRef} onSubmit={handleSubmit}>
          <section className="case-card add-case-ref-accordion client-type-card" id="client-information">
            <div className="case-card-title"><span><UserRound size={18} /></span><div><h2>1. Client Type</h2><p>Select client type and basic information.</p></div></div>
            <div className="client-type-grid">
              <label>
                <input checked={clientType === 'individual'} disabled={readonly} name="clientType" onChange={() => { setClientType('individual'); setField('clientType', 'individual') }} type="radio" />
                <span><UserRound size={18} /><strong>Individual</strong><small>Person, family member, complainant, accused, employee</small></span>
              </label>
              <label>
                <input checked={clientType === 'company'} disabled={readonly} name="clientType" onChange={() => { setClientType('company'); setField('clientType', 'company') }} type="radio" />
                <span><Building2 size={18} /><strong>Company / Firm</strong><small>Private company, partnership, NGO, government body</small></span>
              </label>
            </div>
            <div className="form-grid case-form-grid">
              <ClientInput
                label="Client Name"
                name="name"
                onChange={(event) => setField('name', event.target.value)}
                required
                value={formData.name}
              >
                <input autoComplete="off" disabled={readonly} placeholder="Full legal name" required value={formData.name} onChange={(event) => setField('name', event.target.value)} />
              </ClientInput>
              <ClientInput
                label="Display Name"
                name="display_name"
                onChange={(event) => setField('display_name', event.target.value)}
                value={formData.display_name}
              >
                <input disabled={readonly} placeholder="Short name for dashboard" value={formData.display_name} onChange={(event) => setField('display_name', event.target.value)} />
              </ClientInput>
              <ClientInput
                label="Client Category"
                name="client_category"
                required
                value={formData.client_category}
              >
                <select disabled={readonly} onChange={(event) => setField('client_category', event.target.value)} required value={formData.client_category}>
                  <option value="" disabled>Select category</option>
                  <option>Individual</option>
                  <option>Company</option>
                  <option>Government</option>
                  <option>Law firm referral</option>
                </select>
              </ClientInput>
              <ClientInput label="Client Source" name="source" value={formData.source}>
                <select disabled={readonly} onChange={(event) => setField('source', event.target.value)} value={formData.source}>
                  <option>Referral</option>
                  <option>Walk-in</option>
                  <option>Website</option>
                  <option>Existing client</option>
                  <option>Court reference</option>
                </select>
              </ClientInput>
            </div>
          </section>

          {visibleSections.map(([id, title, Icon], index) => (
            <SectionCard
              icon={Icon}
              id={id}
              index={index + 2}
              isOpen={openSection === id}
              key={id}
              onToggle={() => toggleSection(id)}
              status={sectionStatuses[id]}
              title={title}
            >
              {id === 'identity' && (
                <>
                  <div className="form-grid case-form-grid">
                    {clientType === 'individual' ? (
                      <>
                        <ClientInput label="CNIC Number" name="cnic_number" required value={formData.cnic_number}>
                          <input disabled={readonly} placeholder="42101-0000000-0" required value={formData.cnic_number} onChange={(event) => setField('cnic_number', event.target.value)} />
                        </ClientInput>
                        <ClientInput label="Passport Number" name="passport_number" value={formData.passport_number}>
                          <input disabled={readonly} placeholder="Optional passport number" value={formData.passport_number} onChange={(event) => setField('passport_number', event.target.value)} />
                        </ClientInput>
                        <ClientInput label="KYC Status" name="kyc_status" value={formData.kyc_status}>
                          <select disabled={readonly} onChange={(event) => setField('kyc_status', event.target.value)} value={formData.kyc_status}>
                            <option>Pending</option>
                            <option>Verified</option>
                            <option>Needs documents</option>
                          </select>
                        </ClientInput>
                      </>
                    ) : (
                      <>
                        <ClientInput label="NTN Number" name="ntn_number" required value={formData.ntn_number}>
                          <input disabled={readonly} placeholder="Company NTN" required value={formData.ntn_number} onChange={(event) => setField('ntn_number', event.target.value)} />
                        </ClientInput>
                        <ClientInput label="Registration Number" name="registration_number" required value={formData.registration_number}>
                          <input disabled={readonly} placeholder="SECP registration no." required value={formData.registration_number} onChange={(event) => setField('registration_number', event.target.value)} />
                        </ClientInput>
                        <ClientInput label="Company KYC Status" name="kyc_status" value={formData.kyc_status}>
                          <select disabled={readonly} onChange={(event) => setField('kyc_status', event.target.value)} value={formData.kyc_status}>
                            <option>Pending</option>
                            <option>Verified</option>
                            <option>Needs documents</option>
                          </select>
                        </ClientInput>
                      </>
                    )}
                    <ClientInput label="KYC Notes" name="kyc_notes" value={formData.kyc_notes}>
                      <input disabled={readonly} placeholder="Any verification notes or missing documents" value={formData.kyc_notes} onChange={(event) => setField('kyc_notes', event.target.value)} />
                    </ClientInput>
                  </div>

                  <div className="client-kyc-upload">
                    <div>
                      <strong>KYC Documents</strong>
                      <p>Upload CNIC, Passport, NTN, authority letter, registration certificate, or other verification documents.</p>
                    </div>
                    <label className="case-upload client-upload">
                      <Upload size={22} />
                      <strong>Drag & drop upload</strong>
                      <span>PDF, JPG, PNG, DOCX supported. Multiple files allowed.</span>
                      <input accept=".pdf,.jpg,.jpeg,.png,.docx" disabled={readonly || uploadingKyc} multiple onChange={handleFiles} type="file" />
                      <em>{uploadingKyc ? 'Uploading...' : 'Click to upload'}</em>
                    </label>
                    {clientType === 'company' && (
                      <div className="client-company-upload-hints">
                        <span>Authority Letter upload</span>
                        <span>Incorporation Documents upload</span>
                      </div>
                    )}
                    <div className="client-file-list">
                      {uploadedFiles.map((file) => (
                        <div className="client-file-item" key={file.id || file.file || file.path || file.name}>
                          <span><strong>{file.name}</strong><small>{file.size}</small></span>
                          <div className="client-progress"><i style={{ width: `${file.progress}%` }} /></div>
                          <div className="client-file-actions">
                            <a aria-label={`View ${file.name}`} href={getDocumentUrl(file)} rel="noreferrer" target="_blank" title="View document"><Eye size={15} /></a>
                            {!readonly && <button aria-label={`Remove ${file.name}`} onClick={() => removeFile(file.name)} title="Remove document" type="button"><Trash2 size={15} /></button>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {id === 'contact' && (
                <div className="form-grid case-form-grid">
                  <ClientInput label="Mobile" name="phone" required value={formData.phone}>
                    <input disabled={readonly} placeholder="+92 300 1234567" required value={formData.phone} onChange={(event) => setField('phone', event.target.value)} />
                  </ClientInput>
                  <ClientInput label="WhatsApp" name="whatsapp" value={formData.whatsapp}>
                    <input disabled={readonly} placeholder="+92 300 1234567" value={formData.whatsapp} onChange={(event) => setField('whatsapp', event.target.value)} />
                  </ClientInput>
                  <ClientInput label="Email" name="email" value={formData.email}>
                    <input disabled={readonly} placeholder="client@example.com" type="email" value={formData.email} onChange={(event) => setField('email', event.target.value)} />
                  </ClientInput>
                  <ClientInput label="City" name="city" required value={formData.city}>
                    <input disabled={readonly} placeholder="Karachi, Lahore, Islamabad..." required value={formData.city} onChange={(event) => setField('city', event.target.value)} />
                  </ClientInput>
                  <ClientInput label="Country" name="country" value={formData.country}>
                    <input disabled={readonly} defaultValue={formData.country} value={formData.country} onChange={(event) => setField('country', event.target.value)} />
                  </ClientInput>
                  <ClientInput label="Address" name="address" value={formData.address}>
                    <input disabled={readonly} className="case-wide" placeholder="Office / residence address" value={formData.address} onChange={(event) => setField('address', event.target.value)} />
                  </ClientInput>
                </div>
              )}

              {id === 'conflict' && (
                <div className="form-grid case-form-grid">
                  <ClientInput label="Related Parties" name="related_parties" value={formData.related_parties}>
                    <input disabled={readonly} placeholder="Opposing party, directors, family, witnesses" value={formData.related_parties} onChange={(event) => setField('related_parties', event.target.value)} />
                  </ClientInput>
                  <ClientInput label="Related Companies" name="related_companies" value={formData.related_companies}>
                    <input disabled={readonly} placeholder="Group companies or business names" value={formData.related_companies} onChange={(event) => setField('related_companies', event.target.value)} />
                  </ClientInput>
                  <ClientInput label="Previous Counsel / Referral" name="previous_counsel_or_referral" value={formData.previous_counsel_or_referral}>
                    <input disabled={readonly} placeholder="Optional" value={formData.previous_counsel_or_referral} onChange={(event) => setField('previous_counsel_or_referral', event.target.value)} />
                  </ClientInput>
                  <ClientInput label="Conflict Status" name="conflict_status" value={formData.conflict_status}>
                    <select disabled={readonly} onChange={(event) => setField('conflict_status', event.target.value)} value={formData.conflict_status}>
                      <option>Pending</option>
                      <option>Clear</option>
                      <option>Needs review</option>
                    </select>
                  </ClientInput>
                </div>
              )}

              {id === 'profile' && (
                <div className="form-grid case-form-grid">
                  <ClientInput label="Practice Area" name="practice_area" value={formData.practice_area}>
                    <select disabled={readonly} onChange={(event) => setField('practice_area', event.target.value)} value={formData.practice_area}>
                      <option value="" disabled>Select area</option>
                      <option>Civil</option>
                      <option>Criminal</option>
                      <option>Family</option>
                      <option>Corporate</option>
                      <option>Tax</option>
                      <option>Property</option>
                    </select>
                  </ClientInput>
                  <ClientInput label="Risk Level" name="risk_level" value={formData.risk_level}>
                    <select disabled={readonly} onChange={(event) => setField('risk_level', event.target.value)} value={formData.risk_level}>
                      <option>Low</option>
                      <option>Normal</option>
                      <option>High</option>
                    </select>
                  </ClientInput>
                  <ClientInput label="Responsible Lawyer" name="responsible_lawyer_user" value={formData.responsible_lawyer_user}>
                    <select disabled={readonly || lawyersLoading} onChange={(event) => setField('responsible_lawyer_user', event.target.value)} value={formData.responsible_lawyer_user}>
                      <option value="">{lawyersLoading ? 'Loading lawyers...' : 'Select lawyer'}</option>
                      {lawyers.map((lawyer) => {
                        const lawyerName = lawyer.name || lawyer.full_name || lawyer.email
                        return <option key={lawyer.id || lawyer.email} value={lawyer.id}>{lawyerName}</option>
                      })}
                    </select>
                    {!formData.responsible_lawyer_user && formData.responsible_lawyer && (
                      <small>Legacy assignment: {formData.responsible_lawyer}. Select a lawyer account to enable notifications.</small>
                    )}
                    {lawyersError && <small role="alert">{lawyersError}</small>}
                  </ClientInput>
                </div>
              )}

              {id === 'billing' && (
                <div className="form-grid case-form-grid">
                  <ClientInput label="Billing Type" name="billing_type" value={formData.billing_type}>
                    <select disabled={readonly} onChange={(event) => setField('billing_type', event.target.value)} value={formData.billing_type}>
                      <option value="">No billing type</option>
                      <option>Fixed fee</option>
                      <option>Hourly</option>
                      <option>Retainer</option>
                      <option>Stage-based</option>
                    </select>
                  </ClientInput>
                  <ClientInput label="Opening Retainer" name="opening_retainer" value={formData.opening_retainer}>
                    <input type='number' disabled={readonly} placeholder="PKR amount" value={formData.opening_retainer} onChange={(event) => setField('opening_retainer', event.target.value)} />
                  </ClientInput>
                  <ClientInput label="Tax / Withholding" name="tax_or_withholding" value={formData.tax_or_withholding}>
                    <select disabled={readonly} onChange={(event) => setField('tax_or_withholding', event.target.value)} value={formData.tax_or_withholding}>
                      <option>Not applicable</option>
                      <option>Apply tax</option>
                      <option>Withholding required</option>
                    </select>
                  </ClientInput>
                </div>
              )}

              {id === 'portal' && (
                <div className="form-grid case-form-grid">
                  <ClientInput label="Portal Invite" name="portal_invite_status" value={formData.portal_invite_status}>
                    <select disabled={readonly} onChange={(event) => setField('portal_invite_status', event.target.value)} value={formData.portal_invite_status}>
                      <option>Send now</option>
                      <option>Later</option>
                      <option>Disable</option>
                    </select>
                  </ClientInput>
                  <ClientInput label="Preferred Updates" name="preferred_update_channel" value={formData.preferred_update_channel}>
                    <select disabled={readonly} onChange={(event) => setField('preferred_update_channel', event.target.value)} value={formData.preferred_update_channel}>
                      <option>WhatsApp</option>
                      <option>Email</option>
                      <option>Phone call</option>
                      <option>Client portal</option>
                    </select>
                  </ClientInput>
                  <ClientInput label="Internal Notes" name="portal_internal_notes" value={formData.portal_internal_notes}>
                    <textarea
                      disabled={readonly}
                      onChange={(event) => setField('portal_internal_notes', event.target.value)}
                      placeholder="Optional onboarding notes for your firm..."
                      value={formData.portal_internal_notes}
                    />
                  </ClientInput>
                </div>
              )}
            </SectionCard>
          ))}
        </form>
      </section>

      <footer className="client-sticky-footer add-case-reference-footer">
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/clients')} to="/clients"><ArrowLeft size={15} />Back</Link>
        <span>
          <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/clients')} to="/clients">Cancel</Link>
          {!readonly && <button className="primary-button local-action-flow" form="add-client-form" type="submit"><Save size={16} />{isEdit ? 'Update Client' : 'Save Client'} <ArrowRight size={16} /></button>}
        </span>
      </footer>

      {error ? <div role="status" className="action-toast"><AlertTriangle size={16} />{error}</div> : null}
      {flow !== 'idle' && !loading && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Client action status" aria-modal="true" role="dialog">
            {flow === 'confirm' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon"><CircleHelp size={21} /></span>
                  <div>
                    <strong>{isEdit ? 'Update Client?' : 'Create Client?'}</strong>
                    <p>Please confirm that the client information is correct before saving the profile.</p>
                  </div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button>
                  <button className="primary-button local-action-flow" onClick={saveClient} type="button">{isEdit ? 'Update Client' : 'Create Client'}</button>
                </div>
              </>
            )}
            {flow === 'saving' && (
              <div className="action-modal-heading">
                <span className="action-modal-icon is-loading"><Loader2 size={21} /></span>
                <div>
                  <strong>{isEdit ? 'Updating Client...' : 'Saving Client...'}</strong>
                  <p>Please wait while Legal World saves the client profile.</p>
                </div>
                <div className="action-loading-bar"><span /></div>
              </div>
            )}
            {flow === 'success' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span>
                  <div>
                    <strong>{isEdit ? 'Client Updated' : 'Client Created'} Successfully</strong>
                    <p>Client profile has been saved.</p>
                  </div>
                </div>
                <div className="action-modal-actions">
                  {/* <Link className="secondary-button local-action-flow" to="/clients">Open Client List</Link> */}
                  {!isEdit && <button className="secondary-button local-action-flow" onClick={resetFlow} type="button">Add Another Client</button>}
                  <Link className="primary-button local-action-flow" to="/clients">Go to Clients List</Link>
                </div>
              </>
            )}
            {flow === 'leave' && (
              <>
                <div className="action-modal-heading">
                  <span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span>
                  <div>
                    <strong>Unsaved Client Information</strong>
                    <p>You have unsaved client details. Do you want to save before leaving?</p>
                  </div>
                </div>
                <div className="action-modal-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button>
                  <button className="secondary-button local-action-flow" onClick={leaveWithoutSaving} type="button">Leave Without Saving</button>
                  <button className="primary-button local-action-flow" onClick={() => saveAndLeave()} type="button">Save & Leave</button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </section>
  )
}

export default AddClient
