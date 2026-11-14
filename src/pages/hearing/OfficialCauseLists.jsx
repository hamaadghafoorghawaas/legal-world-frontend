import { ArrowUpRight } from 'lucide-react'
import './officialCauseLists.css'

const courtGroups = [
  ['Supreme Court', [
    ['Pakistan', 'Supreme Court of Pakistan', 'Find the current cause lists through the court’s website.', 'https://www.supremecourt.gov.pk/'],
  ]],
  ['High Courts', [
    ['Islamabad', 'Islamabad High Court', 'Regular, supplementary, urgent, weekly and lawyer-wise lists.', 'https://mis.ihc.gov.pk/frmCausLst'],
    ['Punjab', 'Lahore High Court', 'Cause lists and the roster of sittings.', 'https://lhc.gov.pk/case_management'],
    ['Sindh', 'Sindh High Court', 'Cause lists by court seat.', 'https://sindhhighcourt.gov.pk/'],
    ['Khyber Pakhtunkhwa', 'Peshawar High Court', 'Cause lists through the Case Flow Management Information System.', 'https://phccfmis.peshawarhighcourt.gov.pk/'],
    ['Balochistan', 'Balochistan High Court', 'Cause lists for the principal seat and benches.', 'https://bhc.gov.pk/resources/cause-lists'],
  ]],
  ['District Judiciary', [
    ['Punjab', 'Punjab District Judiciary', 'District-wise cause lists and case search.', 'https://dsj.punjab.gov.pk/'],
    ['Khyber Pakhtunkhwa', 'KP District Judiciary', 'Cause lists for district courts through the judicial portal.', 'https://cfmisdcportal.peshawarhighcourt.gov.pk/'],
  ]],
]

export default function OfficialCauseLists() {
  return (
    <div className="official-cause-lists">
      {courtGroups.map(([group, courts]) => (
        <section key={group}>
          <h3>{group}</h3>
          <div className="official-cause-list-grid" style={{ '--court-columns': courts.length }}>
            {courts.map(([region, court, description, url]) => (
              <article key={court}>
                <small>{region}</small>
                <h4>{court}</h4>
                <p>{description}</p>
                <a aria-label={`${court} official website (opens in a new tab)`} href={url} rel="noopener noreferrer" target="_blank">
                  Official website <ArrowUpRight aria-hidden="true" size={17} />
                </a>
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
