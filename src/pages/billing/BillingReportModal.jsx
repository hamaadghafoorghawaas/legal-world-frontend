import { AlertTriangle, BarChart3, Download, Loader2, RotateCw, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import useModalFocus from '../../hooks/useModalFocus'
import { exportInvoiceReportCsv, fetchLiveInvoiceReport, getInvoiceReport } from '../../services/billingService'
import { generateBillingReportPdf } from './billingReportPdf'
import { Badge } from '../../components/UI'

const tabs = [
  ['overview', 'Overview'],
  ['revenue', 'Revenue'],
  ['outstanding', 'Outstanding & Aging'],
  ['client', 'Client-wise'],
  ['case', 'Case-wise'],
]

const money = (value) => `PKR ${new Intl.NumberFormat('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value || 0))}`
const shortDate = (value) => value ? new Intl.DateTimeFormat('en-PK', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${value}T12:00:00`)) : 'All dates'
const balance = (invoice) => Math.max(0, Number(invoice.balance_amount ?? Number(invoice.total_amount || 0) - Number(invoice.paid_amount || 0)))

function daysSince(value, asOf) {
  return Math.floor((new Date(`${asOf}T12:00:00`) - new Date(`${value}T12:00:00`)) / 86400000)
}

function ReportTable({ headers, rows, numericColumns = [] }) {
  if (!rows.length) return <div className="billing-modal-empty"><BarChart3 size={28} /><strong>No records match the selected filters.</strong><p>Try a wider date range or another client.</p></div>
  return <div className="billing-report-table-wrap"><table className="billing-report-table"><thead><tr>{headers.map((header, index) => <th className={numericColumns.includes(index) ? 'is-number' : ''} key={header}>{header}</th>)}</tr></thead><tbody>{rows.map((row, rowIndex) => <tr key={`${row[0]}-${rowIndex}`}>{row.map((value, index) => <td className={numericColumns.includes(index) ? 'is-number' : ''} key={`${index}-${value}`}>{value}</td>)}</tr>)}</tbody></table></div>
}

export default function BillingReportModal({ onClose, onNotice, returnFocusElement = null }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState('overview')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [client, setClient] = useState('')
  const [caseName, setCaseName] = useState('')
  const [generatingPdf, setGeneratingPdf] = useState(false)
  const [pdfError, setPdfError] = useState('')
  const dialogRef = useModalFocus({ onClose, returnFocusElement })

  const load = () => {
    setLoading(true)
    setError('')
    getInvoiceReport()
      .then(setData)
      .catch((errorValue) => setError(errorValue.message || 'Unable to load billing reports.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    let active = true
    getInvoiceReport()
      .then((response) => { if (active) setData(response) })
      .catch((errorValue) => { if (active) setError(errorValue.message || 'Unable to load billing reports.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const invoices = useMemo(() => data?.invoices || [], [data])
  const clients = useMemo(() => [...new Set(invoices.map((invoice) => invoice.client_name).filter(Boolean))].sort(), [invoices])
  const cases = useMemo(() => [...new Set(invoices.map((invoice) => invoice.case_reference).filter(Boolean))].sort(), [invoices])
  const invalidRange = Boolean(from && to && from > to)
  const issued = useMemo(() => invoices.filter((invoice) => invoice.status !== 'Draft' && (!client || invoice.client_name === client) && (!caseName || invoice.case_reference === caseName)), [invoices, client, caseName])
  const matchingInvoices = useMemo(() => issued.filter((invoice) => (!from || invoice.invoice_date >= from) && (!to || invoice.invoice_date <= to)), [issued, from, to])
  const payments = useMemo(() => issued.flatMap((invoice) => (invoice.payments || []).map((payment) => ({ ...payment, invoice }))).filter((payment) => (!from || payment.payment_date >= from) && (!to || payment.payment_date <= to)), [issued, from, to])

  const billed = matchingInvoices.reduce((sum, invoice) => sum + Number(invoice.total_amount || 0), 0)
  const collected = payments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0)
  const outstanding = matchingInvoices.filter((invoice) => invoice.status !== 'Void').reduce((sum, invoice) => sum + balance(invoice), 0)
  const asOf = to || new Date().toISOString().slice(0, 10)
  const aging = [0, 0, 0, 0]
  matchingInvoices.filter((invoice) => balance(invoice) > 0 && invoice.due_date < asOf).forEach((invoice) => {
    const days = daysSince(invoice.due_date, asOf)
    aging[days <= 30 ? 0 : days <= 60 ? 1 : days <= 90 ? 2 : 3] += balance(invoice)
  })

  let headers
  let rows
  let numericColumns
  if (activeTab === 'overview') {
    headers = ['Invoice', 'Client', 'Case', 'Total', 'Received', 'Balance', 'Status']
    rows = matchingInvoices.map((invoice) => [invoice.invoice_number, invoice.client_name, invoice.case_reference || '—', money(invoice.total_amount), money(invoice.paid_amount), money(balance(invoice)), invoice.status])
    numericColumns = [3, 4, 5]
  } else if (activeTab === 'revenue') {
    headers = ['Payment Date', 'Invoice', 'Client', 'Case', 'Method', 'Received', 'Correction']
    rows = [...payments].sort((left, right) => String(left.payment_date).localeCompare(String(right.payment_date))).map((payment) => [shortDate(payment.payment_date), payment.invoice.invoice_number, payment.invoice.client_name, payment.invoice.case_reference || '—', payment.payment_method || '—', money(payment.amount), payment.is_corrected ? <Badge tone="warning">Corrected</Badge> : '—'])
    numericColumns = [5]
  } else if (activeTab === 'outstanding') {
    headers = ['Invoice', 'Client', 'Case', 'Due Date', 'Days Overdue', 'Balance']
    rows = matchingInvoices.filter((invoice) => invoice.status !== 'Void' && balance(invoice) > 0).sort((left, right) => String(left.due_date).localeCompare(String(right.due_date))).map((invoice) => [invoice.invoice_number, invoice.client_name, invoice.case_reference || '—', shortDate(invoice.due_date), String(Math.max(0, daysSince(invoice.due_date, asOf))), money(balance(invoice))])
    numericColumns = [4, 5]
  } else {
    const byClient = activeTab === 'client'
    const groupName = (invoice) => byClient ? invoice.client_name : invoice.case_reference || 'Not linked'
    const names = [...new Set(matchingInvoices.map(groupName))].sort()
    headers = [byClient ? 'Client' : 'Case', 'Invoices', 'Total Billed', 'Total Received', 'Outstanding']
    rows = names.map((name) => {
      const group = matchingInvoices.filter((invoice) => groupName(invoice) === name)
      return [name, String(group.length), money(group.reduce((sum, invoice) => sum + Number(invoice.total_amount || 0), 0)), money(group.reduce((sum, invoice) => sum + Number(invoice.paid_amount || 0), 0)), money(group.reduce((sum, invoice) => sum + balance(invoice), 0))]
    })
    numericColumns = [1, 2, 3, 4]
  }

  const exportCsv = () => {
    if (!rows.length) {
      onNotice?.('There are no report rows to export.')
      return
    }
    exportInvoiceReportCsv(`legalworld-${activeTab}-report.csv`, [headers, ...rows])
    onNotice?.('CSV report downloaded. Open it in Excel.')
  }

  const downloadPdf = async () => {
    setGeneratingPdf(true)
    setPdfError('')
    try {
      const selectedClient = invoices.find((invoice) => invoice.client_name === client)
      const report = await fetchLiveInvoiceReport({
        date_from: from,
        date_to: to,
        client_id: selectedClient?.client,
        case_reference: caseName,
      })
      await generateBillingReportPdf(report, {
        activeTab,
        filters: { from, to, client, caseName },
      })
      onNotice?.('Billing report PDF downloaded.')
    } catch (errorValue) {
      setPdfError(errorValue.message || 'Unable to download the billing report PDF.')
    } finally {
      setGeneratingPdf(false)
    }
  }

  return <div className="action-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()} role="presentation">
    <section aria-label="Billing Reports and Financial Analytics" aria-modal="true" className="action-modal billing-report-modal local-action-flow" ref={dialogRef} role="dialog" tabIndex={-1}>
      <header className="prototype-modal-header"><h2>Billing Reports & Financial Analytics</h2><button aria-label="Close reports" className="icon-button" onClick={onClose} type="button"><X size={19} /></button></header>
      <p className="billing-report-intro">Live calculations from active issued invoices and recorded payments. Archived invoices and drafts are excluded from active receivables.</p>
      {loading ? <div className="billing-modal-skeleton" role="status"><span /><span /><span /><span /></div> : error ? <div className="billing-modal-error" role="alert"><AlertTriangle size={24} /><div><strong>Report unavailable</strong><p>{error}</p></div><button className="secondary-button" onClick={load} type="button"><RotateCw size={15} />Retry</button></div> : <>
        <div className="billing-report-controls">
          <label><span>Date From</span><input onChange={(event) => setFrom(event.target.value)} type="date" value={from} /></label>
          <label><span>Date To</span><input onChange={(event) => setTo(event.target.value)} type="date" value={to} /></label>
          <label><span>Client</span><select onChange={(event) => setClient(event.target.value)} value={client}><option value="">All Clients</option>{clients.map((name) => <option key={name}>{name}</option>)}</select></label>
          <label><span>Case</span><select onChange={(event) => setCaseName(event.target.value)} value={caseName}><option value="">All Cases</option>{cases.map((name) => <option key={name}>{name}</option>)}</select></label>
        </div>
        <div className="billing-dialog-tabs billing-report-tabs" role="tablist">{tabs.map(([key, label]) => <button aria-selected={activeTab === key} className={activeTab === key ? 'is-active' : ''} key={key} onClick={() => setActiveTab(key)} role="tab" type="button">{label}</button>)}</div>
        {invalidRange ? <p className="billing-range-error" role="alert">Date From must not be after Date To.</p> : <>
          <p className="billing-report-period">Report period: {shortDate(from)} — {shortDate(to)} · {client || 'All Clients'} · {caseName || 'All Cases'}</p>
          <div className="billing-report-metrics"><article><span>Total Billed</span><strong>{money(billed)}</strong><small>Invoice dates in range</small></article><article><span>Collected</span><strong>{money(collected)}</strong><small>Payments received in range</small></article><article><span>Outstanding</span><strong>{money(outstanding)}</strong><small>Current active receivables</small></article><article><span>Archived unpaid</span><strong>{money(data?.archived_unpaid_amount)}</strong><small>{data?.archived_unpaid_count || 0} balances excluded from active receivables</small></article></div>
          <div className="billing-report-results"><h3>{tabs.find(([key]) => key === activeTab)?.[1]}</h3><ReportTable headers={headers} numericColumns={numericColumns} rows={rows} />{activeTab === 'outstanding' && <><h3>Overdue Aging</h3><div className="billing-report-aging">{['1–30 Days', '31–60 Days', '61–90 Days', '90+ Days'].map((label, index) => <article key={label}><span>{label}</span><strong>{money(aging[index])}</strong></article>)}</div><p className="billing-report-period">Aging is calculated as of {shortDate(asOf)}; not-yet-due invoices are excluded.</p></>}</div>
        </>}
      </>}
      {pdfError && <div className="action-toast" role="alert"><AlertTriangle size={16} />{pdfError}</div>}
      <footer className="action-modal-actions billing-report-actions"><button className="secondary-button" disabled={loading} onClick={exportCsv} type="button"><Download size={16} />Download CSV / Excel</button><button className="primary-button" disabled={loading || generatingPdf || invalidRange} onClick={downloadPdf} type="button">{generatingPdf ? <Loader2 size={16} /> : <Download size={16} />}{generatingPdf ? 'Generating PDF…' : 'Download PDF'}</button></footer>
      {loading && <span className="sr-only"><Loader2 />Loading report</span>}
    </section>
  </div>
}
