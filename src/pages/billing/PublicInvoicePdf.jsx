import { AlertTriangle, Download, FileText, Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { fetchPublicInvoice, PUBLIC_INVOICE_ERROR } from '../../services/publicInvoiceService'
import { generateInvoicePdf } from './invoicePdf'

function PublicInvoicePdf() {
  const { token = '' } = useParams()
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
      if (!token) {
        setError(PUBLIC_INVOICE_ERROR)
        return
      }
      try {
        const invoice = await fetchPublicInvoice(token)
        const nextFilename = `${invoice.invoice_number || 'invoice'}.pdf`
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
  }, [token])

  return (
    <section className="public-invoice-pdf-page" style={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column', width: '100%', height: '100dvh', minHeight: 0, overflow: 'hidden' }}>
      <header className="public-invoice-pdf-header" style={{ flex: '0 0 auto' }}>
        <div><FileText size={22} /><span><strong>Invoice PDF</strong><small>Secure invoice access provided by Legal World</small></span></div>
        {pdfUrl && <a className="primary-button" download={filename} href={pdfUrl}><Download size={16} />Download PDF</a>}
      </header>
      {!pdfUrl && !error && <div className="public-invoice-pdf-state"><Loader2 className="is-spinning" size={28} /><strong>Preparing your invoice PDF…</strong><span>This uses the same invoice design as the Legal World billing workspace.</span></div>}
      {error && <div className="public-invoice-pdf-state is-error"><AlertTriangle size={28} /><strong>Invoice unavailable</strong><span>{error}</span></div>}
      {pdfUrl && (
        <div style={{ position: 'relative', flex: '1 1 0', width: '100%', minHeight: 0, overflow: 'hidden' }}>
          <iframe
            className="public-invoice-pdf-frame"
            src={pdfUrl}
            style={{ position: 'absolute', inset: 0, display: 'block', width: '100%', height: '100%', minHeight: 0, border: 0 }}
            title={`Invoice ${filename}`}
          />
        </div>
      )}
    </section>
  )
}

export default PublicInvoicePdf
