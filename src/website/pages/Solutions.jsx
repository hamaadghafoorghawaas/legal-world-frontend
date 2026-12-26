import { FinalCta } from '../components/Outro'
import { Button, Icon, Screen } from '../components/ui'
import { solutions } from '../content'
import { JumpChips, PageHero } from './Product'

export default function Solutions({ theme }) {
  return (
    <>
      <PageHero badge="Solutions" title="Built for the way you practise law" text="Whether you practise alone, run a firm or lead a legal department, Legal World fits your work.">
        <JumpChips items={solutions.map((s) => [s.id, s.tab])} />
      </PageHero>
      {solutions.map((s, i) => (
        <section className={`lw-section ${i % 2 ? '' : 'lw-tint'}`} id={s.id} key={s.id}>
          <div className="lw-container">
            <div className={`lw-split ${i % 2 ? '' : 'lw-flip'}`}>
              <div className={`lw-panel ${s.image.startsWith('phone') ? 'lw-phone' : ''}`}>
                <Screen name={s.image} theme={theme} alt={`${s.tab} screen`} />
              </div>
              <div className="lw-copy">
                <span className="lw-icon-circle">
                  <Icon name={s.icon} size={24} />
                </span>
                <p className="lw-eyebrow">{s.tab}</p>
                <h2>{s.title}</h2>
                <p className="lw-lead">{s.text}</p>
                <ul className="lw-checks">
                  {s.points.map((p) => (
                    <li key={p}>
                      <Icon name="check" />
                      {p}
                    </li>
                  ))}
                </ul>
                <div className="lw-row">
                  <Button href={s.cta[1]} size="l">{s.cta[0]}</Button>
                  <span className="lw-muted">{s.note}</span>
                </div>
              </div>
            </div>
            {s.steps && (
              <ol className="lw-grid lw-cols-3 lw-steps">
                {s.steps.map(([title, text], n) => (
                  <li className="lw-card lw-outline" key={title}>
                    <span className="lw-badge">{n + 1}</span>
                    <strong>{title}</strong>
                    <p>{text}</p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </section>
      ))}
      <FinalCta title="Not sure which fits?" text="Individual lawyers can start free. Firms and legal teams can book a demo and we will recommend a plan." />
    </>
  )
}
