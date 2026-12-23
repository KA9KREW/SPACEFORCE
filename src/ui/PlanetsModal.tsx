import { BIOME_DEFS } from '../data'
import type { Command, GameState } from '../sim'
import { ModalHead } from './ModalHead'

type Props = {
  state: GameState
  dispatch: (c: Command) => void
  onClose: () => void
  onOpenSystem: (starId: string, planetId: string) => void
}

export function PlanetsModal({ state, dispatch, onClose, onOpenSystem }: Props) {
  const colonies = state.colonies.filter((c) => c.empireId === state.playerEmpireId)
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <ModalHead title="Planets" onClose={onClose} />
        <p className="muted">Your colonies. Tap a world to open its system drawer.</p>
        <div className="list">
          {colonies.map((colony) => {
            const star = state.stars.find((s) => s.id === colony.starId)
            const planet = star?.planets.find((p) => p.id === colony.planetId)
            return (
              <button
                key={colony.id}
                className="btn planet-row"
                onClick={() => {
                  dispatch({ type: 'selectStar', starId: colony.starId })
                  dispatch({ type: 'selectPlanet', planetId: colony.planetId })
                  onOpenSystem(colony.starId, colony.planetId)
                }}
              >
                <b>{planet?.name ?? colony.id}</b>
                <span className="muted">
                  {star?.name} · {planet ? BIOME_DEFS[planet.biome].name : ''} · Pop {colony.pop.toFixed(1)}/{colony.maxPop}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
