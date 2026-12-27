import { useState } from 'react'
import Dialog from '../../components/Dialog'
import Sym from '../../components/Sym'
import { archiveInvoice, deleteInvoice, voidInvoice } from '../../services/billingService'
import { Confirm } from '../case-management/CaseParts'
import { amountOnly, initials, joinDots, money, shortDate } from '../clients/clientData'
import { StatusChip } from '../clients/ClientParts'
import { nameOf, statusOf } from './billingData'

export const InvoiceChip = ({ invoice, status = statusOf(invoice) }) => <StatusChip status={status} />

export function Field({ label, required, hint, error, wide, icon, className = '', children }) {
  return (
    <div className={`cl-field ${error ? 'has-error' : ''} ${wide ? 'is-wide' : ''} ${className}`}>
      <label><span>{label}{required && ' *'}</span><div className="cl-control">{icon && <Sym name={icon} size={20} />}{children}{error && <Sym name="error" size={20} />}</div></label>
      <small role={error ? 'alert' : undefined}>{error || hint}</small>
    </div>
  )
}

export function Switch({ title, detail, checked, disabled, onChange }) {
  return <label className="bf-switch"><span><b>{title}</b><small>{detail}</small></span><input checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} role="switch" type="checkbox" /></label>
}

export function Stat({ label, icon, value, detail, alert }) {
  return <article className="lw-card lw-stat cl-stat"><div className="lw-stat-label">{icon && <i><Sym name={icon} size={20} /></i>}{label}</div><div className="lw-stat-value"><strong>{value}</strong></div><small className={alert ? 'is-alert' : undefined}>{detail}</small></article>
}
export const StatSkeleton = () => <div className="lw-card lw-stat lw-stat-skeleton"><i /><b /><b /></div>

/**
 * The invoice as the client sees it. "paper" is { number, status, client, matter, date, due, currency,
 * items: [{ description, quantity, rate, amount }], subtotal, discount, taxRate, tax, total, paid, balance, bank, instructions, notes }.
 */
export function InvoicePaper({ paper, settings = {}, emptyText = 'No services on this invoice' }) {
  const [badLogo, setBadLogo] = useState('')
  const firm = {
    name: settings.law_firm_name || settings.chamber_name || 'Legal World', address: settings.law_firm_address || settings.chamber_address,
    phone: settings.law_firm_phone || settings.chamber_phone, email: settings.law_firm_email || settings.chamber_email, logo: settings.chamber_logo,
  }
  const { bank = {}, currency } = paper
  const pay = [['Bank', bank?.bank_name], ['Account title', bank?.account_holder_name], ['Account number', bank?.account_number], ['IBAN', bank?.iban_number]].filter(([, value]) => value)
  return (
    <article aria-label={`Invoice ${paper.number}`} className="bl-paper">
      <header>
        {firm.logo && badLogo !== firm.logo ? <img alt="" onError={() => setBadLogo(firm.logo)} src={firm.logo} /> : <span className="bl-logo">{initials(firm.name)}</span>}
        <div><b>{firm.name}</b>{firm.address && <small>{firm.address}</small>}<small>{joinDots(firm.phone, firm.email)}</small></div>
        <div className="bl-title"><h3>INVOICE</h3>{paper.status && <InvoiceChip status={paper.status} />}</div>
      </header>
      <dl className="bl-paper-facts">
        <div><dt>Invoice no.</dt><dd>{paper.number}</dd></div>
        <div><dt>Invoice date</dt><dd>{shortDate(paper.date)}</dd></div>
        <div><dt>Due date</dt><dd>{shortDate(paper.due)}</dd></div>
      </dl>
      <dl className="bl-paper-facts is-two">
        <div><dt>BILL TO</dt><dd>{paper.client || 'Choose a client'}</dd></div>
        <div><dt>MATTER</dt><dd>{paper.matter || 'No case linked'}</dd></div>
      </dl>
      {paper.items.length ? <table>
        <thead><tr><th>Description</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead>
        <tbody>{paper.items.map((item, index) => <tr key={item.key || item.id || index}><td>{item.description || '—'}</td><td>{item.quantity}</td><td>{amountOnly(item.rate)}</td><td>{amountOnly(item.amount)}</td></tr>)}</tbody>
      </table> : <p className="bl-paper-empty">{emptyText}</p>}
      <dl className="bl-sums">
        <div><dt>Subtotal</dt><dd>{amountOnly(paper.subtotal)}</dd></div>
        {paper.discount > 0 && <div><dt>Discount</dt><dd>− {amountOnly(paper.discount)}</dd></div>}
        {paper.tax > 0 && <div><dt>Tax ({Number(paper.taxRate)}%)</dt><dd>{amountOnly(paper.tax)}</dd></div>}
        <div className="is-total"><dt>Total ({currency})</dt><dd>{amountOnly(paper.total)}</dd></div>
        {paper.paid > 0 && <><div><dt>Paid</dt><dd>{amountOnly(paper.paid)}</dd></div><div className="is-total"><dt>Balance due</dt><dd>{money(paper.balance, currency)}</dd></div></>}
      </dl>
      {(pay.length > 0 || paper.instructions) && <section className="bl-pay"><b>Payment instructions</b>{pay.length > 0 && <dl>{pay.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}{paper.instructions && <p>{paper.instructions}</p>}</section>}
      {paper.notes && <p className="bl-paper-notes">{paper.notes}</p>}
    </article>
  )
}

/* ---------- Archive, void and delete ---------- */

function WithReason({ title, action, busyLabel, needed, placeholder, run, onClose, onDone, children }) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async () => {
    if (needed && !reason.trim()) return
    setBusy(true)
    setError('')
    try {
      await run(reason.trim())
      onClose()
      onDone()
    } catch (problem) {
      setError(problem.message)
      setBusy(false)
    }
  }
  return (
    <Dialog busy={busy} className="is-small" footer={<button className="lw-btn is-primary" disabled={busy || (needed && !reason.trim())} type="submit">{busy ? busyLabel : action}</button>} onClose={onClose} onSubmit={submit} title={title}>
      <p>{children}</p>
      {needed && <label className="lx-field"><span>Reason *</span><textarea maxLength="500" onChange={(event) => setReason(event.target.value)} placeholder={placeholder} rows="3" value={reason} /></label>}
      {error && <p className="is-alert" role="alert">{error}</p>}
    </Dialog>
  )
}

/** "currency" is only known on the invoice's own page; the list has amounts without it. */
export function ArchiveInvoice({ invoice, onClose, onDone }) {
  const owed = Number(invoice.balance_amount) > 0 && !['Draft', 'Void'].includes(invoice.status)
  const amount = invoice.currency ? money(invoice.balance_amount, invoice.currency) : amountOnly(invoice.balance_amount)
  return (
    <WithReason action="Archive" busyLabel="Archiving…" needed={Number(invoice.balance_amount) > 0} onClose={onClose} onDone={() => onDone(`${nameOf(invoice)} archived.`)} placeholder="e.g. Billed again on another invoice" run={(reason) => archiveInvoice(invoice.id, reason)} title={`Archive ${nameOf(invoice)}?`}>
      It moves to Archived and stops counting in totals and reminders. {owed && `The ${amount} balance shows under Archived unpaid balance. `}You can restore it anytime.
    </WithReason>
  )
}

export function VoidInvoice({ invoice, onClose, onDone }) {
  return (
    <WithReason action="Void invoice" busyLabel="Voiding…" needed onClose={onClose} onDone={() => onDone(`${nameOf(invoice)} is now void. Its number and history are kept.`)} placeholder="Why this invoice is void" run={(reason) => voidInvoice(invoice.id, reason)} title={`Void ${nameOf(invoice)}?`}>
      The invoice can no longer be paid. Its number stays reserved and the reason is kept in its history. This cannot be undone.
    </WithReason>
  )
}

export function DeleteDraft({ invoice, onClose, onDone }) {
  return (
    <Confirm busyLabel="Deleting…" confirm="Delete draft" onClose={onClose} run={async () => { await deleteInvoice(invoice.id); onDone(`Draft ${nameOf(invoice)} deleted.`) }} title={`Delete draft ${nameOf(invoice)}?`}>
      This draft was never issued, so it can be deleted. You can still get it back from Archived invoices.
    </Confirm>
  )
}
