import { AlertTriangle, Download, FileText, Loader2, RotateCw, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import useModalFocus from '../../hooks/useModalFocus'
import { fetchClientLedger } from '../../services/billingService'
import { generateClientLedgerPdf } from './clientLedgerPdf'

const FOOTNOTE = 'Draft invoices are excluded. Archived issued invoices remain included. The date filter applies to invoice dates.'

function money(value, currency = 'PKR') {
  const amount = Number(value ?? 0)
  return `${currency || 'PKR'} ${new Intl.NumberFormat('en-PK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0)}`
}

function displayDate(value) {
  if (!value) return '—'
  const parsed = new Date(`${String(value).slice(0, 10)}T12:00:00`)
  if (Number.isNaN(parsed.getTime())) return String(value)
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed).replace(/ /g, '-')
}

function filterDate(value) {
  return value ? displayDate(value) : 'All'
}

function asArray(value) {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.results)) return value.results
  return []
}

function normalizeCase(caseItem) {
  if (typeof caseItem === 'string') return { id: caseItem, value: caseItem, label: caseItem }
  const value = caseItem.id ?? caseItem.case ?? caseItem.case_reference ?? caseItem.case_no ?? caseItem.name
  const number = caseItem.case_number || caseItem.case_no || caseItem.reference || ''
  const name = caseItem.name || caseItem.title || caseItem.case_name || caseItem.case_reference || number || 'Untitled case'
  return {
    id: value,
    value,
    label: number && name !== number ? `${name} (${number})` : name,
  }
}

function normalizeLedger(payload = {}, fallbackClient = {}) {
  const summary = payload.summary || payload.totals || {}
  const client = payload.client || {}
  const currency = payload.currency || summary.currency || 'PKR'
  const rawInvoices = asArray(payload.invoices || payload.invoice_rows || payload.rows || payload.results)
  const invoices = rawInvoices.map((invoice) => ({
    id: invoice.id ?? invoice.invoice_id,
    invoiceNumber: invoice.invoice_number || invoice.number || `Invoice ${invoice.id ?? ''}`.trim(),
    date: displayDate(invoice.invoice_date || invoice.date),
    caseName: invoice.case_reference || invoice.case_name || invoice.case?.name || invoice.case?.title || invoice.case?.case_number || (typeof invoice.case === 'string' ? invoice.case : '—'),
    total: money(invoice.total_amount ?? invoice.total, invoice.currency || currency),
    paid: money(invoice.paid_amount ?? invoice.paid ?? invoice.total_received, invoice.currency || currency),
    balance: money(invoice.balance_amount ?? invoice.outstanding_amount ?? invoice.balance ?? Number(invoice.total_amount || invoice.total || 0) - Number(invoice.paid_amount || invoice.paid || 0), invoice.currency || currency),
    status: invoice.status || '—',
  }))

  return {
    clientName: client.display_name || client.name || payload.client_name || fallbackClient.display_name || fallbackClient.name || 'Client',
    currency,
    cases: asArray(payload.cases).map(normalizeCase).filter((item) => item.value !== undefined && item.value !== null),
    invoices,
    totalBilled: summary.total_billed ?? payload.total_billed ?? 0,
    totalReceived: summary.total_received ?? summary.total_paid ?? summary.received ?? payload.total_received ?? payload.total_paid ?? 0,
    outstanding: summary.outstanding ?? summary.total_outstanding ?? payload.outstanding ?? payload.total_outstanding ?? 0,
  }
}

export default function ClientLedgerModal({ client, onClose, returnFocusElement = null }) {
  const [caseId, setCaseId] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [data, setData] = useState(null)
  const [caseOptions, setCaseOptions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [generatingPdf, setGeneratingPdf] = useState(false)
  const [pdfError, setPdfError] = useState('')
  const dialogRef = useModalFocus({ onClose, returnFocusElement })
  const invalidRange = Boolean(dateFrom && dateTo && dateFrom > dateTo)

  useEffect(() => {
    if (!client?.id || invalidRange) return undefined
    let active = true
    fetchClientLedger(client.id, { case: caseId, date_from: dateFrom, date_to: dateTo })
      .then((response) => {
        if (!active) return
        const normalized = normalizeLedger(response, client)
        setData(normalized)
        setCaseOptions(normalized.cases)
      })
      .catch((errorValue) => {
        if (!active) return
        setError(errorValue.message || 'Unable to load this client ledger.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [caseId, client, dateFrom, dateTo, invalidRange, reloadKey])

  const selectedCase = useMemo(
    () => caseOptions.find((caseItem) => String(caseItem.value) === String(caseId))?.label || 'All Cases',
    [caseId, caseOptions],
  )
  const clientName = data?.clientName || client?.display_name || client?.name || 'Client'
  const filterSummary = `Invoice dates: ${filterDate(dateFrom)} to ${filterDate(dateTo)} · Case: ${selectedCase}`
  const summaryCards = [
    { label: 'Total Billed', value: money(data?.totalBilled, data?.currency), tone: 'billed' },
    { label: 'Total Received', value: money(data?.totalReceived, data?.currency), tone: 'received' },
    { label: 'Outstanding', value: money(data?.outstanding, data?.currency), tone: 'outstanding' },
  ]

  const updateFilter = (setter) => (event) => {
    setLoading(true)
    setError('')
    setter(event.target.value)
  }

  const retry = () => {
    setLoading(true)
    setError('')
    setReloadKey((value) => value + 1)
  }

  const downloadPdf = async () => {
    setGeneratingPdf(true)
    setPdfError('')
    try {
      await generateClientLedgerPdf({
        clientName,
        filterSummary,
        summaryCards,
        invoices: data?.invoices || [],
        footnote: FOOTNOTE,
      })
    } catch (errorValue) {
      setPdfError(errorValue.message || 'Unable to generate the client ledger PDF.')
    } finally {
      setGeneratingPdf(false)
    }
  }

  return <div className="action-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !generatingPdf && onClose()} role="presentation">
    <section aria-label={`Client Ledger — ${clientName}`} aria-modal="true" className="action-modal client-ledger-modal local-action-flow" ref={dialogRef} role="dialog" tabIndex={-1}>
      <header className="client-ledger-modal-header">
        <h2>Client Ledger — {clientName}</h2>
        <button aria-label="Close client ledger" className="icon-button" disabled={generatingPdf} onClick={onClose} type="button"><X size={19} /></button>
      </header>

      <div className="client-ledger-modal-body">
        <p className="client-ledger-helper">View all issued invoices and related payments for this client, including archived invoices. Drafts do not count toward billed totals.</p>
        <div className="client-ledger-filters">
          <label><span>Client</span><input readOnly value={clientName} /></label>
          <label><span>Linked Case</span><select disabled={loading && !data} onChange={updateFilter(setCaseId)} value={caseId}><option value="">All Cases</option>{caseOptions.map((caseItem) => <option key={String(caseItem.id)} value={caseItem.value}>{caseItem.label}</option>)}</select></label>
          <label><span>Invoice Date From</span><input onChange={updateFilter(setDateFrom)} type="date" value={dateFrom} /></label>
          <label><span>Invoice Date To</span><input onChange={updateFilter(setDateTo)} type="date" value={dateTo} /></label>
        </div>

        <section className="client-ledger-content" aria-live="polite">
          <div className="client-ledger-title"><h3>Client Ledger</h3><p>Legal World · {clientName}</p></div>
          <p className="client-ledger-filter-summary">{filterSummary}</p>

          {invalidRange ? <div className="billing-modal-error client-ledger-error" role="alert"><AlertTriangle size={22} /><div><strong>Invalid date range</strong><p>Invoice Date From must not be after Invoice Date To.</p></div></div> : error ? <div className="billing-modal-error client-ledger-error" role="alert"><AlertTriangle size={22} /><div><strong>Ledger unavailable</strong><p>{error}</p></div><button className="secondary-button" onClick={retry} type="button"><RotateCw size={15} />Retry</button></div> : <>
            <div className="client-ledger-summary">
              {summaryCards.map((card) => <article className={`is-${card.tone}`} key={card.label}><span>{card.label}</span><strong>{loading && !data ? 'Loading…' : card.value}</strong></article>)}
            </div>

            {loading && !data ? <div className="billing-modal-skeleton client-ledger-skeleton" role="status"><span /><span /><span /></div> : <div className="client-ledger-table-wrap">
              <table className="client-ledger-table">
                <thead><tr><th>Invoice</th><th>Date</th><th>Case</th><th className="is-number">Total</th><th className="is-number">Paid</th><th className="is-number">Balance</th><th>Status</th></tr></thead>
                <tbody>{data?.invoices?.length ? data.invoices.map((invoice, index) => <tr key={invoice.id || `${invoice.invoiceNumber}-${index}`}>
                  <td><a href={`/billing/detail?invoiceId=${invoice.id}&readonly=1`} rel="noopener noreferrer" target="_blank">{invoice.invoiceNumber}</a></td>
                  <td>{invoice.date}</td><td>{invoice.caseName}</td><td className="is-number">{invoice.total}</td><td className="is-number">{invoice.paid}</td><td className="is-number">{invoice.balance}</td><td>{invoice.status}</td>
                </tr>) : <tr className="client-ledger-empty"><td colSpan="7"><FileText size={24} /><strong>No issued invoices found</strong><span>Try changing the case or invoice date filters.</span></td></tr>}</tbody>
              </table>
              {loading && data && <div className="client-ledger-refreshing"><Loader2 size={15} />Updating ledger…</div>}
            </div>}
          </>}
          <p className="client-ledger-footnote">{FOOTNOTE}</p>
        </section>
        {pdfError && <div className="action-toast" role="alert"><AlertTriangle size={16} />{pdfError}</div>}
      </div>

      <footer className="client-ledger-actions">
        <button className="secondary-button" disabled={generatingPdf} onClick={onClose} type="button">Close</button>
        <button className="primary-button" disabled={loading || Boolean(error) || invalidRange || generatingPdf || !data} onClick={downloadPdf} type="button">{generatingPdf ? <Loader2 size={16} /> : <Download size={16} />}{generatingPdf ? 'Generating PDF…' : 'Print / Save PDF'}</button>
      </footer>
    </section>
  </div>
}
