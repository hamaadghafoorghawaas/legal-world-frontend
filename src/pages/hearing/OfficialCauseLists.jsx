import { useState } from 'react'
import Sym from '../../components/Sym'
import { hearingCourt, pakistanToday } from '../../utils/pakistanTime'
import { joinDots, plural } from '../clients/clientData'
import { EmptyState, PillSelect } from '../clients/ClientParts'
import { addDays, byTime, dayOf, dayWord, isResolved, shortDate, timeText } from './hearingData'

const LEVELS = ['Apex & federal courts', 'Provincial High Courts', 'AJK & Gilgit-Baltistan', 'District judiciaries']
const [APEX, HIGH, NORTH, DISTRICT] = LEVELS
const COURTS = [
  [APEX, 'Supreme Court of Pakistan', 'Islamabad', 'Federal', 'https://www.supremecourt.gov.pk/'],
  [APEX, 'Federal Shariat Court', 'Islamabad', 'Federal', 'https://www.federalshariatcourt.gov.pk/'],
  [HIGH, 'Islamabad High Court', 'Islamabad', 'Islamabad Capital Territory', 'https://mis.ihc.gov.pk/frmCausLst'],
  [HIGH, 'Lahore High Court', 'Lahore', 'Punjab', 'https://lhc.gov.pk/case_management'],
  [HIGH, 'Sindh High Court', 'Karachi', 'Sindh', 'https://sindhhighcourt.gov.pk/'],
  [HIGH, 'Peshawar High Court', 'Peshawar', 'Khyber Pakhtunkhwa', 'https://phccfmis.peshawarhighcourt.gov.pk/'],
  [HIGH, 'Balochistan High Court', 'Quetta', 'Balochistan', 'https://bhc.gov.pk/resources/cause-lists'],
  [NORTH, 'AJK High Court', 'Muzaffarabad', 'Azad Jammu & Kashmir', 'https://ajkhighcourt.gok.pk/'],
  [NORTH, 'Chief Court Gilgit-Baltistan', 'Gilgit', 'Gilgit-Baltistan', 'https://gbcc.gov.pk/'],
  [DISTRICT, 'Punjab District Judiciary', 'All districts', 'Punjab', 'https://dsj.punjab.gov.pk/'],
  [DISTRICT, 'KP District Judiciary', 'All districts', 'Khyber Pakhtunkhwa', 'https://cfmisdcportal.peshawarhighcourt.gov.pk/'],
  [DISTRICT, 'Sindh District Judiciary', 'All districts', 'Sindh', 'https://sindhhighcourt.gov.pk/'],
  [DISTRICT, 'Balochistan District Judiciary', 'All districts', 'Balochistan', 'https://bhc.gov.pk/'],
  [DISTRICT, 'Islamabad District Courts', 'Islamabad', 'Islamabad Capital Territory', 'https://districtcourtsislamabad.gov.pk/'],
].map(([level, name, city, province, url]) => ({ level, name, city, province, url }))

// "Supreme Court of Pakistan." and "supreme court of pakistan" are the same court.
const keyOf = (name) => String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const officialCourt = (name) => COURTS.find((court) => keyOf(court.name) === keyOf(name))

/** The court's own page, or a web search when we do not know it. */
export function CauseListLink({ court, className = 'is-outline' }) {
  const known = officialCourt(court)
  const label = known ? 'Official cause list' : 'Search the web'
  return <a aria-label={`${label}: ${court} (opens in a new tab)`} className={`lw-btn ${className}`} href={known?.url || `https://www.google.com/search?q=${encodeURIComponent(`${court} official cause list Pakistan`)}`} rel="noopener noreferrer" target="_blank">{label}<Sym name="open_in_new" size={18} /></a>
}

const CourtCard = ({ name, detail }) => <li><span className="lw-file-icon"><Sym name="account_balance" size={20} /></span><span><b>{name}</b><small>{detail}</small></span><CauseListLink court={name} /></li>

function OfficialCauseLists({ hearings }) {
  const [search, setSearch] = useState('')
  const [level, setLevel] = useState('')
  const [province, setProvince] = useState('')
  const words = search.trim().toLowerCase()
  const matches = (court) => (!level || court.level === level) && (!province || court.province === province) && [court.name, court.city, court.province, court.level].join(' ').toLowerCase().includes(words)

  const today = pakistanToday()
  const next = new Map()
  for (const hearing of [...hearings].sort(byTime)) {
    const court = hearingCourt(hearing, '')
    if (court && !next.has(court) && !isResolved(hearing) && dayOf(hearing) >= today && dayOf(hearing) <= addDays(today, 30)) next.set(court, hearing)
  }
  const mine = [...next].filter(([name, hearing]) => matches(officialCourt(name) || { name, city: hearing.city || '', province: '', level: '' }))
  const found = COURTS.filter(matches)
  const provinces = [...new Set(COURTS.map((court) => court.province))]

  return <>
    <section className="lw-card">
      <div className="hr-heading"><h2>Find an official cause list</h2><p>Open the day’s cause list straight from each court’s official website. Legal World links to it and never edits it.</p></div>
      <div className="cl-toolbar hr-flush">
        <label className="cl-search"><Sym name="search" size={20} /><input aria-label="Search courts" onChange={(event) => setSearch(event.target.value)} placeholder="Search court, province or city" type="search" value={search} /></label>
        <PillSelect label="Court type" onChange={setLevel} options={[['', 'All court types'], ...LEVELS.map((name) => [name, name])]} value={level} />
        <PillSelect label="Province" onChange={setProvince} options={[['', 'All provinces'], ...provinces.map((name) => [name, name])]} value={province} />
      </div>
    </section>
    {mine.length > 0 && <section className="lw-card">
      <div className="hr-heading"><h2>Your hearing courts</h2><p>Courts where you have hearings in the next 30 days</p></div>
      <ul className="hr-courts">{mine.map(([name, hearing]) => <CourtCard detail={joinDots(dayWord(dayOf(hearing)) || shortDate(hearing.hearing_datetime), timeText(hearing), hearing.bench)} key={name} name={name} />)}</ul>
    </section>}
    <section className="lw-card">
      <div className="hr-heading"><h2>Pakistan court directory</h2><p>{plural(found.length, 'court')} · grouped by level</p></div>
      {LEVELS.map((name) => ({ name, courts: found.filter((court) => court.level === name) })).filter((group) => group.courts.length).map((group) => (
        <section className="hr-group" key={group.name}><h3>{group.name}</h3><ul className="hr-courts">{group.courts.map((court) => <CourtCard detail={joinDots(court.city, court.province !== court.city && court.province)} key={court.name} name={court.name} />)}</ul></section>
      ))}
      {!found.length && <EmptyState action={<button className="lw-btn is-tonal" onClick={() => { setSearch(''); setLevel(''); setProvince('') }} type="button">Clear filters</button>} icon="search" title="No court matches">Try a province, a city or another court type.</EmptyState>}
    </section>
  </>
}

export default OfficialCauseLists
