import { getDatePreferences } from '../../utils/datePreferences'
import { formatPakistanDate, pakistanDateKey, pakistanToday } from '../../utils/pakistanTime'

// What the Ask Lex AI page reads out of a stored message.

/**
 * The four starting points, each with the prompt it writes into the composer.
 * A card only fills the prompt box and focuses it: it never sends on its own,
 * so the lawyer still edits the question before asking it.
 */
export const lexModes = [
  { title: 'Legal Research', icon: 'travel_explore', prompt: 'Research for me: ', detail: 'Find statutes, case law and procedure with cited sources.' },
  { title: 'Drafting', icon: 'edit_document', prompt: 'Draft for me: ', detail: 'Draft notices, petitions, agreements and letters.' },
  { title: 'Document Review', icon: 'fact_check', prompt: 'Review this document and list the risks and key clauses: ', detail: 'Upload a contract or order to get a summary, risks and key clauses.' },
  { title: 'Legal Strategy', icon: 'lightbulb', prompt: 'These are the facts of my case. Give me the arguments, defences and strategy: ', detail: 'Weigh options, arguments and next steps for a matter.' },
]

/** A turn where the model returned nothing: an error, not an answer. */
export const isFailedTurn = (message) => message?.metadata?.status === 'model_unavailable'

/** A draft is exported exactly as stored, under its template's own title. */
export const isDraftMessage = (message) => Boolean(
  message?.metadata?.selected_template
  || message?.metadata?.intent === 'legal_drafting'
  || message?.metadata?.mode === 'draft',
)

export const sourcesOf = (message) => (Array.isArray(message?.metadata?.sources) ? message.metadata.sources : [])

/**
 * The tag beside the answer's name. It comes from the stored status, not from
 * the answer text, so an answer written months ago reads the same as a new
 * one. A greeting is not an answer and gets nothing.
 */
export function answerTag(message) {
  if (sourcesOf(message).length) return { tone: 'verified', icon: 'check_circle', label: 'Database-verified' }
  const status = message?.metadata?.status
  if (status === 'general_knowledge') return { tone: 'general', icon: 'info', label: 'General knowledge' }
  if (status === 'no_verified_evidence') return { tone: 'general', icon: 'info', label: 'No verified source' }
  return null
}

/** The sentence shown with an answer the database did not back, or "". */
export function unverifiedNotice(message) {
  const status = message?.metadata?.status || ''
  if (status === 'general_knowledge') {
    return 'General knowledge: not checked against the Legal World database. Verify every section number and citation before you rely on it.'
  }
  if (status === 'no_verified_evidence') {
    return 'No verified material in the Legal World database matched this question.'
  }
  return ''
}

/**
 * Every version of an answer, oldest first, with the live one last.
 * Regeneration keeps the answer it replaced, so the lawyer can see that the
 * same question produced different legal advice.
 */
export function messageVersions(message) {
  const previous = Array.isArray(message.metadata?.previous_versions) ? message.metadata.previous_versions : []
  return [
    ...previous.map((item) => ({ text: item.text || '', metadata: item.metadata || {} })),
    { text: message.token || message.data || '', metadata: message.metadata || {} },
  ]
}

export const citatorFlagsOf = (message) => sourcesOf(message).flatMap((source, index) => (
  (Array.isArray(source.citator_flags) ? source.citator_flags : [])
    .map((flag) => ({ ...flag, marker: source.marker || `S${index + 1}` }))
))

export function modeLabel(message) {
  const mode = `${message?.metadata?.mode || ''} ${message?.metadata?.intent || ''}`.toLowerCase()
  if (/draft/.test(mode)) return 'Drafting'
  if (/review|document/.test(mode)) return 'Document Review'
  if (/strateg/.test(mode)) return 'Legal Strategy'
  if (/research/.test(mode)) return 'Legal Research'
  return ''
}

const CASE_CONTEXT_START = 'Use the following case context when answering. Do not invent missing facts.\n'

export function withCaseContext(question, item) {
  if (!item) return question
  const facts = [
    `Case: ${item.name || item.case_title || `Case ${item.id}`}`,
    (item.case_no || item.case_number) && `Case number: ${item.case_no || item.case_number}`,
    (item.client_name || item.client_display_name) && `Client: ${item.client_name || item.client_display_name}`,
    item.court && `Court: ${item.court}`,
    item.status && `Status: ${item.status}`,
  ].filter(Boolean).join('\n')
  return `${CASE_CONTEXT_START}${facts}\n\nQuestion: ${question}`
}

/** The question as the lawyer typed it, and the case it was asked about. */
export function readQuestion(message) {
  const text = message?.token || message?.data || ''
  const split = text.indexOf('\n\nQuestion: ')
  if (!text.startsWith(CASE_CONTEXT_START) || split < 0) return { text, caseName: '' }
  return {
    text: text.slice(split + '\n\nQuestion: '.length),
    caseName: /^Case: (.+)$/m.exec(text.slice(0, split))?.[1] || '',
  }
}

export const sourceDetail = (source) => [
  source.citation || source.provision || source.case_number,
  source.record_type && String(source.record_type).replaceAll('_', ' '),
].filter(Boolean).join(' · ')

/** The sources list and the tag, as the plain lines an export ends with. */
export function exportNotes(message) {
  const sources = sourcesOf(message).map((source, index) => (
    [`[${source.marker || `S${index + 1}`}] ${source.title || 'Legal record'}`, sourceDetail(source)].filter(Boolean).join(' — ')
  ))
  return { sources, tag: answerTag(message)?.label || '' }
}

const followUps = {
  Drafting: ['Make this draft shorter', 'List the facts still missing from this draft', 'Translate this draft to Urdu'],
  'Document Review': ['Suggest safer wording for the risky clauses', 'List the dates and deadlines in this document', 'Translate this answer to Urdu'],
}
export const followUpsFor = (message) => followUps[modeLabel(message)]
  || ['Show the exact statutory text', 'List case law on this point', 'What are the arguments against this?', 'Translate this answer to Urdu']

/** "Today · 10:42 AM", "Yesterday · 4:30 PM", or the date. */
export function chatTime(value) {
  const date = new Date(value)
  if (!value || Number.isNaN(date.getTime())) return ''
  const today = pakistanToday()
  const day = pakistanDateKey(date)
  const yesterday = pakistanDateKey(new Date(new Date(`${today}T12:00:00+05:00`).getTime() - 86_400_000))
  const clock = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: getDatePreferences().timezone })
  if (day === today) return `Today · ${clock}`
  return day === yesterday ? `Yesterday · ${clock}` : formatPakistanDate(date)
}
