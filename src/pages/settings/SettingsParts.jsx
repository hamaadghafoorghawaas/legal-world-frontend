import { useEffect, useId, useRef, useState } from 'react'
import Dialog from '../../components/Dialog'
import Sym from '../../components/Sym'
import { Field } from '../billing/BillingParts'
import { initials } from '../clients/clientData'
import usePicture from './usePicture'

/** One white card: what it is about on the left, its fields on the right. */
export function Section({ title, detail, children, className = '', id }) {
  return (
    <section className={`lw-card st-section ${className}`} id={id}>
      <header><h2>{title}</h2>{detail && <p>{detail}</p>}</header>
      <div>{children}</div>
    </section>
  )
}

/* Fields of the page's form: { values, set, changed, errors }. */

function Wrap({ form, name, as = name, children, className = '', ...field }) {
  return <Field className={`${className} ${form.changed.includes(as) ? 'is-changed' : ''}`} error={form.errors[name]} {...field}>{children}</Field>
}

export function TextField({ form, name, label, hint, required, wide, format = (value) => value, ...input }) {
  return (
    <Wrap form={form} hint={hint} label={label} name={name} required={required} wide={wide}>
      <input aria-invalid={Boolean(form.errors[name])} name={name} onChange={(event) => form.set({ [name]: format(event.target.value) })} value={form.values[name]} {...input} />
    </Wrap>
  )
}

/** Options: values or [value, label] pairs. */
export function SelectField({ form, name, label, hint, empty, options, wide, ...select }) {
  const value = form.values[name]
  const pairs = options.map((option) => (Array.isArray(option) ? option : [option, option]))
  return (
    <Wrap form={form} hint={hint} label={label} name={name} wide={wide}>
      <select aria-invalid={Boolean(form.errors[name])} name={name} onChange={(event) => form.set({ [name]: event.target.value })} value={value} {...select}>
        {empty && <option value="">{empty}</option>}
        {value && !pairs.some(([key]) => key === value) && <option value={value}>{value}</option>}
        {pairs.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
    </Wrap>
  )
}

/** Options: values or [value, label] pairs. */
export function Choice({ form, name, label, options }) {
  const pairs = options.map((option) => (Array.isArray(option) ? option : [option, option]))
  return (
    <div className="cl-field"><span>{label}</span>
      <div aria-label={label} className="st-choice" role="radiogroup">
        {pairs.map(([key, text]) => <label key={key}><input checked={form.values[name] === key} name={name} onChange={() => form.set({ [name]: key })} type="radio" />{form.values[name] === key && <Sym name="check" size={18} />}{text}</label>)}
      </div>
    </div>
  )
}

/** Chosen names as chips, with a searchable list to add more. "custom" also takes names that are not in the list. */
export function TagPicker({ form, name, label, hint, options, custom, search }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const root = useRef(null)
  const input = useRef(null)
  const listId = useId()
  const chosen = form.values[name]
  const has = (item) => chosen.some((value) => value.toLowerCase() === item.toLowerCase())
  const typed = text.trim().replace(/\s+/g, ' ')
  const shown = [...chosen.filter((item) => !options.includes(item)), ...options].filter((item) => item.toLowerCase().includes(typed.toLowerCase()))
  const isNew = custom && typed && !shown.some((item) => item.toLowerCase() === typed.toLowerCase())
  const toggle = (item) => form.set({ [name]: has(item) ? chosen.filter((value) => value.toLowerCase() !== item.toLowerCase()) : [...chosen, item] })
  const add = (item) => { if (!has(item)) toggle(item); setText('') }

  useEffect(() => {
    if (!open) return undefined
    const close = (event) => { if (!root.current?.contains(event.target)) setOpen(false) }
    document.addEventListener('mousedown', close)
    document.addEventListener('focusin', close)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('focusin', close) }
  }, [open])

  const onKeyDown = (event) => {
    if (event.key === 'Escape' && open) { event.stopPropagation(); setOpen(false); input.current?.focus() }
    if (event.target !== input.current) return
    if (event.key === 'Enter') {
      event.preventDefault()
      const match = shown.find((item) => item.toLowerCase() === typed.toLowerCase()) || (shown.length === 1 && shown[0])
      if (typed && (match || isNew)) add(match || typed)
    }
    if (event.key === 'Backspace' && !text && chosen.length) toggle(chosen.at(-1))
  }
  return (
    <div className={`cl-field is-wide ${form.errors[name] ? 'has-error' : ''} ${form.changed.includes(name) ? 'is-changed' : ''}`} onKeyDown={onKeyDown} ref={root}>
      <span id={`${listId}-label`}>{label}</span>
      <div className="lw-menu">
        <div className="cl-control bf-tag-input st-tags">
          {chosen.map((item) => <span className="lw-chip" key={item}>{item}<button aria-label={`Remove ${item}`} onClick={() => toggle(item)} type="button"><Sym name="close" size={16} /></button></span>)}
          <input aria-controls={open ? listId : undefined} aria-expanded={open} aria-labelledby={`${listId}-label`} maxLength={80} name={name} onChange={(event) => { setText(event.target.value); setOpen(true) }} onClick={() => setOpen(true)} placeholder={open ? search : 'Add…'} ref={input} role="combobox" value={text} />
          <button aria-label={`${open ? 'Close' : 'Open'} the list of ${label.toLowerCase()}`} className="lw-icon-btn" onClick={() => { setOpen(!open); if (!open) input.current?.focus() }} type="button"><Sym name="expand_more" size={20} /></button>
        </div>
        {open && <div aria-label={label} className="lw-pop st-options" id={listId} role="group">
          {shown.map((item) => <label className="cl-check" key={item}><input checked={has(item)} onChange={() => toggle(item)} type="checkbox" />{item}</label>)}
          {isNew && <button className="lw-btn is-tonal" onClick={() => add(typed)} type="button"><Sym name="add" size={18} />Add “{typed}”</button>}
          {!shown.length && !isNew && <p>Nothing matches “{typed}”.</p>}
        </div>}
      </div>
      <small role={form.errors[name] ? 'alert' : undefined}>{form.errors[name] || hint}</small>
    </div>
  )
}

/** A picture with Upload / Remove; click it to see it large. A new one is only sent with Save Changes. */
export function PictureField({ form, name, title, detail, types, isPrivate, resolve = (url) => url, person, children }) {
  const input = useRef(null)
  const [bad, setBad] = useState('')
  const [open, setOpen] = useState(false)
  const value = form.values[name]
  const url = resolve(usePicture(value, isPrivate))
  const shown = url && bad !== url
  const choose = (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!types.includes(file.type)) form.fail(name, `Choose a ${types.map((type) => type.split('/')[1].replace('jpeg', 'JPG').replace('webp', 'WebP').replace('png', 'PNG')).join(', ').replace(/, (\w+)$/, ' or $1')} image.`)
    else if (file.size > 2 * 1024 * 1024) form.fail(name, 'This image is over 2 MB. Choose a smaller one.')
    else form.set({ [name]: { file, url: URL.createObjectURL(file) } })
  }
  return (
    <div className={`st-picture ${form.changed.includes(name) ? 'is-changed' : ''}`}>
      <span className={person ? 'is-person' : undefined}>{shown ? <button aria-label={`Preview ${title.toLowerCase()}`} onClick={() => setOpen(true)} type="button"><img alt="" onError={() => setBad(url)} src={url} /></button> : person ? initials(person) : <Sym name="image" />}</span>
      <div><b>{title}</b><small className={form.errors[name] ? 'is-alert' : undefined} role={form.errors[name] ? 'alert' : undefined}>{form.errors[name] || detail}</small>{children}</div>
      <input accept={types.join(',')} aria-label={`Choose ${title.toLowerCase()}`} hidden onChange={choose} ref={input} type="file" />
      <button className="lw-btn is-outline" name={name} onClick={() => input.current.click()} type="button"><Sym name="upload" size={20} />{person ? 'Upload photo' : value ? 'Replace' : 'Upload'}</button>
      {value && <button aria-label={`Remove ${title.toLowerCase()}`} className="lw-btn is-text" onClick={() => form.set({ [name]: '' })} type="button">Remove</button>}
      {open && shown && <Dialog cancelLabel="Close" className="st-preview" onClose={() => setOpen(false)} onSubmit={() => setOpen(false)} title={title}><img alt={title} src={url} /></Dialog>}
    </div>
  )
}

export function PasswordField({ label, error, hint, value, onChange, name, autoComplete = 'current-password' }) {
  const [shown, setShown] = useState(false)
  return (
    <div className={`cl-field is-wide ${error ? 'has-error' : ''}`}>
      <span>{label}</span>
      <div className="cl-control">
        <input aria-invalid={Boolean(error)} aria-label={label} autoComplete={autoComplete} name={name} onChange={(event) => onChange(event.target.value)} type={shown ? 'text' : 'password'} value={value} />
        <button aria-label={shown ? 'Hide password' : 'Show password'} aria-pressed={shown} className="lw-icon-btn" onClick={() => setShown(!shown)} type="button"><Sym name={shown ? 'visibility_off' : 'visibility'} size={20} /></button>
      </div>
      <small role={error ? 'alert' : undefined}>{error || hint}</small>
    </div>
  )
}
