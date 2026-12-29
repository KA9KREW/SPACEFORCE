import { useState } from 'react'
import { TECH_BY_ID, TECH_FIELDS, type TechDef, type TechField } from '../data'
import { LockToggle } from './LockToggle'
import { TechDetailPanel } from './TechDetail'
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
  onLibrary,
  onClose,
}: {
  state: GameState
  onSlider: (field: TechField, value: number) => void
  onLock: (field: TechField) => void
  onEqual: () => void
  onProject: (field: TechField, techId: string) => void
  onLibrary: () => void
  onClose: () => void
}) {
  const empire = playerEmpire(state)
  const [inspect, setInspect] = useState<TechDef | null>(null)
  return (
    <div className="full-panel" data-testid="tech-screen">
      <header className="full-head">
        <h2>Technology</h2>
        <span>Fund {Math.floor(empire.tech.pending)} · sliders {researchSliderSum(empire)}%</span>
        <button className="btn" data-testid="tech-library-open" onClick={onLibrary}>Library</button>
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
          const researching = project ? TECH_BY_ID[project] : undefined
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
            <div className="tech-known muted">
              {unlocked.length === 0 && !researching ? 'No discoveries yet' : null}
              {unlocked.map((tech, index) => (
                <span key={tech.id}>
                  {index > 0 ? ' · ' : ''}
                  <button type="button" className="tech-name-btn" data-testid={`tech-known-${tech.id}`} onClick={() => setInspect(tech)}>
                    {tech.name}
                  </button>
                </span>
              ))}
              {researching ? (
                <span>
                  {unlocked.length > 0 ? ' · ' : ''}
                  researching{' '}
                  <button type="button" className="tech-name-btn" data-testid={`tech-researching-${researching.id}`} onClick={() => setInspect(researching)}>
                    {researching.name}
                  </button>
                </span>
              ) : null}
            </div>
            </div>
          )
        })}
      </div>
      <p className="muted tech-note">Tap a known or researching tech for its description. Library lists every discovery. Bulbs fill toward the base cost.</p>
      {inspect ? <TechDetailPanel tech={inspect} onClose={() => setInspect(null)} /> : null}
    </div>
  )
}
