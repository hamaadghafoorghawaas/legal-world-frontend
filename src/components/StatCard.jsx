function StatCard({ label, value, detail, icon: Icon }) {
  return (
    <article className="stat-card">
      <div className="stat-icon">{Icon && <Icon size={19} />}</div>
      {Icon && <Icon aria-hidden="true" className="stat-bg-icon" size={92} />}
      <span>{label}</span>
      <strong>{value}</strong>
      <p>{detail}</p>
    </article>
  )
}

export default StatCard
