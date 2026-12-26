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
        <section className={`ws-section ${i % 2 ? '' : 'ws-tint'}`} id={s.id} key={s.id}>
          <div className="ws-container">
            <div className={`ws-split ${i % 2 ? '' : 'ws-flip'}`}>
              <div className={`ws-panel ${s.image.startsWith('phone') ? 'ws-phone' : ''}`}>
                <Screen name={s.image} theme={theme} alt={`${s.tab} screen`} />
              </div>
              <div className="ws-copy">
                <span className="ws-icon-circle">
                  <Icon name={s.icon} size={24} />
                </span>
                <p className="ws-eyebrow">{s.tab}</p>
                <h2>{s.title}</h2>
                <p className="ws-lead">{s.text}</p>
                <ul className="ws-checks">
                  {s.points.map((p) => (
                    <li key={p}>
                      <Icon name="check" />
                      {p}
                    </li>
                  ))}
                </ul>
                <div className="ws-row">
                  <Button href={s.cta[1]} size="l">{s.cta[0]}</Button>
                  <span className="ws-muted">{s.note}</span>
                </div>
              </div>
            </div>
            {s.steps && (
              <ol className="ws-grid ws-cols-3 ws-steps">
                {s.steps.map(([title, text], n) => (
                  <li className="ws-card ws-outline" key={title}>
                    <span className="ws-badge">{n + 1}</span>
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
