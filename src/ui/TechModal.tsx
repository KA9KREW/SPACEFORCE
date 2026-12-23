import { ANCIENT_RELIC, TECH_FIELDS, techsInField } from '../data'
import {
  fieldProgress,
  nextTechInField,
  researchProgress,
  type Command,
  type GameState,
} from '../sim'
import { ModalHead } from './ModalHead'

type Props = { state: GameState; dispatch: (c: Command) => void; onClose: () => void }

export function TechModal({ state, dispatch, onClose }: Props) {
  const empire = state.empires.find((e) => e.id === state.playerEmpireId)!
  const active = researchProgress(state, empire.id)
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal tech-modal" onClick={(e) => e.stopPropagation()}>
        <ModalHead title="Research Matrix" onClose={onClose} />
        <p>
          Reserve {empire.research.toFixed(1)} · Active {active.tech ? `${active.tech.name} (${active.tech.field})` : 'none'}
        </p>
        <div className="progress">
          <i style={{ width: `${Math.round(active.ratio * 100)}%` }} />
        </div>
        <p className="muted">
          {active.tech ? `${active.bank.toFixed(0)} / ${active.cost} toward ${active.tech.name}` : 'All catalogued fields complete'}
        </p>
        {empire.techs.includes(ANCIENT_RELIC.id) ? (
          <p className="gold-line">{ANCIENT_RELIC.name}: {ANCIENT_RELIC.desc}</p>
        ) : null}
        <div className="tech-fields">
          {TECH_FIELDS.map((field) => {
            const tree = techsInField(field.id)
            const prog = fieldProgress(state, empire.id, field.id)
            const next = nextTechInField(state, empire.id, field.id)
            return (
              <section className="tech-field" key={field.id}>
                <header>
                  <b>{field.name}</b>
                  <span className="muted">{prog.known}/{prog.total}</span>
                </header>
                <div className="muted field-blurb">{field.blurb}</div>
                <div className="progress thin">
                  <i style={{ width: `${Math.round(prog.ratio * 100)}%` }} />
                </div>
                <div className="tech-tier-list">
                  {tree.map((tech) => {
                    const known = empire.techs.includes(tech.id)
                    const researching = empire.researching === tech.id
                    const avail = Boolean(next && next.id === tech.id) || (!known && tech.requires.every((req) => empire.techs.includes(req)))
                    return (
                      <button
                        key={tech.id}
                        className={`btn tech-tier ${known ? 'known' : ''} ${researching ? 'primary' : ''}`}
                        disabled={!avail || known}
                        onClick={() => dispatch({ type: 'setResearch', techId: tech.id })}
                      >
                        T{tech.tier} {tech.name} · {tech.cost}
                        {known ? ' · known' : researching ? ' · active' : ''}
                        <div className="muted">{tech.desc}</div>
                      </button>
                    )
                  })}
                </div>
                {next ? <div className="muted">Next: {next.name}</div> : <div className="muted">Field complete</div>}
              </section>
            )
          })}
        </div>
        <button className="btn" onClick={onClose}>Close</button>
      </div>
    </div>
  )
}
