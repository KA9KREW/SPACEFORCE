import { SPY_DEFENSE_MAX, SPY_HIRE_COST, SPY_MODES, SPY_UPKEEP, type SpyMode } from '../data'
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
  const spy = state.espionage
  const pool = spy.pool ?? 0
  const defense = spy.defense ?? spy.counterIntel ?? 0
  const assigned = (spy.assignments ?? []).reduce((sum, row) => sum + row.spies, 0)
  const total = pool + defense + assigned
  const player = state.empires.find((e) => e.id === state.playerEmpireId)

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal diplo-modal spy-modal" onClick={(e) => e.stopPropagation()}>
        <ModalHead title="Espionage" onClose={onClose} />
        <div className="diplo-scroll">
          <p className="muted">Train agents into the spy pool, then assign them to defense or a rival empire. Missions resolve on End Turn.</p>
          <div className="spy-pool">
            <div>
              <b>Spy Pool {pool}</b>
              <div className="muted">Defense {defense} · Assigned {assigned} · Total {total}</div>
              <div className="muted">Hire {SPY_HIRE_COST} BC · Upkeep {SPY_UPKEEP} BC each · Treasury {player?.treasury.toFixed(0) ?? 0}</div>
            </div>
            <button className="btn gold" onClick={() => dispatch({ type: 'hireSpy' })}>Train Spy ({SPY_HIRE_COST} BC)</button>
          </div>
          <div className="spy-assign">
            <div>
              <b>Counter-Espionage</b>
              <div className="muted">Defensive agents catch rival spies before they steal or sabotage.</div>
            </div>
            <div className="spy-step">
              <button className="btn" disabled={defense <= 0} onClick={() => dispatch({ type: 'setSpyDefense', value: defense - 1 })}>−</button>
              <span>{defense}</span>
              <button className="btn" disabled={pool <= 0 || defense >= SPY_DEFENSE_MAX} onClick={() => dispatch({ type: 'setSpyDefense', value: defense + 1 })}>+</button>
            </div>
          </div>
          <div className="list">
            {rivals.map((empire) => {
              const met = state.metEmpireIds.includes(empire.id)
              const row = (spy.assignments ?? []).find((n) => n.targetEmpireId === empire.id)
              const spies = row?.spies ?? 0
              const mode = (row?.mode ?? 'espionage') as SpyMode
              return (
                <div className="diplo-card spy-card" key={empire.id}>
                  <div>
                    <span className="swatch" style={{ background: empire.color }} />
                    <b>{met ? empire.name : 'Unknown Empire'}</b>
                    <div className="muted">{met ? `${spies} spies · ${mode}` : 'No first contact yet'}</div>
                  </div>
                  <div className="spy-step">
                    <button
                      className="btn"
                      disabled={!met || spies <= 0}
                      onClick={() => dispatch({ type: 'setSpyAssignment', targetEmpireId: empire.id, spies: spies - 1, mode })}
                    >
                      −
                    </button>
                    <span>{spies}</span>
                    <button
                      className="btn"
                      disabled={!met || pool <= 0}
                      onClick={() => dispatch({ type: 'setSpyAssignment', targetEmpireId: empire.id, spies: spies + 1, mode })}
                    >
                      +
                    </button>
                  </div>
                  <div className="row">
                    {SPY_MODES.map((item) => (
                      <button
                        key={item.id}
                        className={`btn ${mode === item.id ? 'primary' : ''}`}
                        disabled={!met}
                        onClick={() =>
                          dispatch({
                            type: 'setSpyAssignment',
                            targetEmpireId: empire.id,
                            spies: Math.max(spies, spies === 0 && pool > 0 ? 1 : spies),
                            mode: item.id,
                          })
                        }
                      >
                        {item.name}
                      </button>
                    ))}
                  </div>
                  <p className="muted">{SPY_MODES.find((item) => item.id === mode)?.desc}</p>
                </div>
              )
            })}
          </div>
        </div>
        <button className="btn" onClick={onClose}>Close</button>
      </div>
    </div>
  )
}
