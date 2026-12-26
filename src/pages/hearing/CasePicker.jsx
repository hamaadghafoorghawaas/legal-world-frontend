import { useId, useRef, useState } from 'react'
import Sym from '../../components/Sym'
import { caseClient } from '../case-management/caseData'
import { joinDots } from '../clients/clientData'

const nameOf = (item) => item?.name || item?.case_number || ''

/** A search box that lists the open cases; arrow keys and Enter work too. */
function CasePicker({ cases, value, onPick, invalid, disabled }) {
  const id = useId()
  const [text, setText] = useState(null)
  const [at, setAt] = useState(0)
  const root = useRef(null)
  const chosen = cases.find((item) => String(item.id) === String(value))
  const open = text !== null
  const words = (text || '').trim().toLowerCase()
  const found = cases.filter((item) => [item.name, item.case_number, item.case_no, caseClient(item), item.court].join(' ').toLowerCase().includes(words)).slice(0, 50)
  const pick = (item) => { onPick(item); setText(null) }
  const onKey = (event) => {
    if (event.key === 'Escape' && open) { event.stopPropagation(); setText(null) }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) setText('')
      else setAt(Math.max(0, Math.min(found.length - 1, at + (event.key === 'ArrowDown' ? 1 : -1))))
    }
    if (event.key === 'Enter') { event.preventDefault(); if (open && found[at]) pick(found[at]) }
  }
  return (
    <span className="hr-picker" onBlur={(event) => { if (!root.current.contains(event.relatedTarget)) setText(null) }} ref={root}>
      <input aria-activedescendant={open && found[at] ? `${id}-${found[at].id}` : undefined} aria-autocomplete="list" aria-controls={`${id}-list`} aria-expanded={open} aria-invalid={invalid} autoComplete="off" disabled={disabled} name="caseId" onChange={(event) => { setText(event.target.value); setAt(0) }} onClick={() => { if (!open) { setText(''); setAt(0) } }} onKeyDown={onKey} placeholder={chosen ? nameOf(chosen) : 'Search by case, number or client'} role="combobox" value={open ? text : nameOf(chosen)} />
      {open && <ul className="lw-pop" id={`${id}-list`} role="listbox">
        {found.map((item, index) => <li aria-selected={index === at} id={`${id}-${item.id}`} key={item.id} onMouseDown={(event) => { event.preventDefault(); pick(item) }} onMouseEnter={() => setAt(index)} role="option"><b>{nameOf(item) || `Case ${item.id}`}</b><small>{joinDots(item.case_number, caseClient(item), item.court)}</small>{String(item.id) === String(value) && <Sym name="check" size={18} />}</li>)}
        {!found.length && <li className="is-none">{cases.length ? 'No open case matches.' : 'No open cases. Create a case first.'}</li>}
      </ul>}
    </span>
  )
}

export default CasePicker
