import type { Command, GameState } from '../sim'

type Props = {
  state: GameState
  dispatch: (c: Command) => void
  onDismiss: () => void
  mode: 'move' | 'fire'
  onMode: (mode: 'move' | 'fire') => void
  onBombard: () => void
  onInvade: () => void
}

export function CombatHUD({ state, dispatch, onDismiss, mode, onMode, onBombard, onInvade }: Props) {
  const combat = state.combat
  if (!combat) return null
  const selected = combat.ships.find((s) => s.id === combat.selectedShipId)
  const colony = state.colonies.find((c) => c.starId === combat.starId && c.empireId !== state.playerEmpireId)
  return (
    <div className="combat-hud">
      <div className="combat-stats">
        <h3>{combat.riftBattle ? 'Rift Portal Assault' : 'Tactical Combat'}</h3>
        <div className="muted">Active: {state.empires.find((e) => e.id === combat.activeEmpireId)?.name}</div>
        {selected ? (
          <div>
            {selected.name} · HP {selected.hp.toFixed(0)}/{selected.maxHp} · SH {selected.shields.toFixed(0)} · DMG {selected.damage.toFixed(0)} · RNG {selected.range} · ACC {(selected.accuracy * 100).toFixed(0)}%
            {selected.cloaked ? ' · CLOAK' : ''}
            {selected.repair ? ' · REPAIR' : ''}
            {selected.tractor ? ' · TRACTOR' : ''}
            {selected.immobilized ? ' · HELD' : ''}
          </div>
        ) : (
          <div>Select a ship</div>
        )}
        <div className="combat-log">
          {combat.log.slice(0, 4).map((line, i) => (
            <div key={`${line}-${i}`}>{line}</div>
          ))}
        </div>
      </div>
      <div className="row">
        {combat.winnerEmpireId ? (
          <button className="btn primary" onClick={onDismiss}>Return to Galaxy</button>
        ) : (
          <>
            <button className={`btn ${mode === 'move' ? 'primary' : ''}`} onClick={() => onMode('move')}>Move</button>
            <button className={`btn ${mode === 'fire' ? 'primary' : ''}`} onClick={() => onMode('fire')}>Fire</button>
            <button className="btn gold" disabled={!colony} onClick={onBombard}>Bombard</button>
            <button className="btn danger" disabled={!colony} onClick={onInvade}>Invade</button>
            <button className="btn" onClick={() => dispatch({ type: 'combatAutoResolve' })}>Auto-Resolve</button>
            <button className="btn" onClick={() => dispatch({ type: 'combatEndTurn' })}>End Turn</button>
            <button className="btn danger" onClick={() => dispatch({ type: 'combatRetreat' })}>Retreat</button>
          </>
        )}
      </div>
    </div>
  )
}
