import { useEffect, useMemo, useState } from 'react'
import { getCurrentWorkspace, isFirmWorkspace, ROLES } from '../data/workspaceAccess'
import { fetchLawFirmTeamMembers } from '../services/lawFirmService'

export function getTeamMemberLabel(member) {
  if (!member) return ''
  return member.full_name || member.name || member.email || `Member ${member.id}`
}

export function isLawyerTeamMember(member) {
  const roleKey = String(member?.role_key || '').toLowerCase()
  const roleName = String(member?.role_name || '').toLowerCase()
  const designation = String(member?.designation || '').toLowerCase()
  const roleDetails = `${roleKey} ${roleName} ${designation}`
  if (['lawyer', 'admin', 'owner', 'partner'].includes(roleKey)) return true
  return /lawyer|associate|partner|counsel|advocate|attorney|barrister/.test(roleDetails)
}

export function shouldShowLawyerFilter(workspace = getCurrentWorkspace()) {
  if (!isFirmWorkspace(workspace)) return false
  return workspace.roleKey !== ROLES.lawyer
}

export default function useTeamMemberOptions({ lawyersOnly = true } = {}) {
  const [members, setMembers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const showLawyerFilter = shouldShowLawyerFilter()

  useEffect(() => {
    let active = true

    if (!isFirmWorkspace()) {
      setMembers([])
      setLoading(false)
      return undefined
    }

    fetchLawFirmTeamMembers()
      .then((rows) => {
        if (!active) return
        const list = Array.isArray(rows) ? rows.filter((row) => row?.is_active !== false) : []
        setMembers(list)
      })
      .catch((err) => {
        if (!active) return
        setError(err.message || 'Unable to load team members.')
        setMembers([])
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const lawyerMembers = useMemo(
    () => {
      if (!lawyersOnly) return members
      const matchedLawyers = members.filter(isLawyerTeamMember)
      return matchedLawyers.length ? matchedLawyers : members
    },
    [members, lawyersOnly],
  )

  const lawyerNames = useMemo(
    () => lawyerMembers.map(getTeamMemberLabel).filter(Boolean),
    [lawyerMembers],
  )

  return {
    members: lawyerMembers,
    allMembers: members,
    lawyerNames,
    loading,
    error,
    showLawyerFilter,
  }
}
