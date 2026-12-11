// The Add Case draft is kept in this browser, one per signed-in user and
// workspace, so a draft never shows up for someone else on a shared computer.

const KEY_PREFIX = 'legal-world-case-draft'

function draftKey() {
  if (typeof window === 'undefined') return null
  let authPayload
  try {
    authPayload = JSON.parse(window.localStorage.getItem('user_data') || 'null')
  } catch {
    authPayload = null
  }
  const user = authPayload?.user || authPayload
  const workspace = authPayload?.workspace || user?.workspace
  const userKey = user?.id || user?.email
  if (!userKey) return null
  return `${KEY_PREFIX}:${workspace?.workspace_id || authPayload?.workspace_id || 'default'}:${userKey}`
}

export function loadCaseDraft() {
  const key = draftKey()
  if (!key) return null
  try {
    const draft = JSON.parse(window.localStorage.getItem(key) || 'null')
    return draft?.values ? draft : null
  } catch {
    return null
  }
}

export function saveCaseDraft(values) {
  const key = draftKey()
  if (!key) throw new Error('Sign in again to save a draft.')
  const draft = { values, savedAt: new Date().toISOString() }
  window.localStorage.setItem(key, JSON.stringify(draft))
  return draft
}

export function clearCaseDraft() {
  const key = draftKey()
  if (key) window.localStorage.removeItem(key)
}
