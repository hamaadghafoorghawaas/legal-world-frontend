import { AlertTriangle, Download, FileText, Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { fetchLegacyPublicInvoice, fetchPublicInvoice, PUBLIC_INVOICE_ERROR } from '../../services/publicInvoiceService'
import { generateInvoicePdf } from './invoicePdf'

function PublicInvoicePdf() {
  const { token = '' } = useParams()
  const [searchParams] = useSearchParams()
  const legacyInvoiceId = searchParams.get('invoiceId') || ''
  const legacyAccessToken = searchParams.get('access') || ''
  const [pdfUrl, setPdfUrl] = useState('')
  const [filename, setFilename] = useState('invoice.pdf')
  const [error, setError] = useState('')

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Invoice | Legal World'

    const applyMeta = (name, content) => {
      let element = document.head.querySelector(`meta[name="${name}"]`)
      const existed = Boolean(element)
      const previousContent = element?.getAttribute('content')
      if (!element) {
        element = document.createElement('meta')
        element.setAttribute('name', name)
        document.head.appendChild(element)
      }
      element.setAttribute('content', content)
      return () => {
        if (!existed) element.remove()
        else if (previousContent === null) element.removeAttribute('content')
        else element.setAttribute('content', previousContent)
      }
    }

    const restoreRobots = applyMeta('robots', 'noindex, nofollow')
    const restoreReferrer = applyMeta('referrer', 'no-referrer')
    return () => {
      document.title = previousTitle
      restoreRobots()
      restoreReferrer()
    }
  }, [])

  useEffect(() => {
    let active = true
    let objectUrl = ''

    const openInvoice = async () => {
      const hasLegacyLink = Boolean(legacyInvoiceId && legacyAccessToken)
      if (!token && !hasLegacyLink) {
        setError(PUBLIC_INVOICE_ERROR)
        return
      }
      try {
        const invoice = token
          ? await fetchPublicInvoice(token)
          : await fetchLegacyPublicInvoice(legacyInvoiceId, legacyAccessToken)
        const nextFilename = `${invoice.invoice_number || invoice.download_payload?.invoice_number || 'invoice'}.pdf`
        const blob = await generateInvoicePdf(invoice, nextFilename, { output: 'blob', publicAccess: true })
        if (!active) return
        objectUrl = URL.createObjectURL(blob)
        setFilename(nextFilename)
        setPdfUrl(objectUrl)
      } catch {
        if (active) setError(PUBLIC_INVOICE_ERROR)
      }
    }

    openInvoice()
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [legacyAccessToken, legacyInvoiceId, token])

  return (
    <section className="public-invoice-pdf-page" style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100dvh', minHeight: '100dvh', margin: 0, padding: 0 }}>
      <header className="public-invoice-pdf-header" style={{ flexShrink: 0 }}>
        <div><FileText size={22} /><span><strong>Invoice PDF</strong><small>Secure invoice access provided by Legal World</small></span></div>
        {pdfUrl && <a className="primary-button" download={filename} href={pdfUrl}><Download size={16} />Download PDF</a>}
      </header>
      {!pdfUrl && !error && <div className="public-invoice-pdf-state"><Loader2 className="is-spinning" size={28} /><strong>Preparing your invoice PDF…</strong><span>This uses the same invoice design as the Legal World billing workspace.</span></div>}
      {error && <div className="public-invoice-pdf-state is-error"><AlertTriangle size={28} /><strong>Invoice unavailable</strong><span>{error}</span></div>}
      {pdfUrl && (
        <iframe
          className="public-invoice-pdf-frame"
          src={pdfUrl}
          style={{ display: 'block', flex: '1 1 0', width: '100%', minHeight: 0, border: 0 }}
          title={`Invoice ${filename}`}
        />
      )}
    </section>
  )
}

export default PublicInvoicePdf
