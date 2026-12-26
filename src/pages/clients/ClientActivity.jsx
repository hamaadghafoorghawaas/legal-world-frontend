import { useState } from 'react'
import { fetchClientActivity } from '../../services/clientService'
import { formatDateTime } from '../../utils/datePreferences'
import { joinDots, useLoad } from './clientData'
import { EmptyState, Panel, Timeline } from './ClientParts'

function ActivityPage({ clientId, page, setPage }) {
  const load = useLoad(() => fetchClientActivity(clientId, page))
  const { results = [], previous, next } = load.data || {}
  return (
    <Panel detail="Changes to this client’s profile, identity check, contacts and documents" empty={!results.length && <EmptyState icon="history" title="No activity yet" />} load={load} title="Activity">
      <Timeline items={results.map((event) => ({ key: event.id, icon: 'history', title: event.title, meta: joinDots(formatDateTime(event.created_at), event.actor_name) }))} />
      {(previous || next) && <footer className="cl-pager"><button className="lw-btn is-tonal" disabled={!previous} onClick={() => setPage(page - 1)} type="button">Newer</button><button className="lw-btn is-tonal" disabled={!next} onClick={() => setPage(page + 1)} type="button">Older</button></footer>}
    </Panel>
  )
}

function ClientActivity({ clientId }) {
  const [page, setPage] = useState(1)
  return <ActivityPage clientId={clientId} key={page} page={page} setPage={setPage} />
}

export default ClientActivity
