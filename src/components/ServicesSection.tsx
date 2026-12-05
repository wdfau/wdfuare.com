import { CAPABILITIES } from '../data/portfolio'
import { FadeIn } from './FadeIn'

export function ServicesSection() {
  return (
    <section className="work-services" id="capabilities" aria-labelledby="capabilities-title">
      <FadeIn y={36} className="capabilities-header">
        <p className="capabilities-eyebrow">核心能力 · WHAT I BRING</p>
        <h2 className="work-section-title" id="capabilities-title">
          Capabilities
        </h2>
      </FadeIn>

      <ol className="work-service-list">
        {CAPABILITIES.map((item, index) => (
          <FadeIn
            key={item.number}
            as="li"
            className="work-service"
            delay={index * 0.06}
            duration={0.6}
            y={24}
          >
            <span className="work-number work-service-number" aria-hidden="true">
              {item.number}
            </span>
            <div className="work-service-copy">
              <div className="capability-heading-row">
                <h3>{item.name}</h3>
                <span className="capability-subtitle">{item.subtitle}</span>
              </div>
              <p>{item.description}</p>
            </div>
          </FadeIn>
        ))}
      </ol>
    </section>
  )
}
