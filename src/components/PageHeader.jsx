import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import WatchGuide from './WatchGuide'

function PageHeader({ eyebrow, title, description, action, backLabel, backTo, context, guideVideo }) {
  const contexts = Array.isArray(context) ? context : context ? [context] : []

  return (
    <section className="page-header">
      <div>
        {backTo && backLabel && (
          <Link className="add-case-back page-header-back" state={{ preserveListState: true }} to={backTo}>
            <ArrowLeft size={14} />{backLabel}
          </Link>
        )}
        {contexts.length > 0 && (
          <div className="page-header-contexts">
            {contexts.map((item) => <span className="page-header-context" key={item}>{item}</span>)}
          </div>
        )}
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      <div className="page-header-actions">
        {action}
        <WatchGuide moduleKey={title} videoSrc={guideVideo} />
      </div>
    </section>
  )
}

export default PageHeader
