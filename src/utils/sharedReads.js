// Parts of a page often ask for the same thing at the same moment: the menu, the
// page frame and the page itself all load the account, and in development
// React's StrictMode runs every effect twice. Such reads share one request.

const SHARE_FOR_MS = 1000
const running = new Map()

/** After something was saved, the next read must come from the server. */
export const forgetSharedReads = () => running.clear()

function keyOf(input, init = {}) {
  // Reads that can be cancelled, or that ask for a fresh copy, stay on their own.
  if (typeof input !== 'string' || init.signal || init.cache || !input.includes('/api/')) return ''
  const headers = [...new Headers(init.headers)].filter(([name]) => name !== 'content-type')
  return JSON.stringify([input, init.credentials, headers])
}

/** Wraps fetch so that the same read, started again while the first is still running, is sent once. */
export function shareReads(send) {
  return async (input, init) => {
    const method = String(init?.method || (input instanceof Request ? input.method : 'GET')).toUpperCase()
    if (method !== 'GET') {
      try { return await send(input, init) } finally { forgetSharedReads() }
    }
    const key = keyOf(input, init)
    if (!key) return send(input, init)
    let read = running.get(key)
    if (!read || Date.now() - read.at > SHARE_FOR_MS) {
      read = { at: Date.now(), response: send(input, init) }
      running.set(key, read)
      const done = () => { if (running.get(key) === read) running.delete(key) }
      read.response.then(done, done)
    }
    // A response can be read only once, so everyone gets a copy.
    return (await read.response).clone()
  }
}
