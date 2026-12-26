import { useState } from 'react'
import Dialog from '../../components/Dialog'
import Sym from '../../components/Sym'

export function DeleteChatDialog({ chat, onClose, onDelete }) {
  const [busy, setBusy] = useState(false)
  const remove = async () => {
    setBusy(true)
    await onDelete(chat)
    onClose()
  }
  return (
    <Dialog busy={busy} className="is-small" footer={<button className="lw-btn is-primary" disabled={busy} type="submit">{busy ? 'Deleting…' : 'Delete chat'}</button>} onClose={onClose} onSubmit={remove} title="Delete this chat?">
      <p>“<bdi>{chat.name || 'Untitled chat'}</bdi>” and its answers will be removed. Anything you saved to a case or exported stays where it is.</p>
    </Dialog>
  )
}

const destinations = [
  ['note', 'Case note', 'sticky_note_2', 'Saved as an internal research note on the case.'],
  ['case', 'Case document', 'description', 'Saved as a text document in the case’s Documents.'],
  ['briefcase', 'My Briefcase', 'folder', 'Saved in the “Lex AI Research” folder in My Briefcase.'],
]

export function SaveAnswerDialog({ cases, defaultCaseId, defaultTitle, onClose, onSave }) {
  const [caseId, setCaseId] = useState(defaultCaseId)
  const [destination, setDestination] = useState('note')
  const [title, setTitle] = useState(defaultTitle)
  const [busy, setBusy] = useState(false)
  const needsCase = destination !== 'briefcase'
  const save = async () => {
    setBusy(true)
    if (await onSave({ caseId, destination, title: title.trim() })) onClose()
    else setBusy(false)
  }
  return (
    <Dialog
      busy={busy} onClose={onClose} onSubmit={save} title={needsCase ? 'Save answer to a case' : 'Save answer'}
      footer={<button className="lw-btn is-primary" disabled={busy || !title.trim() || (needsCase && !caseId)} type="submit"><Sym name="work" size={20} />{busy ? 'Saving…' : needsCase ? 'Save to case' : 'Save'}</button>}
    >
      {needsCase && <label className="lx-field"><span>Case</span>
        <select onChange={(event) => setCaseId(event.target.value)} value={caseId}>
          <option value="">{cases.length ? 'Select a case' : 'No cases available'}</option>
          {cases.map((item) => <option key={item.id} value={item.id}>{[item.case_number, item.name || item.case_title || `Case ${item.id}`].filter(Boolean).join(' · ')}</option>)}
        </select>
      </label>}
      <fieldset className="lx-field"><legend>Save as</legend>
        <div className="lx-choices">
          {destinations.map(([key, label, icon]) => <label key={key}><input checked={destination === key} name="lex-save-as" onChange={() => setDestination(key)} type="radio" /><Sym name={icon} size={20} />{label}</label>)}
        </div>
      </fieldset>
      <label className="lx-field"><span>Title</span><input dir="auto" maxLength={180} onChange={(event) => setTitle(event.target.value)} value={title} /></label>
      <small>{destinations.find(([key]) => key === destination)[3]}</small>
    </Dialog>
  )
}

const dislikeReasons = [
  ['incorrect_legal_information', 'Incorrect legal information'],
  ['incorrect_or_missing_citations', 'Incorrect or missing citations'],
  ['did_not_answer', "Didn't answer my question"],
  ['incomplete_response', 'Incomplete response'],
  ['outdated_information', 'Outdated information'],
  ['other', 'Other'],
]

export function FeedbackDialog({ message, onClose, onSubmit }) {
  const [reasons, setReasons] = useState(message.feedback?.reasons || [])
  const [details, setDetails] = useState(message.feedback?.details || '')
  const [busy, setBusy] = useState(false)
  const submit = async () => {
    setBusy(true)
    if (await onSubmit(message, { reasons, details: details.trim() })) onClose()
    else setBusy(false)
  }
  return (
    <Dialog
      busy={busy} onClose={onClose} onSubmit={submit} title="What went wrong?"
      footer={<button className="lw-btn is-primary" disabled={busy || (!reasons.length && !details.trim())} type="submit">{busy ? 'Sending…' : message.feedback ? 'Update feedback' : 'Send feedback'}</button>}
    >
      <p>Choose a reason, or tell us in your own words.</p>
      <div className="lx-reasons">
        {dislikeReasons.map(([value, label]) => <label key={value}><input checked={reasons.includes(value)} onChange={() => setReasons((current) => (current.includes(value) ? current.filter((item) => item !== value) : [...current, value]))} type="checkbox" />{label}</label>)}
      </div>
      <label className="lx-field"><span>More details (optional)</span><textarea maxLength={4000} onChange={(event) => setDetails(event.target.value)} rows={4} value={details} /></label>
    </Dialog>
  )
}
