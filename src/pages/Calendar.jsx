import ContentCard from '../components/ContentCard'
import PageHeader from '../components/PageHeader'

const events = [
  ['Mon', '10:00', 'Sindh High Court hearing'],
  ['Tue', '14:30', 'Client strategy call'],
  ['Wed', '11:00', 'Contract redline deadline'],
  ['Fri', '09:30', 'Filing reminder'],
]

function Calendar() {
  return (
    <>
      <PageHeader
        backLabel="Back to Dashboard"
        backTo="/dashboard"
        eyebrow="Deadlines"
        title="Calendar"
        description="A legal calendar for hearings, filing dates, client meetings, and internal review cycles."
        action={<button className="primary-button" type="button">Add event</button>}
      />
      <ContentCard title="This week" description="Static upcoming events.">
        <div className="calendar-list">
          {events.map(([day, time, title]) => (
            <div className="calendar-row" key={title}>
              <div><strong>{day}</strong><span>{time}</span></div>
              <p>{title}</p>
            </div>
          ))}
        </div>
      </ContentCard>
    </>
  )
}

export default Calendar
