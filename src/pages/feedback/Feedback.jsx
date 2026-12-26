import { useLocation, useSearchParams } from 'react-router-dom'
import NewFeedback from './NewFeedback'
import TicketDetails from './TicketDetails'
import TicketList from './TicketList'

/** /feedback is the list, ?new=1 the form and ?ticket=<id> one ticket. */
function Feedback() {
  const [params] = useSearchParams()
  const { key } = useLocation()
  const ticket = params.get('ticket')
  if (ticket) return <TicketDetails id={ticket} key={ticket} />
  return params.get('new') ? <NewFeedback key={key} /> : <TicketList />
}

export default Feedback
