import { useState } from 'react'
import { Link } from 'react-router-dom'
import Sym from '../../components/Sym'
import { formatTokens } from '../../data/workspaceAccess'
import { tokenReset } from '../../utils/tokenReset'
import { chatTime } from './lexData'

const activityOf = (chat) => chat.last_activity_at || chat.updated_at || chat.created_at

/** Pinned first, then by when the chat was last used. */
function groupChats(chats) {
  const groups = { Pinned: [], Today: [], Yesterday: [], Earlier: [] }
  for (const chat of chats) {
    const when = chatTime(activityOf(chat)).split(' · ')[0]
    groups[chat.is_pinned ? 'Pinned' : groups[when] ? when : 'Earlier'].push(chat)
  }
  return Object.entries(groups).filter(([, items]) => items.length)
}

/** Edit a chat's name in place. */
export function RenameField({ name, onCancel, onSave }) {
  const [value, setValue] = useState(name)
  const [saving, setSaving] = useState(false)
  const save = async (event) => {
    event.preventDefault()
    if (!value.trim() || saving) return
    setSaving(true)
    await onSave(value.trim())
    setSaving(false)
  }
  return (
    <form className="lx-rename" onKeyDown={(event) => { if (event.key === 'Escape') onCancel() }} onSubmit={save}>
      <input aria-label="Chat name" autoFocus dir="auto" maxLength={180} onChange={(event) => setValue(event.target.value)} value={value} />
      <button aria-label="Save name" disabled={saving || !value.trim()} type="submit"><Sym name="check" size={20} /></button>
      <button aria-label="Cancel" onClick={onCancel} type="button"><Sym name="close" size={20} /></button>
    </form>
  )
}

function ChatRow({ chat, active, actions }) {
  const [renaming, setRenaming] = useState(false)
  const [menu, setMenu] = useState(false)
  if (renaming) {
    return <li><RenameField name={chat.name || ''} onCancel={() => setRenaming(false)} onSave={async (name) => { if (await actions.rename(chat, name)) setRenaming(false) }} /></li>
  }
  return (
    <li className={`lx-chat ${active ? 'is-active' : ''} ${menu ? 'has-menu' : ''}`}>
      <button aria-current={active ? 'true' : undefined} className="lx-chat-open" onClick={() => actions.open(chat.id)} type="button">
        {/* Trimmed by CSS, not by cutting the string, so an Urdu title keeps its first words. */}
        <b dir="auto">{chat.name || 'Untitled chat'}</b><small>{chatTime(activityOf(chat))}</small>
      </button>
      <div className="lx-chat-tools lw-menu" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setMenu(false) }} onKeyDown={(event) => { if (event.key === 'Escape') setMenu(false) }}>
        <button aria-label="Rename chat" onClick={() => setRenaming(true)} title="Rename" type="button"><Sym name="edit" size={18} /></button>
        <button aria-label="Delete chat" onClick={() => actions.askDelete(chat)} title="Delete" type="button"><Sym name="delete" size={18} /></button>
        <button aria-expanded={menu} aria-label="More chat actions" onClick={() => setMenu(!menu)} title="More" type="button"><Sym name="more_vert" size={18} /></button>
        {menu && <div className="lw-pop lw-pop-menu">
          <button onClick={() => { setMenu(false); actions.pin(chat) }} type="button"><Sym name={chat.is_pinned ? 'keep_off' : 'keep'} size={20} />{chat.is_pinned ? 'Unpin' : 'Pin'}</button>
          <button onClick={() => { setMenu(false); actions.archive(chat) }} type="button"><Sym name={chat.is_archive ? 'unarchive' : 'archive'} size={20} />{chat.is_archive ? 'Unarchive' : 'Archive'}</button>
        </div>}
      </div>
    </li>
  )
}

export function TokenMeter({ usage }) {
  if (!usage) return null
  const percent = Math.min(Math.round(Number(usage.usage_percent) || 0), 100)
  const level = percent >= 95 ? 'is-full' : percent >= 80 ? 'is-high' : ''
  return (
    <div className={`lx-meter ${level}`}>
      <p><span>AI tokens this month</span><b>{usage.allocated_tokens ? `${formatTokens(usage.used_tokens || 0)} of ${formatTokens(usage.allocated_tokens)}` : formatTokens(usage.used_tokens || 0)}</b></p>
      {usage.allocated_tokens > 0 && <>
        <div aria-label="AI tokens used" aria-valuemax={100} aria-valuemin={0} aria-valuenow={percent} role="progressbar"><i style={{ width: `${percent}%` }} /></div>
        <small>{level && <Sym name="warning" size={16} />}{percent}% used{tokenReset(usage.period_start) && ` · ${tokenReset(usage.period_start)}`}{level && <> · <Link to="/settings/upgrade">Upgrade plan</Link></>}</small>
      </>}
    </div>
  )
}

export function LexChatList({ activeId, archived, chats, loading, open, search, usage, actions }) {
  return (
    <>
      {open && <button aria-label="Close chats" className="lx-backdrop" onClick={actions.close} type="button" />}
      <aside aria-label="Chats" className={`lx-chats ${open ? 'is-open' : ''}`}>
        <header>
          <h2>{archived ? 'Archived chats' : 'Chats'}</h2>
          <button className="lw-btn is-tonal" onClick={actions.start} type="button"><Sym name="add" size={20} />New chat</button>
          <button aria-label="Close chats" className="lw-icon-btn lx-chats-close" onClick={actions.close} type="button"><Sym name="close" /></button>
        </header>
        <div className="lx-chats-search">
          <label><Sym name="search" size={20} /><input aria-label="Search chats" onChange={(event) => actions.search(event.target.value)} placeholder={archived ? 'Search archived chats' : 'Search chats'} value={search} /></label>
          <button aria-label="Archived chats" aria-pressed={archived} className={`lw-icon-btn ${archived ? 'is-tonal' : ''}`} onClick={actions.toggleArchived} title={archived ? 'Back to chats' : 'Archived chats'} type="button"><Sym name="archive" size={22} /></button>
        </div>
        <div className="lx-chats-list">
          {chats.length ? groupChats(chats).map(([label, items]) => (
            <section key={label}>
              <h3>{label}</h3>
              <ul>{items.map((chat) => <ChatRow active={activeId === chat.id} actions={actions} chat={chat} key={chat.id} />)}</ul>
            </section>
          )) : loading ? <p className="lx-chats-loading" role="status">Loading chats…</p> : (
            <div className="lx-empty">
              <i><Sym name="forum" /></i>
              <b>{search ? 'No matches' : archived ? 'No archived chats' : 'No conversations'}</b>
              <p>{search ? 'No chats match your search.' : archived ? 'Chats you archive will show here.' : 'Your chats with Lex AI will be saved here.'}</p>
            </div>
          )}
        </div>
        <TokenMeter usage={usage} />
      </aside>
    </>
  )
}
