import { LEADER_BY_ID, type LeaderDef } from '../data'
import type { Command, GameState, HiredLeader } from '../sim'
import { ModalHead } from './ModalHead'
import { PortraitFrame } from './PortraitFrame'
import { leaderPortraitUrl } from './portraits'

type Props = {
  state: GameState
  dispatch: (c: Command) => void
  onClose: () => void
}

function LeaderCard({
  def,
  slot,
  state,
  dispatch,
}: {
  def: LeaderDef
  slot: HiredLeader
  state: GameState
  dispatch: (c: Command) => void
}) {
  const playerFleets = state.fleets.filter((f) => f.empireId === state.playerEmpireId)
  const playerColonies = state.colonies.filter((c) => c.empireId === state.playerEmpireId)
  const assignedFleet = slot.assignedFleetId ? playerFleets.find((f) => f.id === slot.assignedFleetId) : undefined
  const assignedColony = slot.assignedColonyId ? playerColonies.find((c) => c.id === slot.assignedColonyId) : undefined
  const assignedPlanet = assignedColony
    ? state.stars.flatMap((s) => s.planets).find((p) => p.id === assignedColony.planetId)
    : undefined

  return (
    <div className={`leader-card ${slot.hired ? 'hired' : ''}`}>
      <PortraitFrame src={leaderPortraitUrl(def.id, def.portrait)} alt={def.name} accent={def.color} size="md" />
      <div className="leader-copy">
        <div className="leader-title-row">
          <b>{def.name}</b>
          <span className={`role-badge ${def.kind}`}>{def.kind === 'admiral' ? 'ADMIRAL' : 'GOVERNOR'}</span>
        </div>
        <div className="muted">{def.title}</div>
        <p className="leader-desc">{def.desc}</p>
        <div className="muted">Hire {def.hireCost} · Upkeep {def.upkeep}</div>
        {def.kind === 'admiral' ? (
          <div className="muted">ATK +{Math.round(def.attack * 100)}% · DEF +{Math.round(def.defense * 100)}% · SPD +{Math.round(def.speed * 100)}%</div>
        ) : (
          <div className="muted">IND +{Math.round(def.industry * 100)}% · RES +{Math.round(def.research * 100)}% · GRW +{Math.round(def.growth * 100)}%</div>
        )}
        {slot.hired ? (
          <div className="assign-badge">
            {def.kind === 'admiral'
              ? assignedFleet ? `Assigned · ${assignedFleet.name}` : 'Unassigned'
              : assignedPlanet ? `Assigned · ${assignedPlanet.name}` : 'Unassigned'}
          </div>
        ) : null}
      </div>
      <div className="row leader-actions">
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
}

export function LeadersModal({ state, dispatch, onClose }: Props) {
  const hirePool = state.leaders.filter((slot) => !slot.hired)
  const roster = state.leaders.filter((slot) => slot.hired)
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal leaders-modal" onClick={(e) => e.stopPropagation()}>
        <ModalHead title="Leaders" onClose={onClose} />
        <p className="muted leaders-lead">Hire admirals and governors, assign them, or dismiss them. Upkeep is paid each turn.</p>
        <div className="leaders-scroll">
          <h3 className="leaders-section">Hire</h3>
          <div className="leader-grid">
            {hirePool.length === 0 ? <div className="muted">All leaders are already commissioned.</div> : null}
            {hirePool.map((slot) => {
              const def = LEADER_BY_ID[slot.defId]
              if (!def) return null
              return <LeaderCard key={slot.defId} def={def} slot={slot} state={state} dispatch={dispatch} />
            })}
          </div>
          <h3 className="leaders-section">Active Roster</h3>
          <div className="leader-grid">
            {roster.length === 0 ? <div className="muted">No admirals or governors hired yet.</div> : null}
            {roster.map((slot) => {
              const def = LEADER_BY_ID[slot.defId]
              if (!def) return null
              return <LeaderCard key={slot.defId} def={def} slot={slot} state={state} dispatch={dispatch} />
            })}
          </div>
        </div>
        <button className="btn" onClick={onClose}>Close</button>
      </div>
    </div>
  )
}
