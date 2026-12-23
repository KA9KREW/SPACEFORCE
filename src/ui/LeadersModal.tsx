import { LEADER_BY_ID } from '../data'
import type { Command, GameState } from '../sim'
import { ModalHead } from './ModalHead'

type Props = {
  state: GameState
  dispatch: (c: Command) => void
  onClose: () => void
}

export function LeadersModal({ state, dispatch, onClose }: Props) {
  const playerFleets = state.fleets.filter((f) => f.empireId === state.playerEmpireId)
  const playerColonies = state.colonies.filter((c) => c.empireId === state.playerEmpireId)
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <ModalHead title="Leaders" onClose={onClose} />
        <p className="muted">Hire admirals and governors, assign them, or dismiss them. Upkeep is paid each turn.</p>
        <div className="leader-grid">
          {state.leaders.map((slot) => {
            const def = LEADER_BY_ID[slot.defId]
            if (!def) return null
            return (
              <div className="leader-card" key={slot.defId}>
                <div className="leader-badge" style={{ background: def.color }}>{def.badge}</div>
                <div>
                  <b>{def.name}</b>
                  <div className="muted">{def.title} · {def.kind}</div>
                  <p>{def.desc}</p>
                  <div className="muted">Hire {def.hireCost} · Upkeep {def.upkeep}</div>
                  {def.kind === 'admiral' ? (
                    <div className="muted">ATK +{Math.round(def.attack * 100)}% · DEF +{Math.round(def.defense * 100)}% · SPD +{Math.round(def.speed * 100)}%</div>
                  ) : (
                    <div className="muted">IND +{Math.round(def.industry * 100)}% · RES +{Math.round(def.research * 100)}% · GRW +{Math.round(def.growth * 100)}%</div>
                  )}
                </div>
                <div className="row">
                  {!slot.hired ? (
                    <button className="btn primary" onClick={() => dispatch({ type: 'hireLeader', leaderId: def.id })}>Hire</button>
                  ) : (
                    <>
                      <button className="btn danger" onClick={() => dispatch({ type: 'dismissLeader', leaderId: def.id })}>Dismiss</button>
                      {def.kind === 'admiral' ? (
                        <select
                          value={slot.assignedFleetId ?? ''}
                          onChange={(e) => dispatch({ type: 'assignAdmiral', leaderId: def.id, fleetId: e.target.value || null })}
                        >
                          <option value="">Unassigned</option>
                          {playerFleets.map((f) => (
                            <option key={f.id} value={f.id}>{f.name}</option>
                          ))}
                        </select>
                      ) : (
                        <select
                          value={slot.assignedColonyId ?? ''}
                          onChange={(e) => dispatch({ type: 'assignGovernor', leaderId: def.id, colonyId: e.target.value || null })}
                        >
                          <option value="">Unassigned</option>
                          {playerColonies.map((c) => {
                            const planet = state.stars.flatMap((s) => s.planets).find((p) => p.id === c.planetId)
                            return (
                              <option key={c.id} value={c.id}>{planet?.name ?? c.id}</option>
                            )
                          })}
                        </select>
                      )}
                    </>
                  )}
                </div>
              </div>
            )
          })}
        </div>
        <button className="btn" onClick={onClose}>Close</button>
      </div>
    </div>
  )
}
