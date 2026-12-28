import { useState } from 'react'
import { flagshipDesignId, playerEmpire, shipCount, starById, type GameState } from '../sim'
import { ShipPreview3D } from './ShipPreview3D'
import { ShipSpecs } from './ShipSpecs'
import { empireShipCount, inspectDesign } from './shipReadout'

export function FleetScreen({
  state,
  onClose,
  onDesign,
  onDeploy,
}: {
  state: GameState
  onClose: () => void
  onDesign: () => void
  onDeploy: (fleetId: string, starId: string | null) => void
}) {
  const player = playerEmpire(state)
  const fleets = state.fleets.filter((fleet) => fleet.ownerId === player.id && shipCount(fleet) > 0)
  const [fleetId, setFleetId] = useState<string | null>(fleets[0]?.id ?? null)
  const selectedFleet = fleets.find((fleet) => fleet.id === fleetId) ?? fleets[0] ?? null
  const [designId, setDesignId] = useState<string | null>(
    selectedFleet ? flagshipDesignId(player, selectedFleet) : (player.designs[0]?.id ?? null),
  )
  const inspectId = designId ?? player.designs[0]?.id ?? 'scout'
  const spec = inspectDesign(state, player, inspectId, selectedFleet)
  const classIds = selectedFleet
    ? [...player.designs.map((design) => design.id), 'transport'].filter((id) => (selectedFleet.ships[id] ?? 0) > 0)
    : []

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal wide fleet-modal" data-testid="fleet-screen" onClick={(event) => event.stopPropagation()}>
        <header>
          <h2>Fleets</h2>
          <button className="btn" onClick={onClose}>OK</button>
        </header>
        <div className="fleet-board">
          <section className="fleet-lists">
            <p className="muted">
              Totals:{' '}
              {player.designs.map((design) => {
                const total = empireShipCount(state, player.id, design.id)
                return total > 0 ? `${total} ${design.name}` : null
              }).filter(Boolean).join(' · ') || 'none'}
            </p>
            <div className="fleet-design-summary">
              {player.designs.map((design) => (
                <button
                  key={design.id}
                  className={`btn ${inspectId === design.id ? 'primary' : ''}`}
                  data-testid={`fleet-design-${design.id}`}
                  onClick={() => setDesignId(design.id)}
                >
                  {design.name} · {empireShipCount(state, player.id, design.id)}
                </button>
              ))}
            </div>
            <div className="fleet-roster">
              {fleets.map((fleet) => {
                const star = starById(state, fleet.starId ?? fleet.destStarId)
                const dest = starById(state, fleet.destStarId)
                return (
                  <button
                    key={fleet.id}
                    className={`row-line btnish ${selectedFleet?.id === fleet.id ? 'on' : ''}`}
                    data-testid={`fleet-row-${fleet.id}`}
                    onClick={() => {
                      setFleetId(fleet.id)
                      setDesignId(flagshipDesignId(player, fleet))
                    }}
                  >
                    <b>{star?.name ?? 'In transit'}</b>
                    <span>{Object.entries(fleet.ships).filter(([, n]) => n > 0).map(([id, n]) => `${n} ${player.designs.find((design) => design.id === id)?.name ?? id}`).join(', ')}</span>
                    <span>{fleet.destStarId ? `ETA ${fleet.remaining} → ${dest?.name ?? fleet.destStarId}` : 'Orbit'}</span>
                  </button>
                )
              })}
            </div>
            {classIds.length > 0 && (
              <div className="fleet-class-row">
                {classIds.map((id) => (
                  <button
                    key={id}
                    className={`btn ${inspectId === id ? 'primary' : ''}`}
                    data-testid={`fleet-class-${id}`}
                    onClick={() => setDesignId(id)}
                  >
                    {(selectedFleet?.ships[id] ?? 0)} {id === 'transport' ? 'Transport' : player.designs.find((design) => design.id === id)?.name ?? id}
                  </button>
                ))}
              </div>
            )}
            <div className="row">
              {selectedFleet && (
                <button
                  className="btn primary"
                  onClick={() => onDeploy(selectedFleet.id, selectedFleet.starId ?? selectedFleet.destStarId)}
                >
                  Deploy
                </button>
              )}
              <button className="btn" onClick={onDesign}>Specs / Design</button>
            </div>
          </section>
          <section className="fleet-view-pane">
            <div className="design-preview-wrap fleet-ship-view" data-testid="fleet-ship-view">
              <ShipPreview3D hull={spec.hull} color={player.color} raceId={player.raceId} />
            </div>
            <ShipSpecs spec={spec} />
          </section>
        </div>
      </div>
    </div>
  )
}
