import { useEffect, useState } from 'react'
import { isLoggedIn } from '../../@utils/constants'

/** The logo and signature are private: the picture is fetched with the user's session. */
export default function usePicture(value, isPrivate) {
  const [loaded, setLoaded] = useState({ from: '', url: '' })
  const saved = isPrivate && typeof value === 'string' ? value : ''
  useEffect(() => {
    if (!saved) return undefined
    let url = ''
    let active = true
    fetch(saved.split('#')[0], { cache: 'no-store', headers: { Authorization: `Bearer ${isLoggedIn()}` } })
      .then((response) => (response.ok ? response.blob() : null))
      .then((blob) => { if (blob && active) { url = URL.createObjectURL(blob); setLoaded({ from: saved, url }) } })
      .catch(() => {})
    return () => { active = false; if (url) URL.revokeObjectURL(url) }
  }, [saved])
  if (saved) return loaded.from === saved ? loaded.url : ''
  return value?.url || value || ''
}
