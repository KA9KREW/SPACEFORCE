import { useEffect } from 'react'
import { techEffectLineFor, type TechDef } from '../data'
import { fieldDisplayName } from './eventCards'
import { techFromIdOrName } from './techLookup'

export function TechDetailPanel({ tech, onClose }: { tech: TechDef; onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopImmediatePropagation()
      onClose()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])

  return (
    <div
      className="modal-back tech-detail-back"
      data-testid="tech-detail"
      onClick={(event) => {
        event.stopPropagation()
        onClose()
      }}
    >
      <div className="modal tech-detail-panel" onClick={(event) => event.stopPropagation()}>
        <header>
          <h2>{tech.name}</h2>
          <button className="btn" data-testid="tech-detail-close" onClick={onClose}>
            Close
          </button>
        </header>
        <div className="tech-detail-body">
          <p className="eyebrow">
            {fieldDisplayName(tech.field)} · Level {tech.level}
          </p>
          <p className="tech-detail-desc">{tech.desc}</p>
          <p className="tech-detail-effect" data-testid="tech-detail-effect">
            {techEffectLineFor(tech)}
          </p>
          {tech.tip ? <p className="tech-detail-tip">{tech.tip}</p> : null}
        </div>
      </div>
    </div>
  )
}

export function TechInspectButton({
  techId,
  label,
  className,
  onInspect,
}: {
  techId: string
  label?: string
  className?: string
  onInspect: (tech: TechDef) => void
}) {
  const tech = techFromIdOrName(techId)
  if (!tech) return <span>{label ?? techId}</span>
  return (
    <button
      type="button"
      className={className ?? 'tech-name-btn'}
      data-testid={`tech-inspect-${tech.id}`}
      onClick={(event) => {
        event.stopPropagation()
        onInspect(tech)
      }}
    >
      {label ?? tech.name}
    </button>
  )
}
