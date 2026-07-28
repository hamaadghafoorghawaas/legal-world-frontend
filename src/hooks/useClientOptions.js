import { useEffect, useState } from 'react'
import { fetchClients } from '../services/clientService'

export default function useClientOptions() {
  const [clients, setClients] = useState([])
  const [clientsLoading, setClientsLoading] = useState(true)
  const [clientsError, setClientsError] = useState('')

  useEffect(() => {
    let active = true

    fetchClients({ page_size: 200, status: 'Active' })
      .then((result) => {
        if (active) setClients(result.items)
      })
      .catch((error) => {
        if (active) setClientsError(error.message || 'Unable to load clients.')
      })
      .finally(() => {
        if (active) setClientsLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  return { clients, clientsLoading, clientsError }
}
