import { fetchBriefcaseFiles, fetchBriefcaseFolders, fetchBriefcaseFolderTypes, updateBriefcaseFile } from '../../services/briefcaseService'
import { formatDate } from '../../utils/datePreferences'

export const FOLDER_TYPES = ['Evidence', 'Court Orders', 'Contracts', 'Client Documents', 'KYC', 'Templates', 'General']
export const LABEL_COLORS = ['Purple', 'Blue', 'Green', 'Orange', 'Red']
export const PAGE_SIZES = [10, 25, 50, 100]

export const asList = (data) => (Array.isArray(data) ? data : data?.results || [])
export const loadFolders = (params) => fetchBriefcaseFolders(params).then(asList)
export const loadFiles = (params) => fetchBriefcaseFiles(params).then(asList)
export const loadFolderTypes = () => fetchBriefcaseFolderTypes().then(asList)

/* ---------- Folders ---------- */

// Older folders carry a few earlier names, or none at all.
const OLD_TYPES = { Orders: 'Court Orders', 'Client KYC': 'KYC' }
export const folderType = (folder) => OLD_TYPES[folder?.folder_type] || folder?.folder_type || 'General'

/** Folders in tree order, each with its "depth". A folder whose parent is not in the list counts as top level. */
export function folderTree(folders) {
  const known = new Set(folders.map((folder) => String(folder.id)))
  const children = new Map()
  for (const folder of folders) {
    const parent = folder.parent_id && known.has(String(folder.parent_id)) ? String(folder.parent_id) : ''
    children.set(parent, [...(children.get(parent) || []), folder])
  }
  const walk = (parent, depth) => (children.get(parent) || []).flatMap((folder) => [{ ...folder, depth }, ...walk(String(folder.id), depth + 1)])
  return walk('', 0)
}

/** The folder itself and everything inside it: the places it cannot be moved to. */
export function folderAndInside(folders, id) {
  const inside = new Set([String(id)])
  for (const folder of folderTree(folders)) if (inside.has(String(folder.parent_id))) inside.add(String(folder.id))
  return inside
}

const SORTS = {
  '-updated_at': ['Newest', (a, b) => new Date(b.updated_at) - new Date(a.updated_at)],
  updated_at: ['Oldest', (a, b) => new Date(a.updated_at) - new Date(b.updated_at)],
  name: ['Name A–Z', (a, b) => nameOf(a).localeCompare(nameOf(b), undefined, { numeric: true, sensitivity: 'base' })],
  '-name': ['Name Z–A', (a, b) => nameOf(b).localeCompare(nameOf(a), undefined, { numeric: true, sensitivity: 'base' })],
  '-size_bytes': ['Largest', (a, b) => (b.size_bytes || 0) - (a.size_bytes || 0)],
  size_bytes: ['Smallest', (a, b) => (a.size_bytes || 0) - (b.size_bytes || 0)],
}
const nameOf = (item) => String(item.original_name || item.name || '')
export const SORT_OPTIONS = Object.entries(SORTS).map(([key, [label]]) => [key, `Sort: ${label}`])
/** Pinned folders always stay on top. */
export const sorted = (items, sort) => [...items].sort((a, b) => Number(Boolean(b.is_pinned)) - Number(Boolean(a.is_pinned)) || SORTS[sort][1](a, b))

/* ---------- Who can open it, and what Lex AI has read ---------- */

export function accessOf(item) {
  if (!item?.share_with_client_portal) return { key: 'private', icon: 'lock', label: 'Private', help: 'Only your workspace can open it.' }
  if (item.share_expires_at && new Date(item.share_expires_at) < new Date()) return { key: 'expired', icon: 'link_off', label: 'Link expired', help: 'The client link no longer opens. Share it again to make a new one.' }
  const until = item.share_expires_at ? ` until ${formatDate(item.share_expires_at)}` : ''
  return { key: 'shared', icon: 'public', label: 'Client link', help: `Anyone with the client link can open it${until}.` }
}

const FOLDER_AI = {
  'AI ready': ['low', 'check_circle', 'Indexed'],
  Processing: ['new', 'sync', 'Indexing'],
  'Partly ready': ['medium', 'data_usage', 'Partly indexed'],
  'Needs attention': ['high', 'error', 'Failed'],
  'AI off': ['', 'block', 'Not indexed'],
  Empty: ['', 'folder', 'Empty'],
}
export function folderAi(folder) {
  const [tone, icon, label] = FOLDER_AI[folder.status_label] || FOLDER_AI.Empty
  return { tone, icon, label, help: folder.status_help }
}

const FILE_AI = {
  Completed: ['low', 'check_circle', 'Indexed', 'Lex AI has read this file and can cite it in answers.'],
  Pending: ['medium', 'schedule', 'Pending', 'Lex AI is still reading this file.'],
  Failed: ['high', 'error', 'Failed', 'Lex AI could not read this file. Retry, or upload a new version.'],
  'Not requested': ['', 'block', 'Not indexed', 'Indexing is off for this file. Lex AI will not search it.'],
}
export const AI_FILTERS = Object.entries(FILE_AI).map(([key, [, , label]]) => [key, label])
export const aiKey = (file) => (FILE_AI[file.ai_processing_status] ? file.ai_processing_status : 'Not requested')
export function fileAi(file) {
  const [tone, icon, label, help] = FILE_AI[aiKey(file)]
  return { tone, icon, label, help }
}

/** The server reads a file again only when one of its AI options is switched on, so a retry turns it off first. */
export async function indexFile(file) {
  const option = file.create_ai_summary || !file.extract_dates_and_parties ? 'create_ai_summary' : 'extract_dates_and_parties'
  if (file[option]) await updateBriefcaseFile(file.id, { [option]: false })
  return updateBriefcaseFile(file.id, { [option]: true })
}

/* ---------- Files ---------- */

export const extensionOf = (name) => {
  const text = String(name || '').trim()
  const dot = text.lastIndexOf('.')
  return dot > 0 ? text.slice(dot).toLowerCase() : ''
}
const KINDS = [
  [/^\.pdf$/, 'PDF', 'picture_as_pdf'],
  [/^\.docx?$/, 'Word', 'description'],
  [/^\.(xlsx?|csv)$/, 'Excel', 'table_chart'],
  [/^\.(png|jpe?g|gif|webp)$/, 'Image', 'image'],
  [/^\.txt$/, 'Text', 'article'],
]
export function fileKind(name) {
  const [, label, icon] = KINDS.find(([test]) => test.test(extensionOf(name))) || [null, 'File', 'description']
  return { label, icon }
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return
  } catch { /* Not allowed on this address: use the older way below. */ }
  const area = document.createElement('textarea')
  area.value = text
  area.style.position = 'fixed'
  area.style.opacity = '0'
  document.body.appendChild(area)
  area.select()
  const copied = document.execCommand('copy')
  area.remove()
  if (!copied) throw new Error('The link could not be copied. Select it and copy it yourself.')
}

/** Lex AI opens with the file attached. */
export const lexState = (file) => ({ state: { briefcaseAttachment: { id: file.id, name: file.original_name, type: file.mime_type || file.content_type || '' } } })
