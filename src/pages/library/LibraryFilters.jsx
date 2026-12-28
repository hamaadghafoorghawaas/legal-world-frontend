import Sym from '../../components/Sym'
import { PillSelect } from '../clients/ClientParts'
import { FILTERS } from './libraryData'

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')

/** The drop-downs and the A–Z strip of one tab. "values" holds what the URL says. */
export default function LibraryFilters({ tab, values, letter, facets, searching, onChange }) {
  const filters = FILTERS[tab]
  if (!filters.length) return null
  const chosen = filters.some(({ key }) => values[key]) || letter
  const reset = () => onChange({ ...Object.fromEntries(filters.map(({ key }) => [key, ''])), letter: '' })
  const optionsFor = ({ key, facet, all }) => {
    const list = facets?.[facet] || []
    const options = list.map((item) => [item.value, searching ? item.label : `${item.label} (${item.count})`])
    // A choice the other filters have emptied must still be shown as chosen.
    if (values[key] && facets && !list.some((item) => item.value === values[key])) options.push([values[key], 'No longer listed (0)'])
    return [['', all], ...options]
  }
  return (
    <>
      <div className="cl-toolbar lib-filterbar">
        <span className="lib-filter-by"><Sym name="tune" size={18} />Filter by</span>
        {filters.map((filter) => <PillSelect key={filter.key} label={filter.label} onChange={(value) => onChange({ [filter.key]: value })} options={optionsFor(filter)} value={values[filter.key]} />)}
        {chosen && <button className="lw-link" onClick={reset} type="button">Reset</button>}
      </div>
      {/* With a search the order is by match, and a first letter says nothing. */}
      {!searching && <div aria-label="First letter of the title" className="lib-letters" role="group">
        <button aria-pressed={!letter} onClick={() => onChange({ letter: '' })} type="button">All</button>
        {LETTERS.map((value) => <button aria-pressed={letter === value} disabled={letter !== value && !facets?.letters?.includes(value)} key={value} onClick={() => onChange({ letter: value })} type="button">{value}</button>)}
      </div>}
    </>
  )
}
