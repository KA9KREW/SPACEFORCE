import { useMemo, useState } from 'react'
import { TECH_BY_ID, TECH_FIELDS, type TechDef } from '../data'
import { playerEmpire, type GameState } from '../sim'
import { TechDetailPanel } from './TechDetail'
import { knownLibraryTechs, libraryMatches } from './techLibrary'

export function TechLibrary({ state, onClose }: { state: GameState; onClose: () => void }) {
  const empire = playerEmpire(state)
  const [query, setQuery] = useState('')
  const [inspect, setInspect] = useState<TechDef | null>(null)
  const known = useMemo(() => knownLibraryTechs(empire.tech.known), [empire.tech.known])
  const grouped = TECH_FIELDS.map((field) => ({
    field,
    techs: known.filter((tech) => tech.field === field.id && libraryMatches(tech, query)),
  }))
  const unknownByField = Object.fromEntries(
    TECH_FIELDS.map((field) => [
      field.id,
      empire.tech.tree.filter((id) => {
        const tech = TECH_BY_ID[id]
        return Boolean(tech) && tech.field === field.id && !empire.tech.known.includes(id)
      }).length,
    ]),
  ) as Record<string, number>

  return (
    <div className="full-panel tech-library" data-testid="tech-library">
      <header className="full-head">
        <h2>Tech Library</h2>
        <input
          className="tech-library-search"
          data-testid="tech-library-search"
          type="search"
          placeholder="Search known techs"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <button className="btn" onClick={onClose}>
          OK
        </button>
      </header>
      <div className="tech-library-grid">
        {grouped.map(({ field, techs }) => (
          <section key={field.id} className="tech-library-field" data-testid={`tech-library-${field.id}`}>
            <h3>{field.name}</h3>
            {techs.length === 0 ? (
              <p className="muted">{query ? 'No matches' : 'No discoveries yet'}</p>
            ) : (
              <ul>
                {techs.map((tech) => (
                  <li key={tech.id}>
                    <button
                      type="button"
                      className="tech-library-item"
                      data-testid={`tech-library-item-${tech.id}`}
                      onClick={() => setInspect(tech)}
                    >
                      <b>{tech.name}</b>
                      <span>Lv {tech.level}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {(unknownByField[field.id] ?? 0) > 0 && !query ? <p className="muted tech-library-unknown">???</p> : null}
          </section>
        ))}
      </div>
      <p className="muted tech-note">Only technologies your empire has discovered are listed. Unknown work stays hidden.</p>
      {inspect ? <TechDetailPanel tech={inspect} onClose={() => setInspect(null)} /> : null}
    </div>
  )
}
