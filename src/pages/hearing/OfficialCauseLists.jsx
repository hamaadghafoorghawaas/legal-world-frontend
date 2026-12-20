import { ArrowUpRight, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import './officialCauseLists.css'

const courts = [
  { region: 'Federal', category: 'Superior courts', court: 'Supreme Court of Pakistan', description: 'Cause lists, judgments and case information.', url: 'https://www.supremecourt.gov.pk/' },
  { region: 'Federal', category: 'Superior courts', court: 'Federal Shariat Court', description: 'Official court notices, cause lists and judgments.', url: 'https://www.federalshariatcourt.gov.pk/' },
  { region: 'Islamabad Capital Territory', category: 'High courts', court: 'Islamabad High Court', description: 'Regular, supplementary, urgent, weekly and lawyer-wise lists.', url: 'https://mis.ihc.gov.pk/frmCausLst' },
  { region: 'Punjab', category: 'High courts', court: 'Lahore High Court', description: 'Cause lists and the roster of sittings.', url: 'https://lhc.gov.pk/case_management' },
  { region: 'Sindh', category: 'High courts', court: 'Sindh High Court', description: 'Cause lists by court seat and bench.', url: 'https://sindhhighcourt.gov.pk/' },
  { region: 'Khyber Pakhtunkhwa', category: 'High courts', court: 'Peshawar High Court', description: 'Cause lists through the Case Flow Management Information System.', url: 'https://phccfmis.peshawarhighcourt.gov.pk/' },
  { region: 'Balochistan', category: 'High courts', court: 'Balochistan High Court', description: 'Cause lists for the principal seat and circuit benches.', url: 'https://bhc.gov.pk/resources/cause-lists' },
  { region: 'Azad Jammu & Kashmir', category: 'High courts', court: 'AJK High Court', description: 'Court notices, lists and judgments.', url: 'https://ajkhighcourt.gok.pk/' },
  { region: 'Gilgit-Baltistan', category: 'High courts', court: 'Chief Court Gilgit-Baltistan', description: 'Court information and published notices.', url: 'https://gbcc.gov.pk/' },
  { region: 'Punjab', category: 'District judiciary', court: 'Punjab District Judiciary', description: 'District-wise cause lists and case search.', url: 'https://dsj.punjab.gov.pk/' },
  { region: 'Khyber Pakhtunkhwa', category: 'District judiciary', court: 'KP District Judiciary', description: 'District court cause lists through the judicial portal.', url: 'https://cfmisdcportal.peshawarhighcourt.gov.pk/' },
  { region: 'Sindh', category: 'District judiciary', court: 'Sindh District Judiciary', description: 'District court information and judicial services.', url: 'https://sindhhighcourt.gov.pk/' },
  { region: 'Balochistan', category: 'District judiciary', court: 'Balochistan District Judiciary', description: 'District court notices and links through the High Court.', url: 'https://bhc.gov.pk/' },
  { region: 'Islamabad Capital Territory', category: 'District judiciary', court: 'Islamabad District Courts', description: 'District court services and published notices.', url: 'https://districtcourtsislamabad.gov.pk/' },
]

const allCategories = ['All courts', ...new Set(courts.map((court) => court.category))]

// Compare court names loosely so "Supreme Court of Pakistan." and
// "supreme court of pakistan" are the same court.
const courtKey = (name) => String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

function CourtCard({ court, featured = false }) {
  return <article className={featured ? 'is-featured' : undefined}>
    <small>{court.region} · {court.category}</small><h4>{court.court}</h4><p>{court.description}</p>
    {court.isWebSearch
      ? <a aria-label={`Search the web for the ${court.court} cause list (opens in a new tab)`} href={court.url} rel="noopener noreferrer" target="_blank">Search the web <ArrowUpRight aria-hidden="true" size={17} /></a>
      : <a aria-label={`${court.court} official website (opens in a new tab)`} href={court.url} rel="noopener noreferrer" target="_blank">Official cause list <ArrowUpRight aria-hidden="true" size={17} /></a>}
  </article>
}

export default function OfficialCauseLists({ hearingCourts = [] }) {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All courts')
  const lawyerCourts = useMemo(() => [...new Set(hearingCourts.map((court) => String(court || '').trim()).filter(Boolean))], [hearingCourts])
  const featuredCourts = useMemo(() => lawyerCourts.map((name) => courts.find((court) => courtKey(court.court) === courtKey(name)) || { region: 'Your hearing court', category: 'Saved from hearings', court: name, description: 'No official portal is listed for this court yet. Search the web for its cause list.', isWebSearch: true, url: `https://www.google.com/search?q=${encodeURIComponent(`${name} official cause list Pakistan`)}` }), [lawyerCourts])
  const normalizedSearch = search.trim().toLowerCase()
  const matchesFilters = (court) => (category === 'All courts' || court.category === category) && [court.region, court.category, court.court, court.description].join(' ').toLowerCase().includes(normalizedSearch)
  // A court already shown under "Your hearing courts" is not listed again in the directory.
  const featuredKeys = new Set(featuredCourts.map((court) => courtKey(court.court)))
  const visibleFeaturedCourts = featuredCourts.filter(matchesFilters)
  const filteredCourts = courts.filter((court) => !featuredKeys.has(courtKey(court.court)) && matchesFilters(court))
  return (
    <div className="official-cause-lists">
      <div className="official-cause-list-toolbar"><label className="official-cause-list-search"><Search aria-hidden="true" size={17} /><span className="sr-only">Search courts</span><input onChange={(event) => setSearch(event.target.value)} placeholder="Search court, province or judiciary" type="search" value={search} /></label><label><span className="sr-only">Court type</span><select onChange={(event) => setCategory(event.target.value)} value={category}>{allCategories.map((item) => <option key={item}>{item}</option>)}</select></label></div>
      {visibleFeaturedCourts.length > 0 && <section><div className="official-cause-list-section-heading"><div><h3>Your hearing courts</h3><p>Shown first from your saved hearing records.</p></div><span>{visibleFeaturedCourts.length}</span></div><div className="official-cause-list-grid">{visibleFeaturedCourts.map((court) => <CourtCard court={court} featured key={court.court} />)}</div></section>}
      <section><div className="official-cause-list-section-heading"><div><h3>Pakistan court directory</h3><p>Official portals for superior and district judiciary cause lists.</p></div><span>{filteredCourts.length} courts</span></div>{filteredCourts.length ? <div className="official-cause-list-grid">{filteredCourts.map((court) => <CourtCard court={court} key={court.court} />)}</div> : <p className="official-cause-list-empty">{visibleFeaturedCourts.length ? 'No other court matches. Your matching courts are shown above.' : 'No court matches that search. Try a province or court type.'}</p>}</section>
    </div>
  )
}
