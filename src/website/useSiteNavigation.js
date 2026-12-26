import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { trackEvent } from '../utils/analytics'

// The design uses plain links; hand the internal ones to react-router so the page does not reload.
export default function useSiteNavigation() {
  const navigate = useNavigate()
  const { pathname, hash, key } = useLocation()

  useEffect(() => {
    const onClick = (e) => {
      const link = e.target.closest('.lw-site a[href^="/"]')
      if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      e.preventDefault()
      const href = link.getAttribute('href')
      if (href === '/login') trackEvent('sign_in_click', { source: 'website' })
      if (href.startsWith('/signup/')) trackEvent('sign_up_click', { source: 'website', account_type: href.split('/').pop() })
      navigate(href)
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [navigate])

  // Show the linked section, or the top. The short delay lets the app restore its own scroll first.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const target = hash && document.getElementById(hash.slice(1))
      if (target) target.scrollIntoView({ behavior: 'instant' })
      else window.scrollTo({ top: 0, behavior: 'instant' })
    }, 60)
    return () => window.clearTimeout(timer)
  }, [pathname, hash, key])

  return pathname.replace(/(.)\/$/, '$1')
}
