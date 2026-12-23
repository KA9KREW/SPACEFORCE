import { TECHS } from '../data'
import { availableTechs, type Command, type GameState } from '../sim'

type Props = { state: GameState; dispatch: (c: Command) => void; onClose: () => void }

export function TechModal({ state, dispatch, onClose }: Props) {
  const empire = state.empires.find((e) => e.id === state.playerEmpireId)!
  const open = availableTechs(state, empire.id)
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Research</h2>
        <p>Reserve {empire.research.toFixed(1)} · Current {empire.researching ?? 'none'}</p>
        <div className="tech-grid">
          {TECHS.map((tech) => {
            const known = empire.techs.includes(tech.id)
            const avail = open.some((t) => t.id === tech.id)
            return (
              <button
                key={tech.id}
                className="btn"
                disabled={!avail}
                onClick={() => dispatch({ type: 'setResearch', techId: tech.id })}
              >
                {tech.name} · {tech.cost} {known ? '· known' : ''}
                <div className="muted">{tech.desc}</div>
              </button>
            )
          })}
        </div>
        <button className="btn" onClick={onClose}>Close</button>
      </div>
    </div>
  )
}
