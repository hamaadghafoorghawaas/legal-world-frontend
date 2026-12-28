/** The Library's tabs, filters and small helpers shared by its parts. */

export const TABS = [['all', 'Search All'], ['statutes', 'Statutes'], ['judgments', 'Judgments'], ['drafts', 'Legal Drafts']]

export const GROUP_ICONS = { statutes: 'menu_book', judgments: 'gavel', drafts: 'edit_document' }

/** Each filter: its name in the URL, the server's name, its list in the facets, and the "all" label. */
const PRACTICE = { key: 'area', param: 'practice_area', facet: 'practice_areas', label: 'Practice area', all: 'All practice areas' }
const YEAR = { key: 'year', param: 'record_year', facet: 'years', label: 'Year', all: 'All years' }
export const FILTERS = {
  all: [],
  statutes: [{ key: 'province', param: 'province', facet: 'provinces', label: 'Province', all: 'All provinces / federal' }, PRACTICE, YEAR],
  judgments: [{ key: 'court', param: 'court_id', facet: 'courts', label: 'Court', all: 'All courts' }, PRACTICE, YEAR],
  drafts: [PRACTICE, { key: 'kind', param: 'document_type', facet: 'document_types', label: 'Document type', all: 'All document types' }],
}

export const SORTS = [
  ['title', 'Title: A–Z'], ['title_desc', 'Title: Z–A'], ['year_desc', 'Newest year'], ['year_asc', 'Oldest year'], ['newest', 'Recently added'],
]

export const SEARCH_HINTS = {
  all: 'Search title, citation or section (e.g. 497 CrPC)…',
  statutes: 'Search statutes by title, section or words…',
  judgments: 'Search judgments by party, citation or court…',
  drafts: 'Search legal drafts by title or words…',
}

/** Links shared before the tabs existed carried a record type. */
export const tabForType = (type) => {
  if (!type) return ''
  if (type === 'judgment' || type === 'tribunal_decision') return 'judgments'
  return type === 'drafting_template' ? 'drafts' : 'statutes'
}

const extension = (name) => /\.([a-z0-9]{2,5})$/i.exec(name || '')?.[1].toLowerCase() || ''

/** Only these open in the browser; the server sends anything else as a download. */
export const canView = (record) => record.has_file && ['pdf', 'png', 'jpg', 'jpeg'].includes(extension(record.file_name) || 'pdf')
export const viewLabel = (record) => (['png', 'jpg', 'jpeg'].includes(extension(record.file_name)) ? 'View image' : 'View PDF')

/** A file name a lawyer will recognise later: the record's title, not the upload's. */
export function niceFileName(record) {
  // eslint-disable-next-line no-control-regex
  const title = String(record.title || 'Document').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 170)
  return `${title || 'Document'}.${extension(record.file_name) || 'pdf'}`
}

export const metaLine = (record) => (record.court
  ? [record.court, record.case_number || record.citation, record.year]
  : [record.group === 'drafts' ? record.document_type : record.province || record.jurisdiction, record.citation || record.document_number, record.source_name]
).filter(Boolean).join(' · ')

export const lexPromptFor = (record) => {
  const name = [record.title, record.citation].filter(Boolean).join(', ')
  return record.group === 'judgments'
    ? `Summarise the facts, issues and decision in ${name}.`
    : `Explain the key provisions of ${name}.`
}

/** http(s) only: the address is typed in by an admin. */
export const sourceLink = (record) => (/^https?:\/\//i.test(record.source_url || '') ? record.source_url : '')
