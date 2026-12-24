import { fleetCanReach, fleetEtaTurns, fleetFuel, type Command, type GameState } from '../sim'

type Props = {
  state: GameState
  dispatch: (c: Command) => void
  selectedShipIds: string[]
  destStarId: string | null
  rangeNote: string | null
  onToggleShip: (shipId: string) => void
  onSelectAll: () => void
  onClear: () => void
  onClose: () => void
}

export function FleetOrderPanel({
  state,
  dispatch,
  selectedShipIds,
  destStarId,
  rangeNote,
  onToggleShip,
  onSelectAll,
  onClear,
  onClose,
}: Props) {
  const fleet = state.fleets.find((f) => f.id === state.selectedFleetId && f.empireId === state.playerEmpireId)
  if (!fleet) return null
  const star = fleet.starId ? state.stars.find((s) => s.id === fleet.starId) : null
  const dest = destStarId ? state.stars.find((s) => s.id === destStarId) : null
  const selected = fleet.ships.filter((s) => selectedShipIds.includes(s.id))
  const previewFleet = selected.length > 0 ? { ...fleet, ships: selected } : fleet
  const canReach = dest ? fleetCanReach(state, previewFleet, dest.id) : false
  const eta = dest && fleet.starId ? fleetEtaTurns(state, previewFleet, dest.id) : 0
  const fuel = fleetFuel(state, previewFleet)

  return (
    <aside className="panel open fleet-order-panel">
      <div className="panel-head drawer-top">
        <h3>Fleet Orders</h3>
        <button className="btn icon-btn" onClick={onClose} aria-label="Close fleet orders">×</button>
      </div>
      <div className="muted orbit-meta">
        {star?.name ?? 'In transit'} · fuel {fuel.toFixed(0)} · {fleet.ships.length} ships
      </div>
      <div className="fleet-order-actions">
        <button className="btn" onClick={onSelectAll}>Select All</button>
        <button className="btn" onClick={onClear}>Clear</button>
        <button
          className="btn gold"
          disabled={selectedShipIds.length === 0 || selectedShipIds.length === fleet.ships.length}
          onClick={() => dispatch({ type: 'splitFleet', fleetId: fleet.id, shipIds: selectedShipIds })}
        >
          Split Fleet
        </button>
      </div>
      <div className="list fleet-ship-picks">
        {fleet.ships.map((ship) => {
          const on = selectedShipIds.includes(ship.id)
          return (
            <button
              key={ship.id}
              className={`btn fleet-row ${on ? 'primary' : ''}`}
              onClick={() => onToggleShip(ship.id)}
            >
              {on ? '☑' : '☐'} {ship.hullId} · {ship.hp}/{ship.maxHp}
            </button>
          )
        })}
      </div>
      <p className="fleet-order-hint">
        {selectedShipIds.length === 0
          ? 'Select ships, then tap a destination star.'
          : dest
            ? canReach
              ? `${dest.name}: ETA ${eta} turn${eta === 1 ? '' : 's'} · in fuel range`
              : `${dest.name}: OUT OF RANGE`
            : 'Tap a destination star to dispatch the selected ships.'}
      </p>
      {rangeNote ? <p className="gold-line">{rangeNote}</p> : null}
    </aside>
  )
}
