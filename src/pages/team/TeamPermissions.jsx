import { AlertTriangle, ArrowLeft, CheckCircle2, ChevronDown, CircleHelp, KeyRound, Loader2, Plus, Save, ShieldCheck } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import WatchGuide from '../../components/WatchGuide'
import { createLawFirmRole, fetchLawFirmPermissions, fetchLawFirmRoles, updateLawFirmRole } from '../../services/lawFirmService'

function buildDraftRole(index = 0) {
  return {
    id: `new-${index}`,
    name: '',
    description: '',
    role_key: 'lawyer',
    role_type: 'Lawyer',
    status: 'Active',
    permissions: [],
    isNew: true,
  }
}

function SectionCard({ role, index, isOpen, onToggle, permissions, selectedPermissionIds, onPermissionToggle, onNameChange }) {
  return (
    <article className={`case-card client-accordion add-case-ref-accordion ${isOpen ? 'is-open' : ''}`} id={`permission-${index}`}>
      <button aria-expanded={isOpen} className="client-accordion-head" onClick={onToggle} type="button">
        <span className="case-card-title"><span><ShieldCheck size={18} /></span><div><h2>{index}. {role.name || 'New Role'}</h2><p>{role.role_type || 'Lawyer'}</p></div></span>
        <span className="add-case-section-actions"><small className={index === 1 ? 'is-active' : ''}>{index === 1 ? 'In progress' : 'Not started'}</small><ChevronDown size={18} /></span>
      </button>
      {isOpen && (
        <div className="client-accordion-body">
          <div className="form-grid case-form-grid">
            <label><span>Role Name *</span><input onChange={(event) => onNameChange(event.target.value)} placeholder="Associate" required value={role.name || ''} /></label>
            <label><span>Role Type</span><input disabled readOnly value="Lawyer" /></label>
          </div>
          <div className="team-role-scope"><KeyRound size={17} /><span>Select the modules this role can access.</span></div>
          <div className="permission-grid team-permission-grid">
            {permissions.map((permission) => (
              <label key={permission.id || permission.name}>
                <input checked={selectedPermissionIds.includes(permission.id)} onChange={() => onPermissionToggle(permission.id)} type="checkbox" />
                {permission.name}
              </label>
            ))}
          </div>
        </div>
      )}
    </article>
  )
}

function TeamPermissions() {
  const formRef = useRef(null)
  const navigate = useNavigate()
  const [openSection, setOpenSection] = useState('')
  const [flow, setFlow] = useState('idle')
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [roles, setRoles] = useState([])
  const [originalRoles, setOriginalRoles] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [availablePermissions, setAvailablePermissions] = useState([])
  const [selectedPermissionsByRole, setSelectedPermissionsByRole] = useState({})
  const [error, setError] = useState('')

  const visibleRoles = useMemo(() => roles, [roles])

  useEffect(() => {
    let mounted = true
    Promise.all([fetchLawFirmRoles(), fetchLawFirmPermissions()])
      .then(([rolesData, permissionsData]) => {
        if (!mounted) return
        const nextRoles = Array.isArray(rolesData) ? rolesData : []
        const nextPermissions = Array.isArray(permissionsData) ? permissionsData : []
        setRoles(nextRoles)
        setOriginalRoles(nextRoles)
        setAvailablePermissions(nextPermissions)
        if (!nextPermissions.length) {
          setError('Unable to load permissions.')
        }
        if (nextRoles.length > 0) {
          setOpenSection(String(nextRoles[0].id))
        }
        setSelectedPermissionsByRole(Object.fromEntries(nextRoles.map((role) => [
          role.id,
          (role.permissions || []).map((permission) => permission.id),
        ])))
      })
      .catch((loadError) => {
        if (mounted) {
          setRoles([])
          setOriginalRoles([])
          setAvailablePermissions([])
          setError(loadError.message || 'Unable to load roles and permissions.')
        }
      })
      .finally(() => {
        if (mounted) {
          setIsLoading(false)
        }
      })
    return () => {
      mounted = false
    }
  }, [])

  const jumpToSection = (roleId, index) => {
    setOpenSection(String(roleId))
    window.requestAnimationFrame(() => document.getElementById(`permission-${index}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  const updateRoleName = (roleId, value) => {
    setRoles((current) => current.map((role) => (String(role.id) === String(roleId) ? { ...role, name: value } : role)))
  }

  const addRoleCard = () => {
    const nextRole = buildDraftRole(roles.length + 1)
    setRoles((current) => [...current, nextRole])
    setSelectedPermissionsByRole((current) => ({ ...current, [nextRole.id]: [] }))
    setOpenSection(String(nextRole.id))
  }

  const hasUnsavedChanges = () => {
    if (roles.length !== originalRoles.length) return true
    return roles.some((role) => {
      const originalRole = originalRoles.find((item) => String(item.id) === String(role.id))
      if (!originalRole) return true
      const originalName = String(originalRole.name || '')
      const currentName = String(role.name || '')
      const originalPermissions = (originalRole.permissions || []).map((permission) => permission.id).sort().join(',')
      const currentPermissions = [...(selectedPermissionsByRole[role.id] || [])].sort().join(',')
      return originalName !== currentName || originalPermissions !== currentPermissions
    })
  }

  const requestLeave = (event, target) => {
    if (!hasUnsavedChanges()) return
    event.preventDefault()
    setLeaveTarget(target)
    setFlow('leave')
  }

  const toggleRolePermission = (roleId, permissionId) => {
    if (!roleId || !permissionId) return
    setSelectedPermissionsByRole((current) => {
      const existing = current[roleId] || []
      return {
        ...current,
        [roleId]: existing.includes(permissionId)
          ? existing.filter((id) => id !== permissionId)
          : [...existing, permissionId],
      }
    })
  }

  const processAction = async () => {
    setFlow('saving')
    setError('')
    try {
      for (const role of roles) {
        if (!String(role.name || '').trim()) {
          throw new Error('Each role must have a name.')
        }
      }

      const savedRoles = []
      for (const role of roles) {
        const payload = {
          name: role.name.trim(),
          description: role.description || '',
          role_key: 'lawyer',
          status: role.status || 'Active',
          permission_ids: selectedPermissionsByRole[role.id] || [],
        }
        const savedRole = role.isNew
          ? await createLawFirmRole(payload)
          : await updateLawFirmRole(role.id, payload)
        savedRoles.push(savedRole)
      }

      setRoles(savedRoles)
      setOriginalRoles(savedRoles)
      setSelectedPermissionsByRole(Object.fromEntries(savedRoles.map((role) => [
        role.id,
        (role.permissions || []).map((permission) => permission.id),
      ])))
      if (savedRoles.length > 0) {
        setOpenSection(String(savedRoles[0].id))
      }
      setFlow('success')
    } catch (saveError) {
      setError(saveError.message || 'Unable to save permissions.')
      setFlow('confirm')
    }
  }

  const saveAndLeave = () => {
    setFlow('saving')
    window.setTimeout(() => navigate(leaveTarget ?? '/team'), 650)
  }

  return (
    <section className="add-case-page add-case-page--clean add-case-entry-page add-case-reference-page team-form-page" aria-label="Team permissions workspace">
      <header className="add-case-header">
        <div>
          <Link className="add-case-back local-action-flow" onClick={(event) => requestLeave(event, '/team')} to="/team"><ArrowLeft size={14} />Back to Team</Link>
          <h1>Permissions</h1>
          <p>Control what each role can view or change.</p>
        </div>
        <div className="add-case-header-actions">
          <WatchGuide moduleKey="TeamPermissions" />
        </div>
      </header>
      <nav className="add-case-progress team-form-progress" aria-label="Permissions progress">
        {visibleRoles.map((role, index) => (
          <button className={openSection === String(role.id) ? 'is-active' : ''} key={role.id} onClick={() => jumpToSection(role.id, index + 1)} type="button">
            <span>{index + 1}</span>
            <strong>{role.name || 'New Role'}</strong>
            <small>{index === 0 ? 'In progress' : 'Not started'}</small>
          </button>
        ))}
      </nav>
      <section className="case-create-shell">
        {error && <div className="form-alert form-alert-error">{error}</div>}
        {isLoading && <div className="form-alert">Loading role permissions...</div>}
        {!isLoading && visibleRoles.length === 0 && !error && <div className="form-alert form-alert-error">No roles available yet. Create one below.</div>}
        <form aria-label="Role permission cards" className="case-create-form client-short-form" id="team-permissions-form" ref={formRef} onSubmit={(event) => { event.preventDefault(); setFlow('confirm') }}>
          {visibleRoles.map((roleRecord, index) => (
            <SectionCard
              index={index + 1}
              isOpen={openSection === String(roleRecord.id)}
              key={roleRecord.id}
              onNameChange={(value) => updateRoleName(roleRecord.id, value)}
              onPermissionToggle={(permissionId) => toggleRolePermission(roleRecord.id, permissionId)}
              onToggle={() => setOpenSection((current) => current === String(roleRecord.id) ? '' : String(roleRecord.id))}
              permissions={availablePermissions}
              role={roleRecord}
              selectedPermissionIds={selectedPermissionsByRole[roleRecord.id] || []}
            />
          ))}
        </form>
      </section>
      <footer className="client-sticky-footer add-case-reference-footer">
        <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/team')} to="/team"><ArrowLeft size={15} />Back</Link>
        <span>
          <button className="secondary-button" onClick={addRoleCard} type="button"><Plus size={16} />Add Role</button>
          <Link className="secondary-button local-action-flow" onClick={(event) => requestLeave(event, '/team')} to="/team">Cancel</Link>
          <button className="primary-button local-action-flow" form="team-permissions-form" type="submit"><Save size={16} />Save Permissions</button>
        </span>
      </footer>
      {flow !== 'idle' && (
        <div className="action-modal-backdrop" role="presentation"><section className="action-modal" aria-label="Permissions action status" aria-modal="true" role="dialog">
          {flow === 'confirm' && <><div className="action-modal-heading"><span className="action-modal-icon"><CircleHelp size={21} /></span><div><strong>Save Permissions?</strong><p>Please confirm the role and permission changes before saving.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="primary-button local-action-flow" onClick={processAction} type="button">Save Permissions</button></div></>}
          {flow === 'saving' && <div className="action-modal-heading"><span className="action-modal-icon is-loading"><Loader2 size={21} /></span><div><strong>Saving Permissions...</strong><p>Please wait while Legal World saves permissions.</p></div><div className="action-loading-bar"><span /></div></div>}
          {flow === 'success' && <><div className="action-modal-heading"><span className="action-modal-icon is-success"><CheckCircle2 size={21} /></span><div><strong>Permissions Saved Successfully</strong><p>The role permissions have been updated.</p></div></div><div className="action-modal-actions"><Link className="primary-button local-action-flow" to="/team">Go to Team</Link></div></>}
          {flow === 'leave' && <><div className="action-modal-heading"><span className="action-modal-icon is-warning"><AlertTriangle size={21} /></span><div><strong>Unsaved Permissions</strong><p>You have unsaved permission changes.</p></div></div><div className="action-modal-actions"><button className="secondary-button local-action-flow" onClick={() => setFlow('idle')} type="button">Continue Editing</button><button className="secondary-button local-action-flow" onClick={() => navigate(leaveTarget ?? '/team')} type="button">Leave Without Saving</button><button className="primary-button local-action-flow" onClick={saveAndLeave} type="button">Save & Leave</button></div></>}
        </section></div>
      )}
    </section>
  )
}

export default TeamPermissions
