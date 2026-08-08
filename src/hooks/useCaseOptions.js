import { useEffect, useState } from 'react'
import { fetchTaskCases } from '../services/taskReminderService'

export default function useCaseOptions() {
  const [cases, setCases] = useState([])
  const [casesLoading, setCasesLoading] = useState(true)
  const [casesError, setCasesError] = useState('')

  useEffect(() => {
    let active = true

    fetchTaskCases({ page_size: 200 })
      .then((rows) => {
        if (active) setCases(rows)
      })
      .catch((error) => {
        if (active) setCasesError(error.message || 'Unable to load cases.')
      })
      .finally(() => {
        if (active) setCasesLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  return { cases, casesLoading, casesError }
}
