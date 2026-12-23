import { TECH_BY_ID, TECH_FIELDS, TECHS } from '../data'
import { fieldProgress, type Command, type GameState } from '../sim'

type Props = { state: GameState; dispatch: (c: Command) => void; onClose: () => void }

export function TechModal({ state, dispatch, onClose }: Props) {
  const empire = state.empires.find((e) => e.id === state.playerEmpireId)!
  const current = empire.researching ? TECH_BY_ID[empire.researching] : null
  const relic = empire.techs.includes('ancientRelic')
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal tech-modal" onClick={(e) => e.stopPropagation()}>
        <h2>Research Lattice</h2>
        <p>
          Reserve {empire.research.toFixed(1)}
          {current ? ` · Active ${current.name} (${empire.research.toFixed(0)}/${current.cost})` : ' · No active project'}
        </p>
        {relic ? <p className="gold-line">Ancient Relic Codex online · targeting, research, and armor surge.</p> : null}
        <div className="tech-fields">
          {TECH_FIELDS.map((field) => {
            const info = fieldProgress(state, empire.id, field.id)
            return (
              <section className="tech-field" key={field.id}>
                <header>
                  <b>{field.name}</b>
                  <span className="muted">{info.known.length}/{info.list.length}</span>
                </header>
                <div className="muted field-blurb">{field.blurb}</div>
                <div className="bar"><i style={{ width: `${Math.round(info.progress * 100)}%` }} /></div>
                <div className="tech-known">
                  {info.known.map((tech) => (
                    <div className="chip" key={tech.id}>{tech.name}</div>
                  ))}
                </div>
                <div className="tech-next">
                  {info.list.filter((tech) => !empire.techs.includes(tech.id)).slice(0, 2).map((tech) => {
                    const avail = tech.requires.every((req) => empire.techs.includes(req))
                    const active = empire.researching === tech.id
                    return (
                      <button
                        key={tech.id}
                        className={`btn ${active ? 'primary' : ''}`}
                        disabled={!avail}
                        onClick={() => dispatch({ type: 'setResearch', techId: tech.id })}
                      >
                        {tech.name} · {tech.cost}
                        <div className="muted">{tech.desc}</div>
                      </button>
                    )
                  })}
                  {info.list.every((tech) => empire.techs.includes(tech.id)) ? <div className="muted">Field complete</div> : null}
                </div>
              </section>
            )
          })}
        </div>
        <p className="muted">{TECHS.filter((t) => empire.techs.includes(t.id)).length} technologies known.</p>
        <button className="btn" onClick={onClose}>Close</button>
      </div>
    </div>
  )
}
