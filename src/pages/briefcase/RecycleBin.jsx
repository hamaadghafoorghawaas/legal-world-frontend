import { useState } from 'react'
import { Link } from 'react-router-dom'
import Sym from '../../components/Sym'
import { fetchBriefcaseRecycleBin, restoreBriefcaseRecycleItem } from '../../services/briefcaseService'
import { Snack } from '../case-management/CaseParts'
import { plural, shortDate, useLoad } from '../clients/clientData'
import { Breadcrumb, EmptyState, PillSelect } from '../clients/ClientParts'
import { FileIcon, FolderIcon, Pager } from './BriefcaseParts'

const daysLeft = (value) => Math.max(0, Math.ceil((new Date(value) - Date.now()) / 86400000))

function RecycleBin() {
  const [text, setText] = useState('')
  const [kind, setKind] = useState('')
  const [page, setPage] = useState(1)
  const [size, setSize] = useState(25)
  const [chosen, setChosen] = useState([])
  const [busy, setBusy] = useState(false)
  const [snack, setSnack] = useState(null)
  const bin = useLoad(fetchBriefcaseRecycleBin)

  const all = bin.data ? [
    ...(bin.data.folders || []).map((item) => ({ ...item, kind: 'folder', key: `folder-${item.id}`, detail: `Folder · ${plural(item.file_count || 0, 'file')}`, from: 'My Briefcase' })),
    ...(bin.data.files || []).map((item) => ({ ...item, kind: 'file', key: `file-${item.id}`, detail: 'File', from: item.folder_name || 'My Briefcase' })),
  ].sort((a, b) => new Date(b.deleted_at) - new Date(a.deleted_at)) : []
  const words = text.trim().toLowerCase()
  const rows = all.filter((item) => (!kind || item.kind === kind) && (!words || `${item.name} ${item.from}`.toLowerCase().includes(words)))
  const pages = Math.max(1, Math.ceil(rows.length / size))
  const at = Math.min(page, pages)
  const visible = rows.slice((at - 1) * size, at * size)
  const picked = rows.filter((item) => chosen.includes(item.key))
  const allPicked = visible.length > 0 && visible.every((item) => chosen.includes(item.key))
  const days = bin.data?.retention_days || 30

  const restore = async (items) => {
    setBusy(true)
    let done = 0
    // Folders first, so their files have a place to go back to.
    for (const item of [...items].sort((a, b) => Number(a.kind === 'file') - Number(b.kind === 'file'))) {
      try { await restoreBriefcaseRecycleItem(item.kind, item.id); done += 1 } catch { /* Counted below. */ }
    }
    setBusy(false)
    setChosen([])
    bin.reload()
    setSnack(done === items.length
      ? { text: done === 1 ? `“${items[0].name}” restored.` : `${plural(done, 'item')} restored.` }
      : { text: `${plural(items.length - done, 'item')} could not be restored. Try again.`, error: true })
  }

  return (
    <section aria-label="Recycle Bin" className="lw-dash cl-page bf-page">
      <header className="cl-head"><div><Breadcrumb parent="My Briefcase" to="/documents">Recycle Bin</Breadcrumb><h1>Recycle Bin</h1><p>Deleted folders and files stay here for {days} days, then they are removed for good.</p></div></header>
      <section className="lw-card cl-list">
        {picked.length > 0 ? (
          <div aria-label="Selected items" className="bf-bulk" role="toolbar">
            <button aria-label="Clear selection" className="lw-icon-btn" onClick={() => setChosen([])} type="button"><Sym name="close" size={20} /></button>
            <b role="status">{plural(picked.length, 'item')} selected</b>
            <span><button className="lw-btn is-text" disabled={busy} onClick={() => restore(picked)} type="button"><Sym name="restore_from_trash" size={20} />{busy ? 'Restoring…' : 'Restore'}</button></span>
          </div>
        ) : all.length > 0 && <div className="cl-toolbar">
          <label className="cl-search"><Sym name="search" size={20} /><input aria-label="Search deleted items" onChange={(event) => { setText(event.target.value); setPage(1) }} placeholder="Search deleted items" type="search" value={text} /></label>
          <PillSelect label="Type" onChange={(value) => { setKind(value); setPage(1) }} options={[['', 'Type'], ['folder', 'Folders'], ['file', 'Files']]} value={kind} />
        </div>}
        {bin.error && !bin.data ? (
          <EmptyState action={<button className="lw-btn is-tonal" onClick={bin.reload} type="button"><Sym name="refresh" size={20} />Try again</button>} icon="cloud_off" title="We couldn’t load the Recycle Bin">Check your internet connection and try again.</EmptyState>
        ) : !bin.data ? (
          <div aria-label="Loading deleted items" className="lw-skeleton-rows" role="status">{[1, 2, 3, 4, 5].map((row) => <div key={row}><i /><span><b /><b /></span><span><b /></span></div>)}</div>
        ) : !all.length ? (
          <EmptyState action={<Link className="lw-btn is-primary" to="/documents"><Sym name="arrow_back" size={20} />Back to My Briefcase</Link>} icon="delete" title="Recycle Bin is empty">Items you delete from My Briefcase show up here for {days} days.</EmptyState>
        ) : !rows.length ? (
          <EmptyState action={<button className="lw-btn is-tonal" onClick={() => { setText(''); setKind('') }} type="button">Clear search and filters</button>} icon="search" title="Nothing matches">Try another word, or clear the filters.</EmptyState>
        ) : (
          <table className="cl-table bf-table bf-bin-table">
            <thead><tr><th><input aria-label="Select all items on this page" checked={allPicked} onChange={() => setChosen(allPicked ? [] : visible.map((item) => item.key))} type="checkbox" /></th><th>Name</th><th>Original location</th><th>Deleted</th><th>Removed in</th><th><span className="cl-hidden">Actions</span></th></tr></thead>
            <tbody>{visible.map((item) => {
              const left = daysLeft(item.removal_date)
              return (
                <tr className={chosen.includes(item.key) ? 'is-chosen' : undefined} key={item.key}>
                  <td><input aria-label={`Select ${item.name}`} checked={chosen.includes(item.key)} onChange={() => setChosen(chosen.includes(item.key) ? chosen.filter((key) => key !== item.key) : [...chosen, item.key])} type="checkbox" /></td>
                  <td><div className="bf-name">{item.kind === 'folder' ? <FolderIcon folder={item} /> : <FileIcon name={item.name} />}<span><b title={item.name}>{item.name}</b><small>{item.detail}</small></span></div></td>
                  <td data-label="Original location">{item.from}</td>
                  <td data-label="Deleted">{shortDate(item.deleted_at)}</td>
                  <td className={left <= 5 ? 'is-alert' : undefined} data-label="Removed in">{left ? plural(left, 'day') : 'Today'}</td>
                  <td><button className="lw-btn is-tonal" disabled={busy} onClick={() => restore([item])} type="button"><Sym name="restore_from_trash" size={20} />Restore</button></td>
                </tr>
              )
            })}</tbody>
          </table>
        )}
        {rows.length > 0 && <Pager at={at} count={rows.length} onPage={setPage} onSize={(value) => { setSize(value); setPage(1) }} pages={pages} size={size} />}
      </section>
      <Snack onClose={() => setSnack(null)} snack={snack} />
    </section>
  )
}

export default RecycleBin
