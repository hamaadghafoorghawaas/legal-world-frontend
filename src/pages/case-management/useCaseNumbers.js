import { useMemo } from 'react'
import { canAccessRoute } from '../../data/workspaceAccess'
import { displayCaseNumber } from '../../utils/caseNumber'
import { useLoad } from '../clients/clientData'
import { fetchCases } from './caseData'

/** Finds the court number of a case from its id or its name. Falls back to the name while loading, or when it has no number. */
export default function useCaseNumbers() {
  const { data } = useLoad(() => Promise.all([fetchCases(false), fetchCases(true).catch(() => [])]).then((lists) => lists.flat()), canAccessRoute('cases'))
  const numbers = useMemo(() => {
    const found = new Map()
    const twice = new Set()
    ;(data || []).forEach((item) => {
      const number = displayCaseNumber(item, '')
      if (!number) return
      found.set(`#${item.id}`, number)
      if (found.has(item.name)) twice.add(item.name)
      else found.set(item.name, number)
    })
    // Two cases with one name: the name says more than a wrong number.
    twice.forEach((name) => found.delete(name))
    return found
  }, [data])
  return (name, id) => numbers.get(`#${id}`) || numbers.get(name) || name || ''
}
