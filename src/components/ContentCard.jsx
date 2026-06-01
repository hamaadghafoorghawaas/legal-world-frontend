function ContentCard({ title, description, children, action }) {
  return (
    <section className="content-card">
      <div className="card-header">
        <div>
          <h3>{title}</h3>
          {description && <p>{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

export default ContentCard
