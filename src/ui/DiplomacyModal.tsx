import { attitudeLabel, getRelation, hasTreaty, type Command, type GameState } from '../sim'
import { ModalHead } from './ModalHead'

type Props = {
  state: GameState
  dispatch: (c: Command) => void
  onClose: () => void
  onEspionage?: () => void
}

export function DiplomacyModal({ state, dispatch, onClose, onEspionage }: Props) {
  const others = state.empires.filter(
    (e) => e.id !== state.playerEmpireId && e.factionId !== 'remnant' && e.factionId !== 'guardian' && e.factionId !== 'monster' && e.factionId !== 'invader',
  )
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <ModalHead title="Races" onClose={onClose} />
        <p className="muted">Met factions, treaties, and a council vote for diplomatic victory.</p>
        <div className="list">
          {others.map((empire) => {
            const met = state.metEmpireIds.includes(empire.id)
            const rel = getRelation(state, state.playerEmpireId, empire.id)
            const war = hasTreaty(state, state.playerEmpireId, empire.id, 'war')
            return (
              <div className="diplo-card" key={empire.id}>
                <div>
                  <span className="swatch" style={{ background: empire.color }} />
                  <b>{met ? empire.name : 'Unknown Empire'}</b>
                  <div className="muted">{met ? `${attitudeLabel(rel, war)} · ${rel}` : 'No first contact yet'}</div>
                </div>
                <div className="row">
                  <button className="btn" disabled={!met} onClick={() => dispatch({ type: 'diplomacy', empireId: empire.id, action: 'trade' })}>Trade Pact</button>
                  <button className="btn" disabled={!met} onClick={() => dispatch({ type: 'diplomacy', empireId: empire.id, action: 'nap' })}>Non-Aggression</button>
                  <button className="btn danger" disabled={!met} onClick={() => dispatch({ type: 'diplomacy', empireId: empire.id, action: war ? 'peace' : 'war' })}>
                    {war ? 'Offer Peace' : 'Declare War'}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
        <div className="row">
          <button className="btn gold" onClick={() => dispatch({ type: 'councilVote' })}>Call Council Vote</button>
          {onEspionage ? <button className="btn" onClick={onEspionage}>Espionage</button> : null}
          <button className="btn" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  )
}
