import { PlayCircle, Video, X } from 'lucide-react'
import { useEffect, useState } from 'react'

const guideVideoLinks = {}

function WatchGuide({ className = '', moduleKey, videoSrc }) {
  const [isOpen, setIsOpen] = useState(false)
  const guideSrc = videoSrc || guideVideoLinks[moduleKey]

  useEffect(() => {
    if (!isOpen) return undefined

    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setIsOpen(false)
    }

    window.addEventListener('keydown', closeOnEscape)

    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [isOpen])

  return (
    <>
      <button className={`secondary-button watch-guide-button ${className}`.trim()} onClick={() => setIsOpen(true)} type="button">
        <PlayCircle size={16} />
        Watch Guide
      </button>

      {isOpen && (
        <div className="action-modal-backdrop watch-guide-backdrop" onClick={(event) => event.target === event.currentTarget && setIsOpen(false)} role="presentation">
          <section className="action-modal watch-guide-modal" aria-label="Watch Guide" aria-modal="true" role="dialog">
            <div className="watch-guide-modal-head">
              <div className="action-modal-heading">
                <span className="action-modal-icon"><Video size={21} /></span>
                <div>
                  <strong>Watch Guide</strong>
                  <p>Learn how to use this module step by step.</p>
                </div>
              </div>
              <button className="icon-button watch-guide-close" aria-label="Close Watch Guide" onClick={() => setIsOpen(false)} type="button">
                <X size={17} />
              </button>
            </div>

            <div className="watch-guide-video">
              {guideSrc ? (
                <iframe
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  src={guideSrc}
                  title="Watch Guide"
                />
              ) : (
                <div className="watch-guide-placeholder">
                  <PlayCircle size={34} />
                  <span>Video guide coming soon.</span>
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </>
  )
}

export default WatchGuide
