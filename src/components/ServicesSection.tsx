import type { PointerEvent as ReactPointerEvent } from 'react'
import { CAPABILITIES } from '../data/portfolio'
import { canUseFinePointerMotion } from '../utils/motion'
import { FadeIn } from './FadeIn'

export function ServicesSection() {
  const handleListPointerMove = (event: ReactPointerEvent<HTMLOListElement>) => {
    if (!canUseFinePointerMotion()) return
    const row = (event.target as HTMLElement | null)?.closest<HTMLLIElement>('.work-service')
    if (!row) return
    const rect = row.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const px = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width))
    const py = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height))
    row.style.setProperty('--row-x', `${(px * 100).toFixed(1)}%`)
    row.style.setProperty('--row-y', `${(py * 100).toFixed(1)}%`)
  }

  return (
    <section className="work-services" id="capabilities" aria-labelledby="capabilities-title">
      <FadeIn y={36} className="capabilities-header">
        <p className="capabilities-eyebrow">WHAT I BRING</p>
        <h2 className="work-section-title" id="capabilities-title">
          Capabilities
        </h2>
      </FadeIn>

      <ol className="work-service-list" onPointerMove={handleListPointerMove}>
        {CAPABILITIES.map((item, index) => (
          <FadeIn
            key={item.number}
            as="li"
            className="work-service"
            delay={index * 0.06}
            duration={0.6}
            y={24}
          >
            {index > 0 && <span className="work-service-rule" aria-hidden="true" />}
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
