import { Archive, ArrowLeft, ArrowRight, BadgeDollarSign, BarChart3, BellRing, CheckCheck, FilePlus2, Filter, Settings, TrendingUp, WalletCards, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import ContentCard from '../../components/ContentCard'
import PageHeader from '../../components/PageHeader'
import { ActionMenu, Badge, Tabs, Toolbar, ViewToggle } from '../../components/UI'
import PaymentReminder from './PaymentReminder'
import BillingReportModal from './BillingReportModal'
import InvoiceActivityModal from './InvoiceActivityModal'
import PaymentHistoryModal from './PaymentHistoryModal'
import RecordPaymentModal from './RecordPaymentModal'
import { isFirmWorkspace } from '../../data/workspaceAccess'
import { fetchClients } from '../../services/clientService'
import { archiveInvoice, BILLING_UPDATED_EVENT, downloadInvoice, fetchInvoicePreview, fetchInvoices, fetchInvoiceSummary, printInvoice, restoreInvoice, voidInvoice } from '../../services/billingService'

const statusTone = {
  Draft: 'info',
  Unpaid: 'danger',
  'Partially Paid': 'warning',
  Paid: 'success',
  Overdue: 'warning',
  Void: 'neutral',
}

const statusTabs = ['All Invoices', 'Drafts', 'Unpaid', 'Overdue', 'Partially Paid', 'Paid']
const INVOICE_PAGE_SIZE = 8
const invoiceActionRoutes = {
  Preview: '/billing',
  Edit: '/billing',
  'Record Payment': '/billing',
  'Payment History': '/billing',
  'Send Reminder': '/billing',
  'Activity Timeline': '/billing',
  Archive: '/billing',
  Restore: '/billing',
  'Download Invoice': '/billing',
}
const invoiceMenuItems = ['Preview', 'Payment History', 'Activity Timeline', 'Edit', 'Record Payment', 'Send Reminder', 'Download Invoice', 'Void', 'Archive']
const archivedInvoiceMenuItems = ['Restore', 'Download Invoice']
const defaultMonthFilters = (() => {
  const now = new Date()
  const months = []
  for (let i = 0; i < 12; i++) {
    const month = new Date(now.getFullYear(), now.getMonth() - i, 1)
    months.push(month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }))
  }
  return months
})()

function parseToDateValue(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '--' : date.toLocaleDateString('en-PK', { day: '2-digit', month: 'short', year: 'numeric' })
}

function parseToDateTimeValue(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '--' : date.toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' })
}

function moneyFormat(value) {
  const num = Number(value || 0)
  if (Number.isNaN(num)) return 'PKR 0.00'
  return `PKR ${new Intl.NumberFormat('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(num)}`
}

function tabFilterValue(tab) {
  if (tab === 'All Invoices') return ''
  if (tab === 'Drafts') return 'Draft'
  return tab
}

function Billing() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const linkedInvoiceId = searchParams.get('invoiceId')
  const linkedReminderInvoiceId = searchParams.get('reminderInvoiceId')
  const isLawFirmWorkspace = isFirmWorkspace()
  const [viewMode, setViewMode] = useState('list')
  const [invoices, setInvoices] = useState([])
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState({})
  const [tabIndex, setTabIndex] = useState(0)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalCount, setTotalCount] = useState(0)
  const [clients, setClients] = useState([])
  const [stats, setStats] = useState([
    ['Outstanding', 'PKR 0', '0 unpaid invoices', '12%', 'blue', BadgeDollarSign],
    ['Collected', 'PKR 0', 'This month', '18%', 'teal', TrendingUp],
    ['Overdue', '0', 'Need reminder', '7%', 'orange', BellRing],
    ['Archived Invoices', '0', 'Archived invoices', '5%', 'purple', Archive],
  ])
  const [preview, setPreview] = useState(null)
  const [brandLogoFailed, setBrandLogoFailed] = useState(false)
  const [actionLoading, setActionLoading] = useState('')
  const [reminderInvoiceId, setReminderInvoiceId] = useState(linkedReminderInvoiceId)
  const [isArchiveView, setIsArchiveView] = useState(false)
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false)
  const [advancedFilters, setAdvancedFilters] = useState({ dateFrom: '', dateTo: '', minimumAmount: '', maximumAmount: '' })
  const [ordering, setOrdering] = useState('-updated_at')
  const [reportOpen, setReportOpen] = useState(false)
  const [activityInvoice, setActivityInvoice] = useState(null)
  const [paymentInvoiceId, setPaymentInvoiceId] = useState(null)
  const [paymentHistoryInvoice, setPaymentHistoryInvoice] = useState(null)
  const [dialogReturnFocus, setDialogReturnFocus] = useState(null)
  const [notice, setNotice] = useState(null)
  const [pendingArchiveInvoice, setPendingArchiveInvoice] = useState(null)
  const [pendingVoidInvoice, setPendingVoidInvoice] = useState(null)
  const [voidReason, setVoidReason] = useState('')
  const [archiveReason, setArchiveReason] = useState('')
  const [archiveError, setArchiveError] = useState('')
  const showNotice = (message) => setNotice({ id: Date.now(), message })

  const clientFilterOptions = useMemo(() => ['All clients', ...clients.map((client) => client.name)], [clients])
  const monthOptions = useMemo(() => ['All', ...defaultMonthFilters], [])

  const activeTab = statusTabs[tabIndex] || 'All Invoices'
  const selectedClient = filters.Client || ''
  const selectedMonth = filters.Month || ''
  const invalidDateRange = Boolean(advancedFilters.dateFrom && advancedFilters.dateTo && advancedFilters.dateFrom > advancedFilters.dateTo)
  const payload = useMemo(() => ({
    search,
    tab: activeTab === 'All Invoices' ? '' : activeTab.toLowerCase(),
    status: tabFilterValue(activeTab),
    client: selectedClient && selectedClient !== 'All clients' ? clients.find((client) => client.name === selectedClient)?.id || '' : '',
    month: selectedMonth && selectedMonth !== 'All' ? selectedMonth : '',
    page,
    page_size: INVOICE_PAGE_SIZE,
    archived: isArchiveView ? 'true' : '',
    invoice_date_from: advancedFilters.dateFrom,
    invoice_date_to: advancedFilters.dateTo,
    minimum_amount: advancedFilters.minimumAmount,
    maximum_amount: advancedFilters.maximumAmount,
    ordering,
  }), [search, activeTab, selectedClient, clients, selectedMonth, page, isArchiveView, advancedFilters, ordering])

  const loadClients = async () => {
    try {
      const response = await fetchClients({ page_size: 1000 })
      setClients(response.items || [])
    } catch {
      // keep client filters disabled on failure
    }
  }

  const loadSummary = async () => {
    try {
      const [summary, archivedInvoices] = await Promise.all([
        fetchInvoiceSummary(),
        fetchInvoices({ archived: 'true', page: 1, page_size: 1 }).catch(() => null),
      ])
      setStats([
        ['Outstanding', moneyFormat(summary.total_unpaid_amount), 'Unpaid', '12%', 'blue', BadgeDollarSign],
        ['Collected', moneyFormat(summary.monthly_revenue), 'This month', '18%', 'teal', TrendingUp],
        ['Overdue', String(summary.invoices_needing_reminder || 0), 'Need reminder', '7%', 'orange', BellRing],
        ['Archived unpaid', moneyFormat(summary.archived_unpaid_amount), `${summary.archived_unpaid_invoices || 0} archived balances`, '5%', 'purple', Archive],
      ])
    } catch {
      // keep dashboard defaults
    }
  }

  const loadInvoices = async () => {
    if (invalidDateRange) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const response = await fetchInvoices(payload)
      setInvoices(response.items || [])
      setTotalCount(response.count || 0)
      setTotalPages(Math.max(1, response.total_pages || 1))
    } catch {
      setInvoices([])
      setTotalCount(0)
      setTotalPages(1)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadClients()
  }, [])

  useEffect(() => {
    loadSummary()
  }, [])

  useEffect(() => {
    loadInvoices()
  }, [payload])

  useEffect(() => {
    const refreshLinkedData = () => {
      loadInvoices()
      loadSummary()
      if (preview?.id) fetchInvoicePreview(preview.id).then(setPreview).catch(() => {})
    }
    window.addEventListener(BILLING_UPDATED_EVENT, refreshLinkedData)
    return () => window.removeEventListener(BILLING_UPDATED_EVENT, refreshLinkedData)
  }, [payload, preview?.id])

  useEffect(() => {
    if (!linkedInvoiceId) return undefined
    let active = true

    fetchInvoicePreview(linkedInvoiceId)
      .then((data) => {
        if (active) setPreview(data)
      })
      .catch(() => {
        // The invoice list remains available when a linked preview is unavailable.
      })

    return () => {
      active = false
    }
  }, [linkedInvoiceId])

  useEffect(() => {
    setBrandLogoFailed(false)
  }, [preview?.id])

  const onFilterChange = (label, value) => {
    setFilters((current) => ({ ...current, [label]: value }))
    setPage(1)
  }

  const onSearchChange = (value) => {
    setSearch(value)
    setPage(1)
  }

  const onTabChange = (index) => {
    setTabIndex(index)
    setPage(1)
  }

  const toggleSort = (field) => {
    setOrdering((current) => current === field ? `-${field}` : field)
    setPage(1)
  }

  const sortLabel = (label, field) => `${label}${ordering === field ? ' ↑' : ordering === `-${field}` ? ' ↓' : ''}`

  const handleAction = async (item, invoice, triggerElement = null) => {
    if (item === 'Void') {
      setDialogReturnFocus(triggerElement)
      setArchiveError('')
      setVoidReason('')
      setPendingVoidInvoice(invoice)
      return
    }
    if (item === 'Archive') {
      setDialogReturnFocus(triggerElement)
      setArchiveError('')
      setPendingArchiveInvoice(invoice)
      return
    }
    if (item === 'Restore') {
      setActionLoading(invoice.id)
      try {
        await restoreInvoice(invoice.id)
        setInvoices((current) => current.filter((itemValue) => itemValue.id !== invoice.id))
        setTotalCount((current) => Math.max(0, current - 1))
        showNotice(`${invoice.invoice_number || 'Invoice'} restored.`)
        await Promise.all([loadInvoices(), loadSummary()])
      } catch (errorValue) {
        window.alert(errorValue.message || 'Unable to restore invoice.')
      } finally {
        setActionLoading('')
      }
      return
    }
    if (item === 'Edit') {
      navigate(`/billing/new?invoiceId=${invoice.id}`)
      return
    }

    if (item === 'Record Payment') {
      setDialogReturnFocus(triggerElement)
      setPaymentInvoiceId(String(invoice.id))
      return
    }

    if (item === 'Payment History') {
      setDialogReturnFocus(triggerElement)
      setPaymentHistoryInvoice(invoice)
      return
    }

    if (item === 'Send Reminder') {
      setDialogReturnFocus(triggerElement)
      setReminderInvoiceId(String(invoice.id))
      return
    }

    if (item === 'Activity Timeline') {
      setDialogReturnFocus(triggerElement)
      setActivityInvoice(invoice)
      return
    }

    if (item === 'Download Invoice') {
      setActionLoading(invoice.id)
      try {
        await downloadInvoice(invoice.id, `${invoice.invoice_number || 'invoice'}.pdf`)
      } catch (errorValue) {
        window.alert(errorValue.message || 'Unable to download invoice.')
      } finally {
        setActionLoading('')
      }
      return
    }

    if (item === 'Preview') {
      setActionLoading(invoice.id)
      try {
        setPreview(await fetchInvoicePreview(invoice.id))
      } catch (errorValue) {
        window.alert(errorValue.message || 'Unable to load invoice preview.')
      } finally {
        setActionLoading('')
      }
    }
  }

  const confirmArchiveInvoice = async () => {
    if (!pendingArchiveInvoice) return
    const invoice = pendingArchiveInvoice
    setActionLoading(invoice.id)
    setArchiveError('')
    try {
      await archiveInvoice(invoice.id, archiveReason)
      setInvoices((current) => current.filter((itemValue) => itemValue.id !== invoice.id))
      setTotalCount((current) => Math.max(0, current - 1))
      setPendingArchiveInvoice(null)
      setArchiveReason('')
      showNotice(`${invoice.invoice_number || 'Invoice'} archived.`)
      await Promise.all([loadInvoices(), loadSummary()])
    } catch (errorValue) {
      setArchiveError(errorValue.message || 'Unable to archive invoice.')
    } finally {
      setActionLoading('')
    }
  }

  const closeArchiveDialog = () => {
    setPendingArchiveInvoice(null)
    setArchiveReason('')
    setArchiveError('')
    window.requestAnimationFrame(() => dialogReturnFocus?.focus?.())
  }

  const confirmVoidInvoice = async () => {
    if (!pendingVoidInvoice || !voidReason.trim()) return
    setActionLoading(pendingVoidInvoice.id)
    setArchiveError('')
    try {
      await voidInvoice(pendingVoidInvoice.id, voidReason.trim())
      setPendingVoidInvoice(null)
      showNotice(`${pendingVoidInvoice.invoice_number || 'Invoice'} voided. Its number and audit trail are retained.`)
      await Promise.all([loadInvoices(), loadSummary()])
    } catch (errorValue) {
      setArchiveError(errorValue.message || 'Unable to void invoice.')
    } finally {
      setActionLoading('')
    }
  }

  const isEmpty = !loading && !invoices.length
  const clearAdvancedFilters = () => setAdvancedFilters({ dateFrom: '', dateTo: '', minimumAmount: '', maximumAmount: '' })
  const disabledActions = (invoice) => {
    const disabled = {}
    if (invoice.status === 'Draft') {
      disabled['Record Payment'] = 'Draft invoices must be issued before recording payment.'
      disabled['Send Reminder'] = 'Draft invoices have not been issued and cannot receive reminders.'
    } else if (invoice.status === 'Paid' || Number(invoice.balance_amount || 0) <= 0) {
      disabled['Record Payment'] = 'This invoice is fully paid.'
      disabled['Send Reminder'] = 'This invoice is fully paid.'
    } else if (invoice.status === 'Cancelled' || invoice.status === 'Archived' || invoice.status === 'Void' || invoice.is_archived) {
      disabled['Record Payment'] = 'Void or archived invoices cannot accept payments.'
      disabled['Send Reminder'] = 'Void or archived invoices cannot receive reminders.'
    }
    return disabled
  }
  const menuItemsForInvoice = (invoice) => invoiceMenuItems.filter((item) => {
    if ((invoice.status === 'Paid' || Number(invoice.balance_amount || 0) <= 0) && ['Record Payment', 'Send Reminder'].includes(item)) return false
    if (item === 'Void' && ['Draft', 'Paid', 'Void'].includes(invoice.status)) return false
    return item !== 'Payment History' || (invoice.status !== 'Draft' && Number(invoice.payment_count || 0) > 0)
  })

  return (
    <section className="billing-page" aria-label="Billing and Invoices workspace">
      <PageHeader
        backLabel="Back to Dashboard"
        backTo="/dashboard"
        eyebrow="Billing & Invoices"
        title="Billing & Invoices"
        description="Create invoices, record payments, send reminders, and view client ledgers."
        action={
          <div className="toolbar-actions">
            {/* <Link className="secondary-button" to="/accounting"><ReceiptText size={17} />Expenses</Link> */}
            {isLawFirmWorkspace && <Link className="secondary-button" to="/approvals"><CheckCheck size={17} />Approvals</Link>}
            <button className="secondary-button local-action-flow" onClick={(event) => { setDialogReturnFocus(event.currentTarget); setPaymentInvoiceId('') }} type="button"><WalletCards size={17} />Record Payment</button>
            <button className="secondary-button local-action-flow" onClick={(event) => { setDialogReturnFocus(event.currentTarget); setReminderInvoiceId('') }} type="button"><BellRing size={17} />Reminder</button>
            <button className="secondary-button local-action-flow" onClick={(event) => { setDialogReturnFocus(event.currentTarget); setReportOpen(true) }} type="button"><BarChart3 size={17} />Reports</button>
            <Link className="secondary-button local-action-flow" state={{ returnLabel: 'Back to Billing', returnTo: '/billing' }} to="/settings?tab=invoice"><Settings size={17} />Invoice Settings</Link>
            <Link className="primary-button local-action-flow" to="/billing/new"><FilePlus2 size={17} />Create Invoice</Link>
          </div>
        }
      />

      <section className="cases-stat-grid" aria-label="Billing summary">
        {stats.map(([label, value, detail, trend, tone, Icon]) => (
          <article className={`cases-stat cases-stat-${tone}`} key={label}>
            <div className="cases-stat-icon"><Icon aria-hidden="true" size={25} /></div>
            <span className="cases-stat-trend"><TrendingUp aria-hidden="true" size={14} />{trend}</span>
            <p>{label}</p>
            <strong>{value}</strong>
            <small>{detail}</small>
            <Icon aria-hidden="true" className="cases-stat-watermark" size={92} strokeWidth={1.1} />
          </article>
        ))}
      </section>

      <ContentCard
        title={isArchiveView ? 'Archived Invoices' : 'Invoices'}
        description={isArchiveView ? 'Search and manage archived invoices.' : 'Search and manage invoices.'}
        action={(
          <button
            className="archive-view-button local-action-flow"
            onClick={() => {
              setIsArchiveView((current) => !current)
              setPage(1)
              setTabIndex(0)
              setFilters({})
              clearAdvancedFilters()
            }}
            type="button"
          >
            {isArchiveView ? <><ArrowLeft size={16} />Back to Invoices</> : <><Archive size={16} />View Archived</>}
          </button>
        )}
      >
        {!isArchiveView && <Tabs active={tabIndex} onChange={onTabChange} tabs={statusTabs} />}
        <Toolbar
          placeholder="Search invoice, client, case, amount..."
          searchValue={search}
          onSearchChange={onSearchChange}
          filters={[
            { label: 'Client', options: clientFilterOptions },
            { label: 'Month', options: monthOptions },
          ]}
          filterValues={filters}
          onFilterChange={onFilterChange}
          actions={<><ViewToggle onChange={setViewMode} value={viewMode} /><button aria-expanded={showAdvancedFilters} className={`case-filter-toggle ${showAdvancedFilters ? 'is-active' : ''}`} onClick={() => setShowAdvancedFilters((current) => !current)} type="button"><Filter size={16} />Filters</button></>}
        />
        {showAdvancedFilters && <div className="case-advanced-filters invoice-advanced-filters">
          <label><span>Invoice Date From</span><input aria-invalid={invalidDateRange} onChange={(event) => setAdvancedFilters((current) => ({ ...current, dateFrom: event.target.value }))} type="date" value={advancedFilters.dateFrom} /></label>
          <label><span>Invoice Date To</span><input aria-invalid={invalidDateRange} onChange={(event) => setAdvancedFilters((current) => ({ ...current, dateTo: event.target.value }))} type="date" value={advancedFilters.dateTo} /></label>
          <label><span>Minimum Amount ({'PKR'})</span><input min="0" onChange={(event) => setAdvancedFilters((current) => ({ ...current, minimumAmount: event.target.value }))} placeholder="Any" type="number" value={advancedFilters.minimumAmount} /></label>
          <label><span>Maximum Amount ({'PKR'})</span><input min="0" onChange={(event) => setAdvancedFilters((current) => ({ ...current, maximumAmount: event.target.value }))} placeholder="Any" type="number" value={advancedFilters.maximumAmount} /></label>
          <button className="secondary-button local-action-flow" onClick={clearAdvancedFilters} type="button">Clear Filters</button>
          {invalidDateRange && <p className="invoice-filter-error" role="alert">Start date must be before end date.</p>}
        </div>}
        {viewMode === 'list' ? (
          <div className="data-table invoice-table" aria-label="Invoice list table">
            <div className="data-row data-head">
              <span><button className="invoice-sort-button" onClick={() => toggleSort('invoice_number')} type="button">{sortLabel('Invoice', 'invoice_number')}</button></span><span>Client</span><span>Case</span><span><button className="invoice-sort-button" onClick={() => toggleSort('invoice_date')} type="button">{sortLabel('Date', 'invoice_date')}</button></span><span><button className="invoice-sort-button" onClick={() => toggleSort('due_date')} type="button">{sortLabel('Due', 'due_date')}</button></span><span><button className="invoice-sort-button" onClick={() => toggleSort('total_amount')} type="button">{sortLabel('Total', 'total_amount')}</button></span><span>Paid</span><span><button className="invoice-sort-button" onClick={() => toggleSort('balance_amount')} type="button">{sortLabel('Balance', 'balance_amount')}</button></span><span>Status</span><span>Action</span>
            </div>
            {isEmpty ? (
              <div className="data-row data-empty-row">
                <span /><strong>{isArchiveView ? 'No archived invoices' : 'No invoices found'}</strong><span>{isArchiveView ? 'Archived invoices will appear here.' : 'Try adjusting search or filters.'}</span><span /><span /><span /><span /><span /><span /><span />
              </div>
            ) : invoices.map((invoice) => (
              <div className="data-row" key={invoice.id}>
                <strong data-label="Invoice"><button aria-label={`Preview ${invoice.invoice_number || 'invoice'}`} className="invoice-number-link local-action-flow" onClick={() => handleAction('Preview', invoice)} type="button">{invoice.invoice_number || '--'}</button></strong>
                <span data-label="Client">{invoice.client_name || invoice.client || '--'}</span>
                <span data-label="Case">{invoice.case_reference || '--'}</span>
                <span data-label="Invoice date">{parseToDateValue(invoice.invoice_date)}</span>
                <span data-label="Due date">{parseToDateValue(invoice.due_date)}</span>
                <span data-label="Total">{moneyFormat(invoice.total_amount)}</span>
                <span data-label="Paid">{moneyFormat(invoice.paid_amount)}</span>
                <span data-label="Balance">{moneyFormat(invoice.balance_amount)}</span>
                <span data-label="Status"><Badge tone={statusTone[invoice.status] || 'neutral'}>{invoice.status || 'Draft'}</Badge></span>
                <span className="invoice-table-actions" data-label="Actions"><ActionMenu
                  disabledItems={disabledActions(invoice)}
                  itemRoutes={invoiceActionRoutes}
                  items={isArchiveView ? archivedInvoiceMenuItems : menuItemsForInvoice(invoice)}
                  onAction={(action, trigger) => handleAction(action, invoice, trigger)}
                /></span>
              </div>
            ))}
          </div>
        ) : (
          <div className="module-grid-view" aria-label="Invoice grid">
            {isEmpty ? (
              <div className="data-row data-empty-row">
                <span /><strong>{isArchiveView ? 'No archived invoices' : 'No invoices found'}</strong><span>{isArchiveView ? 'Archived invoices will appear here.' : 'Try adjusting search or filters.'}</span><span /><span /><span /><span />
              </div>
            ) : invoices.map((invoice) => (
              <article className="module-grid-card" key={invoice.id}>
                <div className="module-grid-card-head"><strong><button aria-label={`Preview ${invoice.invoice_number || 'invoice'}`} className="invoice-number-link local-action-flow" onClick={() => handleAction('Preview', invoice)} type="button">{invoice.invoice_number || '--'}</button></strong><ActionMenu disabledItems={disabledActions(invoice)} itemRoutes={invoiceActionRoutes} items={isArchiveView ? archivedInvoiceMenuItems : menuItemsForInvoice(invoice)} onAction={(action, trigger) => handleAction(action, invoice, trigger)} /></div>
                <div className="module-grid-card-meta">
                  <span><b>Client</b>{invoice.client_name || invoice.client || '--'}</span><span><b>Case</b>{invoice.case_reference || '--'}</span><span><b>Date</b>{parseToDateValue(invoice.invoice_date)}</span><span><b>Due</b>{parseToDateValue(invoice.due_date)}</span>
                  <span><b>Total</b>{moneyFormat(invoice.total_amount)}</span><span><b>Paid</b>{moneyFormat(invoice.paid_amount)}</span><span><b>Balance</b>{moneyFormat(invoice.balance_amount)}</span><span><b>Status</b><Badge tone={statusTone[invoice.status] || 'neutral'}>{invoice.status || 'Draft'}</Badge></span>
                </div>
              </article>
            ))}
          </div>
        )}
        <div className="cases-table-footer">
          <span>Showing {(invoices.length ? ((page - 1) * INVOICE_PAGE_SIZE + 1) : 0)} to {Math.min(page * INVOICE_PAGE_SIZE, totalCount)} of {totalCount} invoices</span>
          <div className="cases-pagination" aria-label="Invoice list pages">
            <button
              aria-label="Previous page"
              disabled={page <= 1 || loading}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              type="button"
            >
              <ArrowLeft aria-hidden="true" size={15} />
            </button>
            {Array.from({ length: Math.min(totalPages, 5) }, (_, index) => index + 1).map((pageNumber) => (
              <button
                className={pageNumber === page ? 'is-active' : ''}
                key={pageNumber}
                onClick={() => setPage(pageNumber)}
                type="button"
              >
                {pageNumber}
              </button>
            ))}
            {totalPages > 5 && <span>...</span>}
            {totalPages > 5 && (
              <button onClick={() => setPage(totalPages)} type="button">
                {totalPages}
              </button>
            )}
            <button
              aria-label="Next page"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
              type="button"
            >
              <ArrowRight aria-hidden="true" size={15} />
            </button>
          </div>
        </div>
      </ContentCard>
      {pendingArchiveInvoice && (
        <div className="action-modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !actionLoading) closeArchiveDialog()
        }} role="presentation">
          <section aria-label="Confirm invoice archive" aria-modal="true" className="action-modal" role="dialog">
            <div className="action-modal-heading">
              <span className="action-modal-icon"><Archive size={21} /></span>
              <div>
                <strong>Archive invoice?</strong>
                <p>Archive {pendingArchiveInvoice.invoice_number || 'this invoice'}? It will move to Archived Invoices and can be restored later.</p>
                {Number(pendingArchiveInvoice.balance_amount || 0) > 0 && <p><strong>{moneyFormat(pendingArchiveInvoice.balance_amount)} remains unpaid.</strong> This amount will leave active receivables and outstanding reports.</p>}
              </div>
            </div>
            {Number(pendingArchiveInvoice.balance_amount || 0) > 0 && <label className="archive-reason-field"><span>Reason for archiving *</span><textarea onChange={(event) => setArchiveReason(event.target.value)} placeholder="Explain why this unpaid invoice is being archived" required value={archiveReason} /></label>}
            {archiveError && <p className="action-modal-error" role="alert">{archiveError}</p>}
            <div className="action-modal-actions">
              <button className="secondary-button" disabled={Boolean(actionLoading)} onClick={closeArchiveDialog} type="button">Cancel</button>
              <button className="primary-button" disabled={Boolean(actionLoading) || (Number(pendingArchiveInvoice.balance_amount || 0) > 0 && !archiveReason.trim())} onClick={confirmArchiveInvoice} type="button">{actionLoading ? 'Archiving...' : 'Archive'}</button>
            </div>
          </section>
        </div>
      )}
      {pendingVoidInvoice && <div className="action-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !actionLoading && setPendingVoidInvoice(null)} role="presentation"><section aria-label="Void invoice" aria-modal="true" className="action-modal" role="dialog"><div className="action-modal-heading"><span className="action-modal-icon"><Archive size={21} /></span><div><strong>Void invoice?</strong><p>Void {pendingVoidInvoice.invoice_number}? The invoice number remains reserved and the void is retained in reports and the audit trail.</p></div></div><label className="archive-reason-field"><span>Reason for voiding *</span><textarea autoFocus onChange={(event) => setVoidReason(event.target.value)} placeholder="Explain why this issued invoice is void" required value={voidReason} /></label>{archiveError && <p className="action-modal-error" role="alert">{archiveError}</p>}<div className="action-modal-actions"><button className="secondary-button" disabled={Boolean(actionLoading)} onClick={() => setPendingVoidInvoice(null)} type="button">Cancel</button><button className="primary-button" disabled={Boolean(actionLoading) || !voidReason.trim()} onClick={confirmVoidInvoice} type="button">{actionLoading ? 'Voiding...' : 'Void invoice'}</button></div></section></div>}
      {actionLoading && <p className="action-toast" role="status">Working...</p>}
      {notice && <p className="action-toast" key={notice.id} role="status">{notice.message}</p>}
      {paymentInvoiceId !== null && <RecordPaymentModal invoiceId={paymentInvoiceId} onClose={() => setPaymentInvoiceId(null)} onSuccess={showNotice} returnFocusElement={dialogReturnFocus} />}
      {paymentHistoryInvoice && <PaymentHistoryModal invoice={paymentHistoryInvoice} onClose={() => setPaymentHistoryInvoice(null)} onSuccess={showNotice} onViewInvoice={async (invoice) => {
        setPaymentHistoryInvoice(null)
        setActionLoading(invoice.id)
        try {
          setPreview(await fetchInvoicePreview(invoice.id))
        } catch (errorValue) {
          window.alert(errorValue.message || 'Unable to load invoice preview.')
        } finally {
          setActionLoading('')
        }
      }} returnFocusElement={dialogReturnFocus} />}
      {reminderInvoiceId !== null && <PaymentReminder invoiceId={reminderInvoiceId} onClose={() => setReminderInvoiceId(null)} onSuccess={showNotice} returnFocusElement={dialogReturnFocus} />}
      {reportOpen && <BillingReportModal onClose={() => setReportOpen(false)} onNotice={showNotice} returnFocusElement={dialogReturnFocus} />}
      {activityInvoice && <InvoiceActivityModal invoice={activityInvoice} onClose={() => setActivityInvoice(null)} onViewInvoice={(invoice) => { setActivityInvoice(null); navigate(`/billing/detail?invoiceId=${invoice.id}&readonly=1`) }} returnFocusElement={dialogReturnFocus} />}
      {preview && (
        <div className="action-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setPreview(null)} role="presentation">
          <section className="action-modal invoice-preview-modal" aria-label={`Invoice ${preview.invoice_number || ''} preview`} aria-modal="true" role="dialog">
            <header className="invoice-preview-header">
              <div className="invoice-preview-firm">
                {preview.invoice_settings?.chamber_logo && !brandLogoFailed && <img alt="Issuing firm logo" className="invoice-preview-logo" onError={() => setBrandLogoFailed(true)} src={preview.invoice_settings.chamber_logo} />}
                <div>
                  <strong>{preview.invoice_settings?.law_firm_name || preview.invoice_settings?.chamber_name || 'Legal World'}</strong>
                  <small>{preview.invoice_settings?.law_firm_email || 'Professional legal services'}</small>
                </div>
              </div>
              <div className="invoice-preview-title">
                <button aria-label="Close invoice preview" className="icon-button" onClick={() => setPreview(null)} type="button"><X size={18} /></button>
                <span>INVOICE</span>
                <strong>{preview.invoice_number || 'Draft invoice'}</strong>
              </div>
            </header>

            <div className="invoice-preview-content">
              <section className="invoice-preview-parties">
                <div>
                  <span className="invoice-preview-label">Billed to</span>
                  <strong>{preview.client_name || 'Client not selected'}</strong>
                  <small>{preview.case_reference ? `Matter: ${preview.case_reference}` : 'No matter linked'}</small>
                </div>
                <dl className="invoice-preview-dates">
                  <div><dt>Invoice date</dt><dd>{parseToDateValue(preview.invoice_date)}</dd></div>
                  <div><dt>Due date</dt><dd>{parseToDateValue(preview.due_date)}</dd></div>
                  <div><dt>Status</dt><dd><Badge tone={statusTone[preview.status] || 'neutral'}>{preview.status || 'Draft'}</Badge></dd></div>
                </dl>
              </section>

              <section className="invoice-preview-lines" aria-label="Invoice items">
                <div className="invoice-preview-line-head"><span>Description</span><span>Qty.</span><span>Rate</span><span>Amount</span></div>
                {preview.items?.length ? preview.items.map((item) => (
                  <div className="invoice-preview-line" key={item.id || `${item.description}-${item.unit_price}`}>
                    <strong>{item.description || 'Professional legal services'}</strong>
                    <span>{item.quantity || 0}</span>
                    <span>{moneyFormat(item.unit_price)}</span>
                    <strong>{moneyFormat(item.line_total)}</strong>
                  </div>
                )) : <p className="invoice-preview-empty">No line items have been added to this invoice.</p>}
              </section>

              <section className="invoice-preview-bottom">
                <div className="invoice-preview-notes">
                  {preview.notes && <div><span className="invoice-preview-label">Notes</span><p>{preview.notes}</p></div>}
                  {preview.terms && <div><span className="invoice-preview-label">Payment terms</span><p>{preview.terms}</p></div>}
                </div>
                <dl className="invoice-preview-totals">
                  <div><dt>Subtotal</dt><dd>{moneyFormat(preview.subtotal)}</dd></div>
                  {Number(preview.discount_amount || 0) > 0 && <div><dt>Discount</dt><dd>− {moneyFormat(preview.discount_amount)}</dd></div>}
                  {Number(preview.tax_amount || 0) > 0 && <div><dt>Tax {preview.tax_rate ? `(${preview.tax_rate}%)` : ''}</dt><dd>{moneyFormat(preview.tax_amount)}</dd></div>}
                  <div className="invoice-preview-grand-total"><dt>Total</dt><dd>{moneyFormat(preview.total_amount)}</dd></div>
                  <div><dt>Paid</dt><dd>{moneyFormat(preview.paid_amount)}</dd></div>
                  <div className="invoice-preview-balance"><dt>Balance due</dt><dd>{moneyFormat(preview.balance_amount)}</dd></div>
                </dl>
              </section>
              <section className="invoice-preview-history" aria-label="Invoice audit trail and payment history">
                <div>
                  <span className="invoice-preview-label">Payment history</span>
                  {preview.payments?.length ? preview.payments.map((payment) => (
                    <p key={payment.id || `${payment.payment_date}-${payment.amount}`}><strong>{moneyFormat(payment.amount)}</strong> · {payment.payment_method || 'Payment'} · {parseToDateValue(payment.payment_date)}{payment.reference_number ? ` · Ref. ${payment.reference_number}` : ''}</p>
                  )) : <p>No payments recorded.</p>}
                </div>
                <div>
                  <span className="invoice-preview-label">Audit trail</span>
                  {(preview.audit_logs || preview.activity || preview.history)?.length ? (preview.audit_logs || preview.activity || preview.history).slice(0, 5).map((entry, index) => (
                    <p key={entry.id || index}><strong>{entry.action || entry.event || 'Invoice updated'}</strong>{entry.created_at || entry.timestamp ? ` · ${parseToDateTimeValue(entry.created_at || entry.timestamp)}` : ''}{entry.actor_name || entry.user_name ? ` · ${entry.actor_name || entry.user_name}` : ''}</p>
                  )) : <p>Invoice creation, edits, reminders, and payments are retained in the audit trail.</p>}
                </div>
              </section>
            </div>
            <footer className="action-modal-actions invoice-preview-actions">
              <button className="secondary-button" onClick={() => setPreview(null)} type="button">Close</button>
              <button className="secondary-button" onClick={async () => { try { await printInvoice(preview.id) } catch (errorValue) { showNotice(errorValue.message || 'Unable to print invoice.') } }} type="button">Print</button>
              <button className="primary-button" onClick={() => { setPreview(null); navigate(`/billing/new?invoiceId=${preview.id}`) }} type="button">Edit Invoice</button>
            </footer>
          </section>
        </div>
      )}

    </section>
  )
}

export default Billing
