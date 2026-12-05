import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, ChevronDown, CircleHelp, Loader2, Save, ShieldCheck, UserPlus } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'
import { showSuccessToast } from '../../utils/appToast'
import { createLawFirmTeamMember, fetchLawFirmRoles, fetchLawFirmTeamMember, fetchLawFirmTeamMembers, updateLawFirmTeamMember } from '../../services/lawFirmService'
import { normalizeRolePermissions } from './teamPermissionOptions'

const sections = [
  ['member-details', 'Member Details', UserPlus],
  ['member-role', 'Role', ShieldCheck],
  ['member-review', 'Review', CheckCircle2],
]

const hasValue = (value) => value !== null && value !== undefined && String(value).trim().length > 0

const initialMemberForm = {
  name: '',
  email: '',
  phone: '',
  password: '',
  cnic: '',
  designation: '',
  status: 'Active',
  role_id: '',
  department: '',
  reporting_manager_id: '',
  office: 'Karachi',
}

function getMemberStatus(member) {
  if (!member) return 'Active'
  if (!member.is_active || member.status === 'Inactive') return 'Inactive'
  if (member.status === 'Review' || member.status === 'Limited' || member.is_approved === false) return 'Limited'
  return 'Active'
}

function SectionCard({ id, index, title, status, icon: Icon, isOpen, onToggle, children }) {
  return (
    <section className={`case-card client-accordion add-case-ref-accordion ${isOpen ? 'is-open' : ''}`} id={id}>
      <button aria-expanded={isOpen} className="client-accordion-head" onClick={onToggle} type="button">
        <span className="case-card-title"><span><Icon size={18} /></span><div><h2>{index}. {title}</h2><p>{status}</p></div></span>
        <span className="add-case-section-actions"><small className={status === 'Completed' ? 'is-complete' : status === 'In progress' ? 'is-active' : ''}>{status}</small><ChevronDown size={18} /></span>
      </button>
      {isOpen && <div className="client-accordion-body">{children}</div>}
    </section>
  )
}

function AddMember() {
  const formRef = useRef(null)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const memberId = searchParams.get('member')
  const [openSection, setOpenSection] = useState('member-details')
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [roles, setRoles] = useState([])
  const [teamMembers, setTeamMembers] = useState([])
  const [editMember, setEditMember] = useState(null)
  const [loadingLookups, setLoadingLookups] = useState(true)
  const [submitError, setSubmitError] = useState('')
  const [memberForm, setMemberForm] = useState(initialMemberForm)
  const isEditMode = Boolean(memberId)
  const selectedRole = roles.find((role) => String(role.id) === String(memberForm.role_id))

  const sectionStatuses = useMemo(() => {
    const detailsStarted = [memberForm.name, memberForm.email, memberForm.phone, memberForm.password].some(hasValue)
    const email = String(memberForm.email || '').trim()
    const detailsValid = hasValue(memberForm.name)
      && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      && hasValue(memberForm.phone)
      && (isEditMode
        ? !hasValue(memberForm.password) || String(memberForm.password).length >= 8
        : String(memberForm.password || '').length >= 8)
    const roleStarted = [memberForm.role_id, memberForm.department, memberForm.reporting_manager_id].some(hasValue)

    const statuses = {
      'member-details': detailsValid
        ? 'Completed'
        : detailsStarted
          ? 'In progress'
          : 'Not started',
      'member-role': hasValue(memberForm.role_id)
        ? 'Completed'
        : roleStarted
          ? 'In progress'
          : 'Not started',
    }
    const reviewStatuses = Object.values(statuses)
    statuses['member-review'] = reviewStatuses.every((status) => status === 'Completed')
      ? 'Completed'
      : reviewStatuses.some((status) => status !== 'Not started')
        ? 'In progress'
        : 'Not started'
    return statuses
  }, [isEditMode, memberForm])

  const getMemberFormFromRecord = (member) => ({
    ...initialMemberForm,
    name: member?.name || member?.full_name || '',
    email: member?.email || '',
    phone: member?.phone == null ? '' : String(member.phone),
    cnic: member?.cnic || '',
    designation: member?.designation || '',
    status: getMemberStatus(member),
    role_id: member?.role_id ?? member?.role?.id ?? member?.role ?? '',
    department: member?.department || '',
    reporting_manager_id: member?.reporting_manager_id ?? member?.reporting_manager?.id ?? '',
  })

  const updateMemberInput = (event) => {
    const { name, value } = event.target
    setMemberForm((current) => ({ ...current, [name]: value }))
  }

  const toggleSection = (section) => setOpenSection((current) => (current === section ? '' : section))

  const jumpToSection = (section) => {
    setOpenSection(section)
    window.requestAnimationFrame(() => document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  const getMissingRequiredSection = () => {
    if (!memberForm.name || !memberForm.email || !memberForm.phone || (!isEditMode && !memberForm.password)) return 'member-details'
    if (!memberForm.role_id) return 'member-role'
    return ''
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    const missingSection = getMissingRequiredSection()
    if (missingSection) {
      jumpToSection(missingSection)
      window.requestAnimationFrame(() => formRef.current?.reportValidity())
      return
    }
    if (!formRef.current?.reportValidity()) {
      formRef.current?.querySelector(':invalid')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    processAction()
  }

  const hasUnsavedChanges = () => {
    const initialForm = isEditMode ? getMemberFormFromRecord(editMember) : initialMemberForm
    return Object.entries(initialForm).some(([key, value]) => String(memberForm[key] || '') !== String(value || ''))
  }

  const requestLeave = () => {}

  useEffect(() => {
    let mounted = true
    Promise.all([
      fetchLawFirmRoles(),
      fetchLawFirmTeamMembers(),
      memberId ? fetchLawFirmTeamMember(memberId) : Promise.resolve(null),
    ])
      .then(([rolesData, teamData, memberData]) => {
        if (!mounted) return
        setRoles(Array.isArray(rolesData) ? rolesData : [])
        setTeamMembers(Array.isArray(teamData) ? teamData : [])
        setEditMember(memberData)
        setMemberForm(getMemberFormFromRecord(memberData))
      })
      .catch((error) => {
        if (mounted) {
          setRoles([])
          setTeamMembers([])
          setSubmitError(error.message || 'Unable to load member details.')
        }
      })
      .finally(() => {
        if (mounted) setLoadingLookups(false)
      })
    return () => {
      mounted = false
    }
  }, [memberId])

  const processAction = async () => {
    if (!formRef.current) return
    setSubmitError('')
    setFlow('saving')
    try {
      const payload = {
        email: memberForm.email,
        name: memberForm.name,
        phone: memberForm.phone,
        cnic: memberForm.cnic,
        designation: memberForm.designation,
        department: memberForm.department,
        status: memberForm.status,
        role_id: memberForm.role_id,
      }
      if (memberForm.password) {
        payload.password = memberForm.password
      }
      if (memberForm.reporting_manager_id) {
        payload.reporting_manager_id = memberForm.reporting_manager_id
      }
      if (isEditMode) {
        await updateLawFirmTeamMember(memberId, payload)
      } else {
        await createLawFirmTeamMember(payload)
      }
      showSuccessToast(`Team member ${isEditMode ? 'updated' : 'created'} successfully.`)
      navigate('/team')
    } catch (error) {
      setSubmitError(error.message || 'Unable to add team member. Please try again.')
      setFlow('idle')
    }
  }

  const saveAndLeave = () => {
    setFlow('saving')
    window.setTimeout(() => navigate(leaveTarget ?? '/team'), 650)
  }

  return (
    <section className="add-case-page add-case-page--clean add-case-entry-page add-case-reference-page team-form-page" aria-label="Add member workspace">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back local-action-flow" onClick={(event) => requestLeave(event, '/team')} to="/team"><ArrowLeft size={14} />Back to Team</Link>
          <h1>{isEditMode ? 'Edit Member' : 'Add Member'}</h1>
          <p>{isEditMode ? 'Update member details and assigned role.' : 'Create a lawyer account and assign a role from Permissions.'}</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="AddMember" />
        </div>
      </header>

      <nav className="add-case-progress team-form-progress" aria-label="Add member progress">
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
        {loadingLookups && <div className="form-alert">Loading member details...</div>}
        <form aria-label="Add member form" className="case-create-form client-short-form" id="add-member-form" key={editMember?.id || 'new-member'} ref={formRef} onSubmit={handleSubmit}>
          {sections.map(([id, title, Icon], index) => (
            <SectionCard icon={Icon} id={id} index={index + 1} isOpen={openSection === id} key={id} onToggle={() => toggleSection(id)} status={sectionStatuses[id]} title={title}>
              {id === 'member-details' && (
                <div className="form-grid case-form-grid">
                  <label><span>Full Name *</span><input name="name" onChange={updateMemberInput} placeholder="Adv. Ahmad Khan" required value={memberForm.name} /></label>
                  <label><span>Email *</span><input name="email" onChange={updateMemberInput} placeholder="name@firm.com" required type="email" value={memberForm.email} /></label>
                  <label><span>Mobile *</span><input name="phone" onChange={updateMemberInput} placeholder="+92 300 1234567" required value={memberForm.phone} /></label>
                  <label><span>{isEditMode ? 'New Password' : 'Temporary Password *'}</span><input autoComplete="new-password" minLength={8} name="password" onChange={updateMemberInput} placeholder="Minimum 8 characters" required={!isEditMode} type="password" value={memberForm.password} /></label>
                  <label><span>CNIC</span><input name="cnic" onChange={updateMemberInput} placeholder="42101-1234567-1" value={memberForm.cnic} /></label>
                  <label><span>Bar Council No.</span><input name="designation" onChange={updateMemberInput} placeholder="For lawyers only" value={memberForm.designation} /></label>
                  <label><span>Status</span><select name="status" onChange={updateMemberInput} value={memberForm.status}><option>Active</option><option>Limited</option><option>Inactive</option></select></label>
                </div>
              )}
              {id === 'member-role' && (
                <div className="form-grid case-form-grid">
                  <label><span>Role *</span><select name="role_id" onChange={updateMemberInput} required value={memberForm.role_id}><option value="" disabled>{roles.length ? 'Select role' : 'No roles available'}</option>{roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select></label>
                  <label><span>Role Type</span><input disabled readOnly value="Lawyer" /></label>
                  <label><span>Department</span><select name="department" onChange={updateMemberInput} value={memberForm.department}><option value="" disabled>Select department</option><option>Litigation</option><option>Corporate</option><option>Family</option><option>Criminal</option><option>Labor</option><option>Finance</option></select></label>
                  <label><span>Reporting Partner</span><select name="reporting_manager_id" onChange={updateMemberInput} value={memberForm.reporting_manager_id}><option value="" disabled>Select partner</option><option value="">None</option>{teamMembers.filter((member) => String(member.id) !== String(memberId)).map((member) => (
                    <option key={member.id} value={member.id}>{member.name || member.email}</option>
                  ))}</select></label>
                  <label><span>Office</span><select name="office" onChange={updateMemberInput} value={memberForm.office}><option>Karachi</option><option>Lahore</option><option>Islamabad</option><option>Remote</option></select></label>
                </div>
              )}
              {id === 'member-review' && (
                <div className="briefcase-simple-review">
                  <div><strong>Member</strong><span>{memberForm.name || (isEditMode ? 'Loading' : 'Not added')}</span></div>
                  <div><strong>Role</strong><span>{selectedRole?.name || 'Not selected'}</span></div>
                  <div><strong>Access</strong><span>{normalizeRolePermissions(selectedRole).length} modules</span></div>
                  <div><strong>Invite</strong><span>Email ready</span></div>
                </div>
              )}
            </SectionCard>
          ))}
        </form>
      </section>
      {submitError && <div className="form-alert form-alert-error">{submitError}</div>}

      <footer className="client-sticky-footer add-case-reference-footer">
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/team')} to="/team"><ArrowLeft size={15} />Back</Link>
        <span>
          <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/team')} to="/team">Cancel</Link>
          <button className="secondary-button" type="button"><Save size={16} />Save Draft</button>
          <button className="primary-button local-action-flow" form="add-member-form" type="submit">{isEditMode ? 'Update Member' : 'Add Member'} <ArrowRight size={16} /></button>
        </span>
      </footer>

      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation"><section className="action-modal" aria-label="Add member action status" aria-modal="true" role="dialog">
          {flow === 'confirm' && <><div className="action-modal-heading"><span className="action-modal-icon"><CircleHelp size={21} /></span><div><strong>{isEditMode ? 'Update Member?' : 'Add Member?'}</strong><p>Please confirm the member information before saving.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="primary-button local-action-flow" onClick={processAction} type="button">{isEditMode ? 'Update Member' : 'Add Member'}</button></div></>}
          {flow === 'saving' && <div className="action-modal-heading"><span className="action-modal-icon is-loading"><Loader2 size={21} /></span><div><strong>{isEditMode ? 'Updating Member...' : 'Adding Member...'}</strong><p>Please wait while Legal World saves the member.</p></div><div className="action-loading-bar"><span /></div></div>}
          {flow === 'success' && <><div className="action-modal-heading"><span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span><div><strong>{isEditMode ? 'Member Updated Successfully' : 'Member Added Successfully'}</strong><p>The member details have been saved.</p></div></div><div className="action-modal-actions"><Link className="secondary-button local-action-flow" to="/team">Open Member</Link>{!isEditMode && <button className="secondary-button local-action-flow" onClick={() => { formRef.current?.reset(); setMemberForm(initialMemberForm); setOpenSection('member-details'); setFlow('idle') }} type="button">Add Another Member</button>}<Link className="primary-button local-action-flow" to="/team">Go to Team</Link></div></>}
          {flow === 'leave' && <><div className="action-modal-heading"><span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span><div><strong>Unsaved Member Information</strong><p>You have unsaved member details.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="secondary-button local-action-flow" onClick={() => navigate(leaveTarget ?? '/team')} type="button">Leave Without Saving</button><button className="primary-button local-action-flow" onClick={saveAndLeave} type="button">Save & Leave</button></div></>}
        </section></div>
      )}
    </section>
  )
}

export default AddMember
