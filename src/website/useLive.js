import { useEffect, useState } from 'react'
import { baseUrl } from '../@utils/constants'
import { faqs, plans } from './content'

function useList(url) {
  const [rows, setRows] = useState([])
  useEffect(() => {
    let active = true
    fetch(`${baseUrl}${url}`)
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(response.statusText))))
      .then((data) => active && setRows(Array.isArray(data) ? data : data?.results || []))
      .catch(() => {})
    return () => { active = false }
  }, [url])
  return rows
}

// Prices set by the super admin override the written ones.
export function usePlans() {
  const rows = useList('/account/subscription-plans/')
  return plans.map((plan) => {
    const live = rows.find((row) => (row.name || row.plan) === plan.name && (!row.audience || row.audience === plan.audience))
    if (!live || !plan.monthly) return plan
    return { ...plan, monthly: live.monthly || plan.monthly, yearly: live.yearly || plan.yearly, popular: Boolean(live.popular) }
  })
}

export function useFaqs(limit) {
  const rows = useList('/faq/public/')
  const list = rows.length ? rows.map((row) => [row.question, row.answer]) : faqs
  return limit ? list.slice(0, limit) : list
}
