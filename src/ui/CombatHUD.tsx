import { COMPONENT_BY_ID } from '../data'
import { combatExpectedDamage, combatHitChance, type Command, type GameState } from '../sim'

type Props = {
  state: GameState
  dispatch: (c: Command) => void
  onDismiss: () => void
}

export function CombatHUD({ state, dispatch, onDismiss }: Props) {
  const combat = state.combat
  if (!combat) return null
  const active = combat.ships.find((s) => s.id === combat.activeShipId)
  const target = combat.ships.find((s) => s.id === combat.targetShipId)
  const playerTurn = Boolean(active && active.empireId === state.playerEmpireId && !combat.winnerEmpireId)
  const dist = active && target ? Math.abs(active.x - target.x) + Math.abs(active.y - target.y) : 0
  const hit = active && target ? combatHitChance(active, target) : 0
  const expected = active && target ? combatExpectedDamage(active, target) : 0
  const specialLabel = active?.cloakReady ? (active.cloaked ? 'CLOAK ON' : 'CLOAK') : active?.tractor ? 'TRACTOR' : active?.repair ? 'REPAIR' : 'SPECIAL'

  return (
    <div className="combat-hud moo-combat">
      <div className="initiative-strip">
        {combat.initiativeOrder.map((id) => {
          const ship = combat.ships.find((s) => s.id === id)
          if (!ship || ship.hp <= 0) return null
          const empire = state.empires.find((e) => e.id === ship.empireId)
          return (
            <span
              key={id}
              className={`init-pip ${ship.id === combat.activeShipId ? 'active' : ''} ${ship.acted ? 'acted' : ''}`}
              style={{ borderColor: empire?.color ?? '#7ef0ff' }}
              title={ship.name}
            >
              {ship.unitKind === 'starbase' ? 'SB' : ship.name.slice(0, 3)}
            </span>
          )
        })}
        <span className="muted">R{combat.round}</span>
      </div>
      <div className="combat-main">
        <div className="combat-stats">
          <h3>{combat.riftBattle ? 'Rift Portal Assault' : 'Tactical Combat'}</h3>
          {active ? (
            <div>
              {active.name} · MV {active.moveLeft}/{active.move} · HP {active.hp.toFixed(0)}/{active.maxHp} · SH {active.shields.toFixed(0)}
            </div>
          ) : (
            <div>Awaiting initiative</div>
          )}
          {target && active ? (
            <div className="target-card">
              <b>{target.name}</b>
              <div className="tel-bars">
                <span>SH <i style={{ width: `${target.maxShields ? (target.shields / target.maxShields) * 100 : 0}%` }} /></span>
                <span>AR {target.armor}</span>
                <span>ST <i className="hp" style={{ width: `${(target.hp / target.maxHp) * 100}%` }} /></span>
              </div>
              <div>RNG {dist} · HIT {(hit * 100).toFixed(0)}% · DMG {expected.toFixed(0)}</div>
              <button
                className="btn primary"
                disabled={!playerTurn || dist > active.range}
                onClick={() => dispatch({ type: 'combatFireAll', shipId: active.id, targetId: target.id })}
              >
                Fire
              </button>
            </div>
          ) : (
            <div className="muted">Tap a tile to move, tap an enemy for telemetry.</div>
          )}
          <div className="combat-log">
            {combat.log.slice(0, 3).map((line, i) => (
              <div key={`${line}-${i}`}>{line}</div>
            ))}
          </div>
        </div>
        <div className="weapon-bar">
          {combat.winnerEmpireId ? (
            <button className="btn primary" onClick={onDismiss}>
              {state.colonies.some((c) => c.starId === combat.starId && c.empireId !== state.playerEmpireId) &&
              combat.winnerEmpireId === state.playerEmpireId
                ? 'Planetary Assault'
                : 'Return to Galaxy'}
            </button>
          ) : (
            <>
              {(active?.mounts ?? []).map((mount, index) => {
                const inRange = Boolean(target && active && Math.abs(active.x - target.x) + Math.abs(active.y - target.y) <= mount.range)
                return (
                  <button
                    key={`${mount.id}-${index}`}
                    className={`btn weapon-mount ${inRange && !mount.fired ? 'in-range' : ''}`}
                    disabled={!playerTurn || !target || mount.fired || !inRange}
                    onClick={() => active && target && dispatch({ type: 'combatFire', shipId: active.id, targetId: target.id, mountIndex: index })}
                  >
                    {COMPONENT_BY_ID[mount.id]?.name ?? mount.name}
                    {mount.fired ? ' · spent' : inRange ? ' · ready' : ' · out'}
                  </button>
                )
              })}
              <button
                className="btn gold"
                disabled={!playerTurn || !target}
                onClick={() => active && target && dispatch({ type: 'combatFireAll', shipId: active.id, targetId: target.id })}
              >
                FIRE ALL
              </button>
              <button
                className="btn"
                disabled={!playerTurn}
                onClick={() => active && dispatch({ type: 'combatSpecial', shipId: active.id, targetId: target?.id })}
              >
                {specialLabel}
              </button>
              <button className="btn" disabled={!playerTurn} onClick={() => dispatch({ type: 'combatWait' })}>WAIT</button>
              <button className="btn primary" disabled={!playerTurn} onClick={() => dispatch({ type: 'combatDone' })}>DONE</button>
              <button className="btn" onClick={() => dispatch({ type: 'combatAutoResolve' })}>AUTO</button>
              <button className="btn danger" onClick={() => dispatch({ type: 'combatRetreat' })}>RETREAT</button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
