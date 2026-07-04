import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, ChevronDown, CircleHelp, KeyRound, Loader2, Save, ShieldCheck, UserPlus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'
import { createLawFirmTeamMember, fetchLawFirmRoles, fetchLawFirmTeamMember, fetchLawFirmTeamMembers, updateLawFirmTeamMember } from '../../services/lawFirmService'

const permissions = ['Cases', 'Clients', 'Documents', 'Billing', 'Hearings', 'Tasks', 'Ask Lex AI', 'Firm Reports']

const sections = [
  ['member-details', 'Member Details', UserPlus, 'In progress'],
  ['member-role', 'Role', ShieldCheck, 'Not started'],
  ['member-permissions', 'Permissions', KeyRound, 'Not started'],
  ['member-review', 'Review', CheckCircle2, 'Not started'],
]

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
        <span className="add-case-section-actions"><small className={status === 'In progress' ? 'is-active' : ''}>{status}</small><ChevronDown size={18} /></span>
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
  const [loadingLookups, setLoadingLookups] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const isEditMode = Boolean(memberId)

  const toggleSection = (section) => setOpenSection((current) => (current === section ? '' : section))
  const jumpToSection = (section) => {
    setOpenSection(section)
    window.requestAnimationFrame(() => document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }
  const handleSubmit = (event) => {
    event.preventDefault()
    if (!formRef.current?.reportValidity()) {
      formRef.current?.querySelector(':invalid')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    setFlow('confirm')
  }
  const hasUnsavedChanges = () => {
    const form = formRef.current
    if (!form) return false
    return Array.from(form.elements).some((field) => {
      if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)) return false
      if (field.type === 'checkbox' || field.type === 'radio') return field.checked !== field.defaultChecked
      return field.value !== field.defaultValue
    })
  }
  const requestLeave = (event, target) => {
    if (!hasUnsavedChanges()) return
    event.preventDefault()
    setLeaveTarget(target)
    setFlow('leave')
  }

  useEffect(() => {
    let mounted = true
    setLoadingLookups(true)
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
      const formData = new FormData(formRef.current)
      const payload = {
        email: formData.get('email'),
        name: formData.get('name'),
        phone: formData.get('phone'),
        cnic: formData.get('cnic'),
        designation: formData.get('designation'),
        department: formData.get('department'),
        status: formData.get('status'),
      }
      const password = formData.get('password')
      if (password) {
        payload.password = password
      }
      const roleName = formData.get('role')
      const role = roles.find((item) => item.name === roleName)
      if (role) {
        payload.role_id = role.id
      }
      const reportingManagerId = formData.get('reporting_manager_id')
      if (reportingManagerId) {
        payload.reporting_manager_id = reportingManagerId
      }
      if (isEditMode) {
        await updateLawFirmTeamMember(memberId, payload)
      } else {
        await createLawFirmTeamMember(payload)
      }
      setFlow('success')
    } catch (error) {
      setSubmitError(error.message || 'Unable to add team member. Please try again.')
      setFlow('confirm')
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
          <p>{isEditMode ? 'Update member details, role, and access.' : 'Create a lawyer or staff account with role, access, and first assignments.'}</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="AddMember" />
        </div>
      </header>

      <nav className="add-case-progress team-form-progress" aria-label="Add member progress">
        {sections.map(([id, title, , status], index) => (
          <button className={openSection === id ? 'is-active' : ''} key={id} onClick={() => jumpToSection(id)} type="button">
            <span>{status === 'Completed' ? <CheckCircle2 size={14} /> : index + 1}</span>
            <strong>{title}</strong>
            <small>{status}</small>
          </button>
        ))}
      </nav>

      <section className="case-create-shell">
        {loadingLookups && <div className="form-alert">Loading member details...</div>}
        <form aria-label="Add member form" className="case-create-form client-short-form" id="add-member-form" key={editMember?.id || 'new-member'} ref={formRef} onSubmit={handleSubmit}>
          {sections.map(([id, title, Icon, status], index) => (
            <SectionCard icon={Icon} id={id} index={index + 1} isOpen={openSection === id} key={id} onToggle={() => toggleSection(id)} status={status} title={title}>
              {id === 'member-details' && (
                <div className="form-grid case-form-grid">
                  <label><span>Full Name *</span><input defaultValue={editMember?.name || ''} name="name" placeholder="Adv. Ahmad Khan" required /></label>
                  <label><span>Email *</span><input defaultValue={editMember?.email || ''} name="email" placeholder="name@firm.com" required type="email" /></label>
                  <label><span>Mobile *</span><input defaultValue={editMember?.phone || ''} name="phone" placeholder="+92 300 1234567" required /></label>
                  <label><span>{isEditMode ? 'New Password' : 'Temporary Password *'}</span><input autoComplete="new-password" minLength={8} name="password" placeholder="Minimum 8 characters" required={!isEditMode} type="password" /></label>
                  <label><span>CNIC</span><input defaultValue={editMember?.cnic || ''} name="cnic" placeholder="42101-1234567-1" /></label>
                  <label><span>Bar Council No.</span><input defaultValue={editMember?.designation || ''} name="designation" placeholder="For lawyers only" /></label>
                  <label><span>Status</span><select name="status" defaultValue={getMemberStatus(editMember)}><option>Active</option><option>Limited</option><option>Inactive</option></select></label>
                </div>
              )}
              {id === 'member-role' && (
                <div className="form-grid case-form-grid">
                  <label><span>Role</span><select required name="role" defaultValue={editMember?.role_name || ''}><option value="" disabled>{roles.length ? 'Select role' : 'No roles available'}</option>{roles.map((role) => <option key={role.id} value={role.name}>{role.name}</option>)}</select></label>
                  <label><span>Department</span><select name="department" defaultValue={editMember?.department || ''}><option value="" disabled>Select department</option><option>Litigation</option><option>Corporate</option><option>Family</option><option>Criminal</option><option>Labor</option><option>Finance</option></select></label>
                  <label><span>Reporting Partner</span><select name="reporting_manager_id" defaultValue={editMember?.reporting_manager_id || ''}><option value="" disabled>Select partner</option><option value="">None</option>{teamMembers.filter((member) => String(member.id) !== String(memberId)).map((member) => (
                    <option key={member.id} value={member.id}>{member.name || member.email}</option>
                  ))}</select></label>
                  <label><span>Office</span><select name="office" defaultValue="Karachi"><option>Karachi</option><option>Lahore</option><option>Islamabad</option><option>Remote</option></select></label>
                </div>
              )}
              {id === 'member-permissions' && (
                <div className="permission-grid team-permission-grid">
                  {permissions.map((permission, index) => (
                    <label key={permission}><input defaultChecked={index < 5} type="checkbox" />{permission}</label>
                  ))}
                </div>
              )}
              {id === 'member-review' && (
                <div className="briefcase-simple-review">
                  <div><strong>Member</strong><span>{editMember?.name || (isEditMode ? 'Loading' : 'Not added')}</span></div>
                  <div><strong>Role</strong><span>{editMember?.role_name || 'Not selected'}</span></div>
                  <div><strong>Access</strong><span>5 modules</span></div>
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
          {flow === 'success' && <><div className="action-modal-heading"><span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span><div><strong>{isEditMode ? 'Member Updated Successfully' : 'Member Added Successfully'}</strong><p>The member details have been saved.</p></div></div><div className="action-modal-actions"><Link className="secondary-button local-action-flow" to="/team">Open Member</Link>{!isEditMode && <button className="secondary-button local-action-flow" onClick={() => { formRef.current?.reset(); setOpenSection('member-details'); setFlow('idle') }} type="button">Add Another Member</button>}<Link className="primary-button local-action-flow" to="/team">Go to Team</Link></div></>}
          {flow === 'leave' && <><div className="action-modal-heading"><span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span><div><strong>Unsaved Member Information</strong><p>You have unsaved member details.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="secondary-button local-action-flow" onClick={() => navigate(leaveTarget ?? '/team')} type="button">Leave Without Saving</button><button className="primary-button local-action-flow" onClick={saveAndLeave} type="button">Save & Leave</button></div></>}
        </section></div>
      )}
    </section>
  )
}

export default AddMember
