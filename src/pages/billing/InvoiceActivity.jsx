import { useEffect, useState } from 'react'
import { BILLING_UPDATED_EVENT, exportInvoiceReportCsv, fetchInvoiceActivityPdfData, getInvoiceActivity, getInvoiceReminderActivity } from '../../services/billingService'
import { formatDateTime } from '../../utils/datePreferences'
import { joinDots, shortDate, useLoad } from '../clients/clientData'
import { MoreMenu, Panel, Timeline } from '../clients/ClientParts'
import { nameOf } from './billingData'
import { invoiceActivityCsvRows, reminderHistoryLabel, reminderRulesSummary } from './invoiceActivityCsv'
import { generateInvoiceActivityPdf } from './invoiceActivityPdf'

const ICONS = { created: 'receipt_long', sent: 'send', viewed: 'visibility', edited: 'edit', status_changed: 'sync', payment_recorded: 'payments', archived: 'archive', restored: 'unarchive', voided: 'block' }
const FEW = 5
const sentence = (text) => { const words = String(text || ''); return words.charAt(0).toUpperCase() + words.slice(1) }

/** What happened to the invoice, its reminder emails included, newest first. */
function InvoiceActivity({ invoice, onError }) {
  const [all, setAll] = useState(false)
  const load = useLoad(() => Promise.all([getInvoiceActivity(invoice.id), getInvoiceReminderActivity(invoice.id, { limit: 50 })]))
  const { reload } = load
  useEffect(() => {
    const update = (event) => { if (!event.detail?.invoiceId || String(event.detail.invoiceId) === String(invoice.id)) reload() }
    window.addEventListener(BILLING_UPDATED_EVENT, update)
    return () => window.removeEventListener(BILLING_UPDATED_EVENT, update)
  }, [invoice.id, reload])

  const [activity, reminders] = load.data || []
  const emails = new Map((reminders?.emails?.results || []).map((email) => [email.id, email]))
  const items = [
    ...(activity?.events || []).map((event) => ({ key: `e${event.id}`, at: event.timestamp || event.created_at, icon: ICONS[event.type] || 'history', title: event.title, body: event.description, by: event.actor })),
    ...(reminders?.history?.results || []).map((item) => ({
      key: `r${item.id}`, at: item.attempted_at, icon: 'notifications', title: `Reminder · ${reminderHistoryLabel(item)}`, alert: item.status === 'failed',
      body: joinDots(sentence(item.status === 'sent' ? 'accepted by the mail server' : item.status), emails.get(item.id)?.recipient, item.reason),
    })),
  ].sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0))
  const planned = reminders?.rules?.enabled ? (reminders.planned_sequence || []).filter((item) => item.status === 'upcoming') : []

  const file = (make) => async () => {
    try { await make(await fetchInvoiceActivityPdfData(invoice.id)) } catch (error) { onError(error.message || 'The activity could not be downloaded. Try again.') }
  }
  return (
    <Panel
      action={<MoreMenu items={[
        { label: 'Download PDF', icon: 'picture_as_pdf', onClick: file(generateInvoiceActivityPdf) },
        { label: 'Download CSV', icon: 'table_chart', onClick: file((data) => exportInvoiceReportCsv(`${nameOf(invoice)}-activity.csv`, invoiceActivityCsvRows(data))) },
      ]} label="Download the activity" />}
      detail={reminders && joinDots(reminderRulesSummary(reminders.rules).replace('rules: ', 'reminders: ').replace('Enabled', 'on').replace('Disabled', 'off'), planned[0] && `next ${shortDate(planned[0].date)}`)}
      empty={!items.length && <p>Nothing recorded yet.</p>} load={load} title="Activity"
    >
      <Timeline items={(all ? items : items.slice(0, FEW)).map((item) => ({ ...item, meta: joinDots(item.at ? formatDateTime(item.at) : 'Time not recorded', item.by) }))} />
      {items.length > FEW && <button className="lw-link bl-foot" onClick={() => setAll(!all)} type="button">{all ? 'Show less' : `Show all ${items.length}`}</button>}
    </Panel>
  )
}

export default InvoiceActivity
