import { TECH_BY_ID, TECH_FIELDS, type TechField } from '../data'
import { LockToggle } from './LockToggle'
import {
  availableProjects,
  bulbFill,
  discoveryChance,
  fieldLevel,
  playerEmpire,
  projectCost,
  researchSliderSum,
  techsIn,
  type GameState,
} from '../sim'

export function TechScreen({
  state,
  onSlider,
  onLock,
  onEqual,
  onProject,
  onClose,
}: {
  state: GameState
  onSlider: (field: TechField, value: number) => void
  onLock: (field: TechField) => void
  onEqual: () => void
  onProject: (field: TechField, techId: string) => void
  onClose: () => void
}) {
  const empire = playerEmpire(state)
  return (
    <div className="full-panel" data-testid="tech-screen">
      <header className="full-head">
        <h2>Technology</h2>
        <span>Fund {Math.floor(empire.tech.pending)} · sliders {researchSliderSum(empire)}%</span>
        <button className="btn" onClick={onEqual}>Equal</button>
        <button className="btn" onClick={onClose}>OK</button>
      </header>
      <div className="tech-grid">
        {TECH_FIELDS.map((field) => {
          const base = projectCost(empire, state.difficulty, field.id)
          const invested = empire.tech.invested[field.id]
          const chance = discoveryChance(invested, base)
          const options = availableProjects(empire, field.id)
          const project = empire.tech.project[field.id]
          const unlocked = techsIn(empire, field.id)
          return (
            <div key={field.id} className="tech-block">
            <div className="tech-row">
              <LockToggle
                locked={empire.tech.locks[field.id]}
                onToggle={() => onLock(field.id)}
                testId={`tech-lock-${field.id}`}
              />
              <b>{field.name}</b>
              <input
                type="range"
                min={0}
                max={100}
                value={empire.tech.sliders[field.id]}
                onChange={(event) => onSlider(field.id, Number(event.target.value))}
              />
              <em>{empire.tech.sliders[field.id]}%</em>
              <span>Lv {fieldLevel(empire, field.id)}</span>
              <span className="bulb" title={base ? `${Math.floor(bulbFill(invested, base) * 100)}% of base` : ''}>
                {invested >= base && base > 0 ? `${chance}%` : `${Math.floor(bulbFill(invested, base) * 100)}%`}
              </span>
              <select value={project ?? ''} onChange={(event) => onProject(field.id, event.target.value)}>
                {options.map((tech) => (
                  <option key={tech.id} value={tech.id}>{tech.name}</option>
                ))}
                {project?.startsWith('advanced:') && <option value={project}>Advanced {field.name}</option>}
                {options.length === 0 && !project && <option value="">None</option>}
              </select>
            </div>
            <div className="tech-known muted">{unlocked.map((tech) => tech.name).join(' · ') || 'No discoveries yet'}{project && TECH_BY_ID[project] ? ` · researching ${TECH_BY_ID[project]!.name}` : ''}</div>
            </div>
          )
        })}
      </div>
      <p className="muted tech-note">Bulbs fill toward the base cost. Past that, the number is the breakthrough chance this turn.</p>
    </div>
  )
}
