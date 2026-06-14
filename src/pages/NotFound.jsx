import { Link } from 'react-router-dom'
import { ArrowLeft, Home, SearchX } from 'lucide-react'

function NotFound() {
  return (
    <section className="not-found-page" aria-label="Page not found">
      <article className="not-found-card">
        <span className="not-found-icon"><SearchX size={30} /></span>
        <p className="eyebrow">404 ERROR</p>
        <h1>Page Not Found</h1>
        <p>The page you are looking for does not exist or may have been moved.</p>
        <div className="not-found-actions">
          <Link className="primary-button" to="/"><Home size={17} />Go Home</Link>
          <Link className="secondary-button" to="/login"><ArrowLeft size={17} />Back to Sign In</Link>
        </div>
      </article>
    </section>
  )
}

export default NotFound
