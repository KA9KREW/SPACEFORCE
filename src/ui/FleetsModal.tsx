import { LEADER_BY_ID } from '../data'
import type { Command, GameState } from '../sim'
import { ModalHead } from './ModalHead'
import { PortraitFrame } from './PortraitFrame'
import { leaderPortraitUrl } from './portraits'

type Props = {
  state: GameState
  dispatch: (c: Command) => void
  onClose: () => void
  onLocate: (starId: string, fleetId: string) => void
}

export function FleetsModal({ state, dispatch, onClose, onLocate }: Props) {
  const fleets = state.fleets.filter((f) => f.empireId === state.playerEmpireId)
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal fleets-modal" onClick={(e) => e.stopPropagation()}>
        <ModalHead title="Fleets" onClose={onClose} />
        <div className="table-wrap fleets-table-wrap">
          <table className="stat-table fleets-table">
            <thead>
              <tr>
                <th>Fleet</th>
                <th>Ships</th>
                <th>Location</th>
                <th>ETA</th>
                <th>Admiral</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {fleets.map((fleet) => {
                const star = state.stars.find((s) => s.id === (fleet.starId ?? fleet.destStarId))
                const admiral = fleet.admiralId ? LEADER_BY_ID[fleet.admiralId] : undefined
                return (
                  <tr key={fleet.id}>
                    <td>{fleet.name}</td>
                    <td>{fleet.ships.map((s) => s.hullId).join(', ')}</td>
                    <td>{fleet.eta > 0 ? `→ ${star?.name ?? 'cruise'}` : star?.name ?? 'Deep space'}</td>
                    <td>{fleet.eta > 0 ? `${fleet.eta}t` : '—'}</td>
                    <td>
                      {admiral ? (
                        <span className="leader-mini">
                          <PortraitFrame src={leaderPortraitUrl(admiral.id, admiral.portrait)} alt={admiral.name} accent={admiral.color} size="xs" />
                          <span>{admiral.name}</span>
                        </span>
                      ) : '—'}
                    </td>
                    <td>
                      <button
                        className="btn"
                        onClick={() => {
                          dispatch({ type: 'selectFleet', fleetId: fleet.id })
                          if (star) onLocate(star.id, fleet.id)
                        }}
                      >
                        Locate
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
