import { baseUrl, isLoggedIn } from '../../@utils/constants'

const escapeHtml = (text) => String(text).replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char])

/** Copy text, with its formatting when the browser allows it. */
export async function copyAnswer(text, html) {
  if (html && navigator.clipboard?.write && window.ClipboardItem) {
    try {
      await navigator.clipboard.write([new window.ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([text], { type: 'text/plain' }),
      })])
      return
    } catch {
      // Fall through to plain text.
    }
  }
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text)
    return
  }
  const copyTarget = document.createElement('textarea')
  copyTarget.value = text
  copyTarget.setAttribute('readonly', '')
  copyTarget.style.cssText = 'position:fixed;opacity:0;pointer-events:none;'
  document.body.append(copyTarget)
  copyTarget.select()
  const copied = document.execCommand('copy')
  copyTarget.remove()
  if (!copied) throw new Error('Copy was blocked by this browser.')
}

/** `payload` is { message_id } for a stored draft, or { title, body }. */
export async function downloadWord(payload) {
  if (!isLoggedIn()) throw new Error('Please sign in to download this answer.')
  const response = await fetch(`${baseUrl}/lex-copilot/draft/docx/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${isLoggedIn()}` },
    body: JSON.stringify(payload),
  })
  if (!response.ok) {
    const detail = await response.json().catch(() => ({}))
    throw new Error(detail.detail || 'The Word document could not be created.')
  }
  const objectUrl = window.URL.createObjectURL(await response.blob())
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = /filename="?([^";]+)"?/i.exec(response.headers.get('Content-Disposition') || '')?.[1] || 'lex-ai-answer.docx'
  document.body.append(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(objectUrl)
}

/** Open the print dialog with only this answer on the page. */
export function printAnswer(title, html, { sources, tag }) {
  const frame = document.createElement('iframe')
  frame.title = 'Print'
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0;visibility:hidden;'
  frame.srcdoc = `<!doctype html><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>@page{margin:20mm}body{font:12pt/1.6 Georgia,'Noto Nastaliq Urdu',serif;color:#000}h1{font-size:17pt}h2,h3,h4{font-size:13pt}
table{width:100%;border-collapse:collapse}td,th{padding:6px;border:1px solid #999;text-align:start;vertical-align:top}footer{margin-top:24px;font-size:10pt}</style>
<h1 dir="auto">${escapeHtml(title)}</h1><div dir="auto">${html}</div>
<footer>${sources.length ? `<h2>Sources</h2>${sources.map((line) => `<p dir="auto">${escapeHtml(line)}</p>`).join('')}` : ''}${tag ? `<p>Lex AI answer: ${escapeHtml(tag)}</p>` : ''}</footer>`
  frame.onload = () => {
    frame.contentWindow.onafterprint = () => frame.remove()
    frame.contentWindow.focus()
    frame.contentWindow.print()
  }
  document.body.append(frame)
}
