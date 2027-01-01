import { useEffect, useRef, useState } from 'react'
import { links } from '../content'
import { BrandIcon } from './BrandIcon'

const STEPS = [0, 1 / 3, 2 / 3, 1]

// True when a link, button or field sits under the box the chat button occupies.
function coversControl(fab) {
  const { left, top, width, height } = fab.getBoundingClientRect()
  return STEPS.some((x) => STEPS.some((y) => document
    .elementsFromPoint(left + x * (width - 1), top + y * (height - 1))
    .some((element) => {
      const control = element.closest('a, button, input, select, textarea, label')
      return control && control !== fab
    })))
}

/** Floating chat button. It steps aside whenever it would cover something clickable. */
export function WhatsAppFab({ path }) {
  const ref = useRef(null)
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    let frame = 0
    const check = () => {
      window.cancelAnimationFrame(frame)
      frame = window.requestAnimationFrame(() => ref.current && setHidden(coversControl(ref.current)))
    }
    check()
    // The page also moves under the button when images load or a panel opens.
    const observer = new ResizeObserver(check)
    observer.observe(document.body)
    window.addEventListener('scroll', check, { passive: true })
    window.addEventListener('resize', check)
    return () => {
      window.cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('scroll', check)
      window.removeEventListener('resize', check)
    }
  }, [path])

  return (
    <a ref={ref} className={`ws-whatsapp-fab ${hidden ? 'ws-hidden' : ''}`} href={links.whatsapp} target="_blank" rel="noreferrer" aria-label="Chat on WhatsApp" title="Chat on WhatsApp">
      <BrandIcon name="WhatsApp" size={26} />
    </a>
  )
}
