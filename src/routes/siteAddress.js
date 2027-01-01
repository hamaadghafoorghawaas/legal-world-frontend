// Addresses anyone can open without signing in, and the one address each public page lives at.
const pages = new Set([
  '/', '/home', '/website', '/product', '/solutions', '/pricing', '/blog', '/watch-guides',
  '/login', '/verify-otp', '/signup/individual', '/signup/law-firm', '/super-admin/login',
])

// Older addresses that showed the same page as another one.
const moved = {
  '/home': '/',
  '/website': '/',
  '/website/features': '/product',
  '/website/security': '/product',
  '/website/ask-lex-ai': '/product#ai',
  '/website/individual-lawyers': '/solutions#individual',
  '/website/law-firms': '/solutions#firms',
}

export function isSitePath(pathname) {
  return pages.has(pathname) || /^\/(blog|watch-guides|website)\//.test(pathname)
}

/** The address to redirect to, or null when this one is already right (or is not a public page). */
export function siteRedirect({ pathname, search, hash }) {
  const clean = pathname.replace(/\/+$/, '').toLowerCase() || '/'
  if (!isSitePath(clean)) return null
  const [target, section] = (moved[clean] || clean.replace(/^\/website\/(blog|watch-guides)(?=\/|$)/, '/$1')).split('#')
  return target === pathname ? null : { pathname: target, search, hash: section ? `#${section}` : hash }
}
