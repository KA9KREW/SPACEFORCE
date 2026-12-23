import type { Command, GameState } from '../sim'

type Props = {
  state: GameState
  dispatch: (c: Command) => void
  onDismiss: () => void
}

export function CombatHUD({ state, dispatch, onDismiss }: Props) {
  const combat = state.combat
  if (!combat) return null
  const selected = combat.ships.find((s) => s.id === combat.selectedShipId)
  return (
    <div className="combat-hud">
      <div>
        <h3>Tactical Combat</h3>
        <div className="muted">Active: {state.empires.find((e) => e.id === combat.activeEmpireId)?.name}</div>
        <div>{selected ? `${selected.name} · HP ${selected.hp.toFixed(0)} · SH ${selected.shields.toFixed(0)}` : 'Select a ship'}</div>
        <div className="muted">{combat.log[0]}</div>
      </div>
      <div className="row">
        {combat.winnerEmpireId ? (
          <button className="btn primary" onClick={onDismiss}>Return to Galaxy</button>
        ) : (
          <>
            <button className="btn" onClick={() => dispatch({ type: 'combatEndTurn' })}>End Combat Turn</button>
            <button className="btn danger" onClick={() => dispatch({ type: 'combatRetreat' })}>Retreat</button>
          </>
        )}
      </div>
    </div>
  )
}
