// Form drafts are kept in this browser, one per signed-in user and workspace,
// so a draft never shows up for someone else on a shared computer.

function draftStore(prefix) {
  const draftKey = () => {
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
    return `${prefix}:${workspace?.workspace_id || authPayload?.workspace_id || 'default'}:${userKey}`
  }
  return {
    load() {
      const key = draftKey()
      if (!key) return null
      try {
        const draft = JSON.parse(window.localStorage.getItem(key) || 'null')
        return draft?.values ? draft : null
      } catch {
        return null
      }
    },
    save(values) {
      const key = draftKey()
      if (!key) throw new Error('Sign in again to save a draft.')
      const draft = { values, savedAt: new Date().toISOString() }
      window.localStorage.setItem(key, JSON.stringify(draft))
      return draft
    },
    clear() {
      const key = draftKey()
      if (key) window.localStorage.removeItem(key)
    },
  }
}

export const { load: loadCaseDraft, save: saveCaseDraft, clear: clearCaseDraft } = draftStore('legal-world-case-draft')
export const folderDraft = draftStore('legal-world-folder-draft')
export const uploadDraft = draftStore('legal-world-upload-draft')
export const invoiceDraft = draftStore('legal-world-invoice-draft')
export const hearingDraft = draftStore('legal-world-hearing-draft')
export const taskDraft = draftStore('legal-world-task-draft')
export const feedbackDraft = draftStore('legal-world-feedback-draft')
