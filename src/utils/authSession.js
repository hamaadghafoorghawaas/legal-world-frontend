import { clearAccountSession } from '../data/workspaceAccess'

export const SESSION_EXPIRED_EVENT = 'legal-world:session-expired'

let installed = false
let handledToken = ''

const hasInvalidTokenCode = (payload) => (
  payload?.code === 'token_not_valid'
  || payload?.messages?.some?.((message) => message?.code === 'token_not_valid')
)

export function installAuthSessionInterceptor() {
  if (installed || typeof window === 'undefined') return
  installed = true

  const originalFetch = window.fetch.bind(window)
  window.fetch = async (...args) => {
    const requestToken = window.localStorage.getItem('access_token') || ''
    const response = await originalFetch(...args)

    if (!response.ok && requestToken && requestToken !== handledToken) {
      const payload = await response.clone().json().catch(() => null)
      const signedOut = payload?.code === 'session_revoked'
      if (signedOut || hasInvalidTokenCode(payload)) {
        handledToken = requestToken
        clearAccountSession()
        window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT, {
          detail: {
            message: signedOut
              ? 'You were signed out from another session. Please sign in again to continue.'
              : 'Your login session has expired. Please sign in again to continue.',
          },
        }))
      }
    }

    return response
  }
}
