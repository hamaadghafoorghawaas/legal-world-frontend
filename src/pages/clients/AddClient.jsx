import {
  ArrowLeft,
  ArrowRight,
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Eye,
  Files,
  Loader2,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  UserRound,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { baseUrlNoApi } from '../../@utils/constants'
import WatchGuide from '../../components/WatchGuide'
import { showSuccessToast } from '../../utils/appToast'
import {
  createClient,
  checkClientDuplicates,
  fetchClient,
  uploadClientKycDocument,
  updateClient,
} from '../../services/clientService'
import { isFirmWorkspace } from '../../data/workspaceAccess'
import { displayClientNumber } from '../../utils/clientNumber'
import { CLIENT_IDENTITY_DOCUMENT_ACCEPT, CLIENT_IDENTITY_DOCUMENT_RULE, validateClientIdentityDocument } from '../../utils/clientIdentityDocuments'
import { groupNationalDigits, nationalDigits } from '../../utils/phoneNumber'

const sections = [
  // ['identity', 'Identity & KYC', FileCheck2],
  // ['conflict', 'Conflict Check', ScanSearch],
  ['profile', 'Legal Profile', ShieldCheck],
  // ['billing', 'Billing Setup', FileSignature],
  // ['portal', 'Portal Access', Mail],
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

// The field takes a Pakistani CNIC or a passport number. As soon as the value
// contains a letter it is treated as a passport (letters and digits, upper
// case, no mask); an all-digit value gets the 5-7-1 CNIC mask.
const formatCnicOrPassport = (value) => {
  const source = String(value || '')
  if (/[a-z]/i.test(source)) return source.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 20)
  return formatCnic(source)
}

const formatCnic = (value) => {
  const digits = String(value || '').replace(/\D/g, '').slice(0, 13)
  if (digits.length <= 5) return digits
  if (digits.length <= 12) return `${digits.slice(0, 5)}-${digits.slice(5)}`
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`
}

const formatPakistaniPhone = (value) => groupNationalDigits(nationalDigits(value).slice(0, 10))

// Format checks, the same rules as the server (billing_invoice/client_validation.py).
// Empty values return '': the required attribute handles missing fields.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

const cnicOrPassportError = (value) => {
  const text = String(value || '').trim()
  if (!text) return ''
  if (/[a-z]/i.test(text)) {
    const compact = text.replace(/[\s-]/g, '')
    return /^[a-z0-9]{6,20}$/i.test(compact) && /\d/.test(compact) ? '' : 'Passport number must be 6 to 20 letters and digits.'
  }
  return text.replace(/\D/g, '').length === 13 ? '' : 'CNIC must have 13 digits (e.g. 35202-1234567-1).'
}

const phoneError = (value, { mobile = false } = {}) => {
  if (!String(value || '').trim()) return ''
  const digits = nationalDigits(value)
  if (mobile) return /^3\d{9}$/.test(digits) ? '' : 'Enter a mobile number with 10 digits after +92 (e.g. +92 300 1234567).'
  return [9, 10].includes(digits.length) ? '' : 'Enter a phone number with 9 or 10 digits after +92 (e.g. +92 51 1234567).'
}

const emailError = (value) => {
  const text = String(value || '').trim()
  if (!text) return ''
  return EMAIL_PATTERN.test(text) ? '' : 'Enter a full email address (e.g. name@example.com).'
}

const ntnError = (value) => {
  const text = String(value || '').trim()
  if (!text) return ''
  return /^\d{7}-\d$/.test(text) ? '' : 'NTN / Tax ID must have 7 digits, a hyphen, and 1 check digit (e.g. 1234567-8).'
}

// A section with an invalid value is never "Completed", even if every field is filled.
const withFormatErrors = (status, errors, fields) => (
  status === 'Completed' && fields.some((field) => errors[field]) ? 'In progress' : status
)

const normalizeDuplicateIdentifier = (field, value) => {
  const source = String(value || '').trim()
  // cnic_number may hold a passport number, so letters must survive here too.
  return source.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
}

function PhoneNumberInput({ disabled, label, name, required, value, onChange, onBlur, error, warning, placeholder = '300 1234567' }) {
  const localNumber = formatPakistaniPhone(value)
  const displayPlaceholder = placeholder.startsWith('+92') ? placeholder : `+92 ${placeholder}`

  return (
    <ClientInput error={error} label={label} name={name} required={required} value={value} warning={warning}>
      <span className="phone-number-field">
        <input
          aria-invalid={Boolean(error)}
          autoComplete="tel"
          disabled={disabled}
          name={name}
          onBlur={onBlur}
          inputMode="tel"
          placeholder={displayPlaceholder}
          required={required}
          value={localNumber ? `+92 ${localNumber}` : ''}
          onChange={(event) => {
            const formatted = formatPakistaniPhone(event.target.value)
            onChange(formatted ? `+92 ${formatted}` : '')
          }}
        />
      </span>
    </ClientInput>
  )
}

const initialForm = {
  clientType: 'individual',
  client_category: 'Individual',
  name: '',
  source: 'Referral',
  cnic_number: '',
  passport_number: '',
  ntn_number: '',
  registration_number: '',
  authorized_representative: '',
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
  const isCompany = values.clientType === 'company'
  return {
    client_type: isCompany ? 'Company' : 'Individual',
    client_category: values.client_category,
    source: values.source,
    name: values.name,
    // Never retain identity fields that are hidden by the selected client type.
    cnic_number: isCompany ? '' : values.cnic_number,
    passport_number: isCompany ? '' : values.passport_number,
    ntn_number: isCompany ? values.ntn_number : '',
    registration_number: isCompany ? values.registration_number : '',
    authorized_representative: isCompany ? values.authorized_representative.trim() : '',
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
    // Status is not sent: it is only changed by Archive and Restore, so saving
    // this form can never overwrite it.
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

function ClientInput({ label, name, value, required, children, type = 'text', disabled, onChange, error, warning, ...rest }) {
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
      {error && <small className="case-field-error" role="alert">{error}</small>}
      {warning && <small className="client-duplicate-warning" role="status">{warning}</small>}
    </label>
  )
}

function AddClient() {
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const formRef = useRef(null)
  const clientCreationDraftRef = useRef(null)

  const clientId = searchParams.get('clientId')
  const returnTo = searchParams.get('returnTo')
  const readonly = searchParams.get('readonly') === '1'
  const isEdit = Boolean(clientId)
  const visibleSections = isFirmWorkspace()
    ? sections
    : sections.filter(([id]) => id !== 'profile')

  const [flow, setFlow] = useState('idle')
  const [clientType, setClientType] = useState(initialForm.clientType)
  const [openSection, setOpenSection] = useState('')
  const [uploadedFiles, setUploadedFiles] = useState([])
  const [initialUploadedFiles, setInitialUploadedFiles] = useState([])
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [loading, setLoading] = useState(false)
  const [uploadingKyc, setUploadingKyc] = useState(false)
  // State updates do not take effect before a second Enter keypress. This ref
  // is synchronous, so it blocks every duplicate submit path immediately.
  const submitLockRef = useRef(false)
  const [error, setError] = useState('')
  const [canRetrySave, setCanRetrySave] = useState(false)
  const [duplicateMatches, setDuplicateMatches] = useState([])
  const [duplicateWarnings, setDuplicateWarnings] = useState({})
  const [pendingClientType, setPendingClientType] = useState(null)
  const [initialValues, setInitialValues] = useState(initialForm)
  const [formData, setFormData] = useState(initialForm)

  // Format errors per field. Shown once the field has been left (or on save),
  // and they keep the section badge at "In progress".
  const [touchedFields, setTouchedFields] = useState({})
  const formatErrors = useMemo(() => ({
    cnic_number: clientType === 'company' ? '' : cnicOrPassportError(formData.cnic_number),
    phone: phoneError(formData.phone, { mobile: clientType !== 'company' }),
    whatsapp: phoneError(formData.whatsapp, { mobile: true }),
    email: emailError(formData.email),
    ntn_number: clientType === 'company' ? ntnError(formData.ntn_number) : '',
  }), [clientType, formData.cnic_number, formData.phone, formData.whatsapp, formData.email, formData.ntn_number])
  const markTouched = (field) => setTouchedFields((current) => (current[field] ? current : { ...current, [field]: true }))
  const shownError = (field) => (touchedFields[field] ? formatErrors[field] : '')

  const sectionStatuses = useMemo(() => ({
    information: withFormatErrors(statusFromFields([
      clientType,
      formData.name,
      formData.phone,
      ...(clientType === 'company' ? [] : [formData.cnic_number]),
      formData.source,
    ]), formatErrors, ['phone', 'cnic_number', 'email', 'ntn_number']),
    identity: statusFromFields([
      ...(clientType === 'company'
        ? [formData.ntn_number, formData.registration_number]
        : [formData.cnic_number, formData.passport_number]),
      formData.kyc_status,
      formData.kyc_notes,
      uploadedFiles,
    ]),
    contact: withFormatErrors(statusFromFields([
      formData.phone,
      formData.whatsapp,
      formData.email,
      formData.city,
      formData.country,
      formData.address,
    ]), formatErrors, ['phone', 'whatsapp', 'email']),
    conflict: statusFromFields([
      formData.related_parties,
      formData.related_companies,
      formData.previous_counsel_or_referral,
      formData.conflict_status,
    ]),
    profile: statusFromFields([
      formData.practice_area,
      formData.risk_level,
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
  }), [clientType, formData, formatErrors, uploadedFiles])

  const title = isEdit ? (readonly ? 'Client Profile' : 'Edit Client') : 'Add New Client'
  const returnedClientDraft = location.state?.clientCreationDraft || clientCreationDraftRef.current
  const isExistingClientPreview = readonly && Boolean(returnedClientDraft)

  useEffect(() => {
    if (isEdit) return

    const draft = location.state?.clientCreationDraft || clientCreationDraftRef.current
    if (!draft?.formData) return

    const restoredFormData = { ...initialForm, ...draft.formData }
    setFormData(restoredFormData)
    setClientType(draft.clientType || restoredFormData.clientType || 'individual')
    setUploadedFiles(draft.uploadedFiles || [])
    setInitialValues(initialForm)
    setInitialUploadedFiles([])
    setOpenSection(draft.openSection || '')
    setDuplicateMatches([])
    setFlow('idle')
  }, [isEdit, location.key, location.state])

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
          client_category: data.client_category || (data.client_type === 'Company' ? 'Company' : 'Individual'),
          name: data.name || '',
          source: data.source || 'Referral',
          cnic_number: data.cnic_number || '',
          passport_number: data.passport_number || '',
          ntn_number: data.ntn_number || '',
          registration_number: data.registration_number || '',
          authorized_representative: data.authorized_representative || '',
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
        setOpenSection('')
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
    setDuplicateWarnings((current) => (current[field] ? { ...current, [field]: '' } : current))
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

    const invalidFile = selectedFiles.find((file) => validateClientIdentityDocument(file))
    if (invalidFile) {
      setError(validateClientIdentityDocument(invalidFile))
      event.target.value = ''
      return
    }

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
  const duplicateIdentifiersChanged = useMemo(
    () => ['cnic_number', 'passport_number', 'ntn_number', 'registration_number', 'phone', 'email'].some(
      (field) => normalizeDuplicateIdentifier(field, formData[field]) !== normalizeDuplicateIdentifier(field, initialValues[field]),
    ),
    [formData, initialValues],
  )

  const duplicatePayload = (values = formData) => ({
    cnic_number: values.cnic_number,
    passport_number: values.passport_number,
    ntn_number: values.ntn_number,
    registration_number: values.registration_number,
    phone: values.phone,
    email: values.email,
    ...(isEdit && clientId ? { exclude_client_id: clientId } : {}),
  })

  const checkIdentifierOnBlur = async (field) => {
    if (readonly || formatErrors[field]) return

    const value = formData[field]
    if (!normalizeDuplicateIdentifier(field, value)) return

    try {
      const result = await checkClientDuplicates({
        [field]: value,
        ...(isEdit && clientId ? { exclude_client_id: clientId } : {}),
      })
      const matches = result.matches || []
      if (matches.length) {
        const label = { cnic_number: 'CNIC / passport number', phone: 'phone number', email: 'email address' }[field] || 'identifier'
        const phoneNote = field === 'phone' ? ' Phone numbers can be shared; review matches when you save.' : ' Review matches when you save.'
        setDuplicateWarnings((current) => ({ ...current, [field]: `A client may already use this ${label}.${phoneNote}` }))
      } else {
        setDuplicateWarnings((current) => ({ ...current, [field]: '' }))
      }
    } catch { /* Inline duplicate hints are optional and never block typing. */ }
  }

  const scrollToFirstError = () => {
    const firstInvalid = formRef.current?.querySelector(':invalid')
    firstInvalid?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const requestLeave = (event, target) => {
    event?.preventDefault()
    if (!hasUnsavedChanges) {
      navigate(target)
      return
    }
    setLeaveTarget(target)
    setFlow('leave')
  }

  const requestClientTypeChange = (nextType) => {
    if (nextType === clientType) return
    if (isEdit) {
      setPendingClientType(nextType)
      return
    }
    applyClientType(nextType)
  }

  const applyClientType = (nextType) => {
    setClientType(nextType)
    setFormData((current) => ({
      ...current,
      clientType: nextType,
      client_category: nextType === 'company' ? 'Company' : 'Individual',
      ...(nextType === 'company'
        ? { cnic_number: '', passport_number: '' }
        : { ntn_number: '', registration_number: '', authorized_representative: '' }),
    }))
    setDuplicateWarnings({})
  }

  const confirmClientTypeChange = () => {
    if (!pendingClientType) return
    const nextType = pendingClientType
    applyClientType(nextType)
    setPendingClientType(null)
  }

  // The server refuses a second client with the same CNIC / passport number;
  // other matches (phone, email, NTN) are only warnings. A client that already
  // shares its number can still be edited while the number stays the same.
  const identityChanged = !isEdit || ['cnic_number', 'passport_number'].some(
    (field) => normalizeDuplicateIdentifier(field, formData[field]) !== normalizeDuplicateIdentifier(field, initialValues[field]),
  )
  const hasIdentityMatch = identityChanged && duplicateMatches.some((client) => client.matched_fields?.includes('CNIC / Passport'))

  const checkForDuplicates = async () => {
    if (submitLockRef.current) return false
    submitLockRef.current = true
    setFlow('checking-duplicates')
    setError('')
    try {
      const result = await checkClientDuplicates({
        ...duplicatePayload(),
      })
      const matches = result.matches || []
      setDuplicateMatches(matches)
      if (matches.length) {
        setFlow('duplicate')
        submitLockRef.current = false
        return
      }
      return saveClient({ submissionLocked: true })
    } catch (errorValue) {
      submitLockRef.current = false
      setFlow('idle')
      setCanRetrySave(true)
      setError('Could not save the client. Check your connection and try again.')
    }
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    if (submitLockRef.current) return

    const invalidFields = Object.keys(formatErrors).filter((field) => formatErrors[field])
    if (invalidFields.length) {
      setTouchedFields((current) => ({ ...current, ...Object.fromEntries(invalidFields.map((field) => [field, true])) }))
      setError(`Please fix the highlighted fields: ${invalidFields.map((field) => formatErrors[field]).join(' ')}`)
      window.requestAnimationFrame(() => {
        const target = formRef.current?.querySelector(`[name="${invalidFields[0]}"]`)
        target?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        target?.focus()
      })
      return
    }

    if (!formRef.current?.reportValidity()) {
      scrollToFirstError()
      return
    }

    if (isEdit && !duplicateIdentifiersChanged) {
      saveClient()
      return
    }

    checkForDuplicates()
  }

  const saveClient = async ({ allowDuplicate = false, submissionLocked = false } = {}) => {
    if (submitLockRef.current && !submissionLocked) return false
    submitLockRef.current = true
    setFlow('saving')
    setError('')
    setCanRetrySave(false)
    try {
      // Recheck immediately before an update. This covers every save path
      // (including Save & Leave) and prevents a duplicate CNIC from bypassing
      // the warning after the form confirmation has already been shown.
      if (isEdit && duplicateIdentifiersChanged && !allowDuplicate) {
        const duplicateResult = await checkClientDuplicates({
          ...duplicatePayload(),
        })
        const matches = duplicateResult.matches || []
        if (matches.length) {
          setDuplicateMatches(matches)
          setFlow('duplicate')
          return false
        }
      }
      const payload = normalizePayload(formData, uploadedFiles)
      const savedClient = isEdit && clientId
        ? await updateClient(clientId, payload)
        : await createClient(payload)
      showSuccessToast(`Client ${isEdit ? 'updated' : 'created'} successfully.`)
      if (!isEdit && returnTo && savedClient?.id) {
        const separator = returnTo.includes('?') ? '&' : '?'
        navigate(`${returnTo}${separator}newClientId=${encodeURIComponent(savedClient.id)}`, {
          state: { newClientId: savedClient.id, caseQuickAddDraft: location.state?.caseQuickAddDraft },
        })
      } else {
        navigate('/clients')
      }
      return true
    } catch (errorValue) {
      setFlow('idle')
      // A refusal (400) says what is wrong, and sending the same details again
      // cannot succeed. Anything else is worth a retry.
      const refused = errorValue.status === 400
      setCanRetrySave(!refused)
      setError(refused ? errorValue.message : 'Could not save the client. Check your connection and try again.')
      return false
    } finally {
      submitLockRef.current = false
    }
  }

  const saveAndLeave = async () => {
    const success = await saveClient()
    if (success) {
      navigate(leaveTarget ?? '/clients')
    }
  }

  const openExistingClient = (existingClientId) => {
    const clientCreationDraft = {
      clientType,
      formData,
      uploadedFiles,
      openSection,
    }
    // Keep the unfinished creation form available for both the in-app Back
    // button and the browser Back action after reviewing the matching client.
    clientCreationDraftRef.current = clientCreationDraft
    setDuplicateMatches([])
    setFlow('idle')
    navigate(`/clients/new?clientId=${existingClientId}&readonly=1`, { state: { clientCreationDraft } })
  }

  const returnToClientCreation = () => {
    if (!returnedClientDraft) {
      navigate('/clients')
      return
    }
    clientCreationDraftRef.current = returnedClientDraft
    navigate('/clients/new', { replace: true, state: { clientCreationDraft: returnedClientDraft } })
  }

  const saveDuplicateAnyway = async () => {
    const saved = await saveClient({ allowDuplicate: true })
    if (saved && !returnTo) navigate('/clients')
  }

  const leaveWithoutSaving = () => {
    navigate(leaveTarget ?? '/clients')
  }

  const resetFlow = () => {
    setFormData(initialForm)
    setClientType('individual')
    setUploadedFiles([])
    setInitialUploadedFiles([])
    setOpenSection('')
    setFlow('idle')
  }

  return (
    <section className="add-case-page add-client-page add-case-page--clean add-case-entry-page add-case-reference-page" aria-label="Add client workspace">
      <header className="add-case-header">
        <div>
          {isExistingClientPreview ? (
            <button className="add-case-back local-action-flow" onClick={returnToClientCreation} type="button"><ArrowLeft size={14} />Back to New Client</button>
          ) : (
            <Link className="add-case-back local-action-flow" onClick={(event) => requestLeave(event, '/clients')} to="/clients"><ArrowLeft size={14} />Back to Clients</Link>
          )}
          <h1>{title}</h1>
          <p>{isEdit ? "Update this client's details." : 'Create a client profile and link it with cases, billing, documents, and portal access.'}</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="AddClient" />
        </div>
      </header>

      {/* <nav className="add-case-progress add-client-progress" aria-label="Add client progress">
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
      </nav> */}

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
          <section className="case-card add-case-ref-accordion client-type-card client-details-card" id="client-information">
            <div className="client-type-card-head">
              <div className="case-card-title"><span><UserRound size={18} /></span><div><h2>Client details</h2><p>Register an individual or company/firm as your client.</p></div></div>
              <span className="add-case-section-actions"><small className={sectionStatuses.information === 'Completed' ? 'is-complete' : sectionStatuses.information === 'In progress' ? 'is-active' : ''}>{sectionStatuses.information}</small></span>
            </div>
            <div className="client-type-grid">
              <label>
                <input checked={clientType === 'individual'} disabled={readonly} name="clientType" onChange={() => requestClientTypeChange('individual')} type="radio" />
                <span><UserRound size={22} /><span className="client-type-copy"><strong>Individual</strong><small>A single person as a client</small></span><i aria-hidden="true" /></span>
              </label>
              <label>
                <input checked={clientType === 'company'} disabled={readonly} name="clientType" onChange={() => requestClientTypeChange('company')} type="radio" />
                <span><Building2 size={22} /><span className="client-type-copy"><strong>Company / Firm</strong><small>A business or organization</small></span><i aria-hidden="true" /></span>
              </label>
            </div>
            {clientType === 'individual' ? (
              <div className="client-details-fields">
                <ClientInput label="Full Name" name="name" required value={formData.name}>
                  <input autoComplete="name" disabled={readonly} placeholder="Ahmed Raza" required value={formData.name} onChange={(event) => setField('name', event.target.value)} />
                </ClientInput>
                <ClientInput error={shownError('cnic_number')} label="CNIC / Passport Number" name="cnic_number" required value={formData.cnic_number} warning={duplicateWarnings.cnic_number}>
                  <input aria-invalid={Boolean(shownError('cnic_number'))} autoCapitalize="characters" disabled={readonly} inputMode="text" name="cnic_number" onBlur={() => { markTouched('cnic_number'); checkIdentifierOnBlur('cnic_number') }} placeholder="35202-1234567-1 or AB1234567" required value={formatCnicOrPassport(formData.cnic_number)} onChange={(event) => setField('cnic_number', formatCnicOrPassport(event.target.value))} />
                </ClientInput>
                <PhoneNumberInput disabled={readonly} error={shownError('phone')} label="Mobile Number" name="phone" onBlur={() => { markTouched('phone'); checkIdentifierOnBlur('phone') }} onChange={(value) => setField('phone', value)} required value={formData.phone} warning={duplicateWarnings.phone} />
                <ClientInput error={shownError('email')} label="Email Address" name="email" value={formData.email} warning={duplicateWarnings.email}>
                  <input aria-invalid={Boolean(shownError('email'))} autoComplete="email" name="email" onBlur={() => { markTouched('email'); checkIdentifierOnBlur('email') }} disabled={readonly} placeholder="ahmed.raza@email.com" type="email" value={formData.email} onChange={(event) => setField('email', event.target.value)} />
                </ClientInput>
                <ClientInput label="Residential Address" name="address" value={formData.address}>
                  <textarea disabled={readonly} placeholder="House No. 123, Street 5, Islamabad" value={formData.address} onChange={(event) => setField('address', event.target.value)} />
                </ClientInput>
                <ClientInput label="Client Source" name="source" value={formData.source}>
                  <select disabled={readonly} onChange={(event) => setField('source', event.target.value)} value={formData.source}>
                    <option>Referral</option><option>Walk-in</option><option>Website</option><option>Existing client</option><option>Court reference</option>
                  </select>
                </ClientInput>
              </div>
            ) : (
              <div className="client-details-fields client-company-fields">
                <ClientInput label="Company / Firm Name" name="name" required value={formData.name}>
                  <input autoComplete="organization" disabled={readonly} placeholder="Raza & Co. (Pvt.) Ltd." required value={formData.name} onChange={(event) => setField('name', event.target.value)} />
                </ClientInput>
                <ClientInput label="Authorized Representative" name="authorized_representative" value={formData.authorized_representative}>
                  <input disabled={readonly} maxLength={220} value={formData.authorized_representative} onChange={(event) => setField('authorized_representative', event.target.value)} />
                </ClientInput>
                <ClientInput label="Registration Number" name="registration_number" value={formData.registration_number}>
                  <input disabled={readonly} placeholder="SECP registration no." value={formData.registration_number} onChange={(event) => setField('registration_number', event.target.value)} />
                </ClientInput>
                <ClientInput error={shownError('ntn_number')} label="NTN / Tax ID" name="ntn_number" value={formData.ntn_number}>
                  <input aria-invalid={Boolean(shownError('ntn_number'))} disabled={readonly} inputMode="numeric" maxLength={9} name="ntn_number" onBlur={() => markTouched('ntn_number')} pattern="[0-9]{7}-[0-9]" placeholder="1234567-8" value={formData.ntn_number} onChange={(event) => setField('ntn_number', event.target.value)} />
                </ClientInput>
                <ClientInput error={shownError('email')} label="Official Email" name="email" required value={formData.email} warning={duplicateWarnings.email}>
                  <input aria-invalid={Boolean(shownError('email'))} autoComplete="email" name="email" onBlur={() => { markTouched('email'); checkIdentifierOnBlur('email') }} disabled={readonly} placeholder="info@company.com" required type="email" value={formData.email} onChange={(event) => setField('email', event.target.value)} />
                </ClientInput>
                <PhoneNumberInput disabled={readonly} error={shownError('phone')} label="Office Number" name="phone" onBlur={() => { markTouched('phone'); checkIdentifierOnBlur('phone') }} onChange={(value) => setField('phone', value)} required value={formData.phone} placeholder="51 1234567" warning={duplicateWarnings.phone} />
                <ClientInput label="Business Address" name="address" value={formData.address}>
                  <textarea disabled={readonly} placeholder="Office No. 4, 3rd Floor, Islamabad" value={formData.address} onChange={(event) => setField('address', event.target.value)} />
                </ClientInput>
                <ClientInput label="Client Source" name="source" value={formData.source}>
                  <select disabled={readonly} onChange={(event) => setField('source', event.target.value)} value={formData.source}>
                    <option>Referral</option><option>Walk-in</option><option>Website</option><option>Existing client</option><option>Court reference</option>
                  </select>
                </ClientInput>
              </div>
            )}

            <div className="client-kyc-upload">
              <label className="client-kyc-dropzone">
                <span className="client-kyc-upload-copy"><Files aria-hidden="true" size={26} /><span><strong>Supporting documents</strong><small>{CLIENT_IDENTITY_DOCUMENT_RULE}</small></span></span>
                <span className="client-kyc-add-files"><Upload aria-hidden="true" size={18} />{uploadingKyc ? 'Uploading...' : 'Add Files'}</span>
                <input accept={CLIENT_IDENTITY_DOCUMENT_ACCEPT} aria-label="Add documents" disabled={readonly || uploadingKyc} multiple onChange={handleFiles} type="file" />
              </label>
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

                  
                </>
              )}

              {id === 'contact' && (
                <div className="form-grid case-form-grid">
                  <ClientInput label="Mobile" name="phone" required value={formData.phone}>
                    <input disabled={readonly} placeholder="+92 300 1234567" required value={formData.phone} onChange={(event) => setField('phone', event.target.value)} />
                  </ClientInput>
                  <ClientInput error={shownError('whatsapp')} label="WhatsApp" name="whatsapp" value={formData.whatsapp}>
                    <input aria-invalid={Boolean(shownError('whatsapp'))} disabled={readonly} name="whatsapp" onBlur={() => markTouched('whatsapp')} placeholder="+92 300 1234567" value={formData.whatsapp} onChange={(event) => setField('whatsapp', event.target.value)} />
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

          {/* <section className="case-card add-case-ref-accordion client-documents-card" id="client-documents">
            <div className="client-type-card-head">
              <div className="case-card-title"><span><Files size={18} /></span><div><h2>Documents</h2><p>Upload supporting identity, registration, or other client documents.</p></div></div>
            </div>
            <div className="client-kyc-upload">
              <label className="client-kyc-dropzone">
                <span className="client-kyc-upload-copy"><Files aria-hidden="true" size={26} /><span><strong>Supporting documents</strong><small>PDF, JPG, PNG, or DOCX files</small></span></span>
                <span className="client-kyc-add-files"><Upload aria-hidden="true" size={18} />{uploadingKyc ? 'Uploading...' : 'Add Files'}</span>
                <input accept=".pdf,.jpg,.jpeg,.png,.docx" aria-label="Add documents" disabled={readonly || uploadingKyc} multiple onChange={handleFiles} type="file" />
              </label>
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
          </section> */}
        </form>
      </section>

      <footer className="client-sticky-footer add-case-reference-footer">
        {isExistingClientPreview && <button className="secondary-button local-action-flow" onClick={returnToClientCreation} type="button"><ArrowLeft size={15} />Back to New Client</button>}
        <span>
          {isExistingClientPreview ? (
            <button className="secondary-button local-action-flow" onClick={returnToClientCreation} type="button">Back to New Client</button>
          ) : (
            <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/clients')} to="/clients">Cancel</Link>
          )}
          {!readonly && <button className="primary-button local-action-flow" disabled={flow === 'checking-duplicates' || flow === 'saving'} form="add-client-form" type="submit"><Save size={16} />{isEdit ? 'Update Client' : 'Save Client'} <ArrowRight size={16} /></button>}
        </span>
      </footer>

      {error ? <div className={`action-toast action-toast-error${canRetrySave ? ' action-toast-with-action' : ''}`} role="alert"><AlertTriangle size={16} /><span>{error}</span>{canRetrySave && <button onClick={() => { if (isEdit && !duplicateIdentifiersChanged) saveClient(); else checkForDuplicates() }} type="button">Retry</button>}</div> : null}
      {pendingClientType && <div className="action-modal-backdrop" role="presentation"><section aria-modal="true" className="action-modal" role="dialog"><div className="action-modal-heading"><span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span><div><strong>Change client type?</strong><p>Changing an existing client from {clientType === 'company' ? 'Company / Firm' : 'Individual'} to {pendingClientType === 'company' ? 'Company / Firm' : 'Individual'} clears identity fields that do not apply to the new type. Review and save the client afterwards.</p></div></div><div className="action-modal-actions"><button className="secondary-button" onClick={() => setPendingClientType(null)} type="button">Keep current type</button><button className="primary-button" onClick={confirmClientTypeChange} type="button">Change type and clear fields</button></div></section></div>}
      {flow !== 'idle' && !loading && (
        <div className="action-modal-backdrop" role="presentation">
          <section className="action-modal" aria-label="Client action status" aria-modal="true" role="dialog">
            {flow === 'checking-duplicates' && (
              <div className="action-modal-heading">
                <span className="action-modal-icon is-loading"><Loader2 size={21} /></span>
                <div>
                  <strong>Checking existing clients...</strong>
                  <p>We are comparing the identity details with clients in this workspace.</p>
                </div>
                <div className="action-loading-bar"><span /></div>
              </div>
            )}
            {flow === 'duplicate' && (
              <div className="duplicate-client-modal">
                <div className="duplicate-client-intro">
                  <small>Duplicate client detection</small>
                  <strong>Possible existing client found</strong>
                  <p>{hasIdentityMatch
                    ? 'A client with this CNIC / passport number already exists, so it cannot be saved again. Open the existing profile, or go back and correct the number.'
                    : `Review these matching records before ${isEdit ? 'saving your changes' : 'creating a new client'}. No record has been saved yet.`}</p>
                </div>
                <div className="duplicate-client-results">
                  {duplicateMatches.map((client) => (
                    <article className="duplicate-client-record" key={client.id}>
                      <div>
                        <h3>{client.name}</h3>
                        <p>{client.client_type} · {displayClientNumber(client)} · {client.status}</p>
                        <span>Matched: {client.matched_fields.join(', ')}</span>
                      </div>
                      <button
                        className="secondary-button local-action-flow"
                        onClick={() => openExistingClient(client.id)}
                        type="button"
                      >
                        Open Existing Profile
                      </button>
                    </article>
                  ))}
                </div>
                <div className="action-modal-actions duplicate-client-actions">
                  <button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Back to New Client</button>
                  {!hasIdentityMatch && <button className="primary-button local-action-flow duplicate-save-anyway" onClick={saveDuplicateAnyway} type="button">Save Anyway</button>}
                </div>
              </div>
            )}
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
