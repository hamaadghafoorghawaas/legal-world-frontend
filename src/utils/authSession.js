import { clearAccountSession } from '../data/workspaceAccess'
import { shareReads } from './sharedReads'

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
  window.fetch = shareReads(async (...args) => {
    const requestToken = window.localStorage.getItem('access_token') || ''
    const response = await originalFetch(...args)

    const requestUrl = args[0] instanceof Request ? args[0].url : String(args[0] || '')
    const isApiRequest = (() => {
      try { return new URL(requestUrl, window.location.origin).pathname.includes('/api/') } catch { return false }
    })()
    const isAuthRequest = /\/api\/account\/(?:login|signup|register|password|otp)/.test(requestUrl)

    // A protected API 401 is never a usable workspace state. Clear stale
    // tokens and let App redirect before placeholder navigation can render.
    if (response.status === 401 && requestToken && requestToken !== handledToken && isApiRequest && !isAuthRequest) {
      const payload = await response.clone().json().catch(() => null)
      const signedOut = payload?.code === 'session_revoked'
      handledToken = requestToken
      clearAccountSession()
      window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT, {
        detail: {
          message: signedOut
            ? 'You were signed out from another session. Please sign in again to continue.'
            : hasInvalidTokenCode(payload)
              ? 'Your login session has expired. Please sign in again to continue.'
              : 'Your session has ended. Please sign in again to continue.',
        },
      }))
    }

    return response
  })
}
