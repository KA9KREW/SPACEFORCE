import { COUNTERINTEL_MAX, NETWORK_MAX, SPY_MISSIONS, type SpyMissionId } from '../data'
import type { Command, GameState } from '../sim'
import { ModalHead } from './ModalHead'

type Props = {
  state: GameState
  dispatch: (c: Command) => void
  onClose: () => void
}

export function EspionageModal({ state, dispatch, onClose }: Props) {
  const rivals = state.empires.filter(
    (e) =>
      e.id !== state.playerEmpireId &&
      e.alive &&
      e.factionId !== 'remnant' &&
      e.factionId !== 'guardian' &&
      e.factionId !== 'monster' &&
      e.factionId !== 'invader',
  )
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <ModalHead title="Espionage" onClose={onClose} />
        <p className="muted">Fund counter-intelligence and assign spy networks. Missions resolve on End Turn.</p>
        <label className="slider">
          <span>CI</span>
          <input
            type="range"
            min={0}
            max={COUNTERINTEL_MAX}
            value={state.espionage.counterIntel}
            onChange={(e) => dispatch({ type: 'setCounterIntel', value: Number(e.target.value) })}
          />
          <span>{state.espionage.counterIntel}</span>
        </label>
        <p className="muted">Counter-intel upkeep {state.espionage.counterIntel * 3} / turn.</p>
        <div className="list">
          {rivals.map((empire) => {
            const met = state.metEmpireIds.includes(empire.id)
            const net = state.espionage.networks.find((n) => n.targetEmpireId === empire.id)
            const strength = net?.strength ?? 0
            const mission = net?.mission ?? 'stealTech'
            return (
              <div className="diplo-card" key={empire.id}>
                <div>
                  <span className="swatch" style={{ background: empire.color }} />
                  <b>{met ? empire.name : 'Unknown Empire'}</b>
                  <div className="muted">{met ? `Network ${strength} · ${mission}` : 'No first contact yet'}</div>
                </div>
                <label className="slider">
                  <span>Net</span>
                  <input
                    type="range"
                    min={0}
                    max={NETWORK_MAX}
                    disabled={!met}
                    value={strength}
                    onChange={(e) =>
                      dispatch({
                        type: 'setSpyNetwork',
                        targetEmpireId: empire.id,
                        strength: Number(e.target.value),
                        mission,
                      })
                    }
                  />
                  <span>{strength}</span>
                </label>
                <div className="row">
                  {SPY_MISSIONS.map((m) => (
                    <button
                      key={m.id}
                      className={`btn ${mission === m.id ? 'primary' : ''}`}
                      disabled={!met}
                      onClick={() =>
                        dispatch({
                          type: 'setSpyNetwork',
                          targetEmpireId: empire.id,
                          strength: Math.max(1, strength),
                          mission: m.id as SpyMissionId,
                        })
                      }
                    >
                      {m.name}
                    </button>
                  ))}
                </div>
                <p className="muted">{SPY_MISSIONS.find((m) => m.id === mission)?.desc}</p>
              </div>
            )
          })}
        </div>
        <button className="btn" onClick={onClose}>Close</button>
      </div>
    </div>
  )
}
