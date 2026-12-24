import { COMPONENT_BY_ID } from '../data'
import { combatExpectedDamage, combatHitChance, fleetCanStellarConvert, type Command, type GameState } from '../sim'

type Props = {
  state: GameState
  dispatch: (c: Command) => void
  onDismiss: () => void
  onFit: () => void
  onCenter: () => void
}

export function CombatHUD({ state, dispatch, onDismiss, onFit, onCenter }: Props) {
  const combat = state.combat
  if (!combat) return null
  const active = combat.ships.find((s) => s.id === combat.activeShipId)
  const target = combat.ships.find((s) => s.id === combat.targetShipId)
  const playerTurn = Boolean(active && active.empireId === state.playerEmpireId && !combat.winnerEmpireId)
  const dist = active && target ? Math.abs(active.x - target.x) + Math.abs(active.y - target.y) : 0
  const readyMount = active?.mounts.find((m) => !m.fired)
  const hit = active && target ? combatHitChance(active, target, dist, readyMount?.range ?? active.range, readyMount) : 0
  const expected = active && target ? combatExpectedDamage(active, target) : 0
  const specialLabel = active?.cloakReady ? (active.cloaked ? 'CLOAK ON' : 'CLOAK') : active?.tractor ? 'TRACTOR' : active?.repair ? 'REPAIR' : 'SPECIAL'
  const logLine = combat.log[0]
  const playerFleet = state.fleets.find((f) => f.empireId === state.playerEmpireId && f.starId === combat.starId)
  const canStellar = Boolean(
    playerFleet &&
      fleetCanStellarConvert(state, playerFleet) &&
      state.colonies.some((c) => c.starId === combat.starId && c.empireId !== state.playerEmpireId),
  )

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
              {ship.unitKind === 'starFortress' ? 'SF' : ship.unitKind === 'battlestation' ? 'BS' : ship.unitKind === 'starbase' ? 'SB' : ship.unitKind === 'missileBase' ? 'MB' : ship.name.slice(0, 3)}
            </span>
          )
        })}
        <span className="muted">R{combat.round}</span>
        <span className="combat-grid-tag">{combat.width}×{combat.height}</span>
      </div>
      <div className="combat-main">
        <div className="combat-stats">
          {active ? (
            <div className="combat-line">
              <b>{combat.riftBattle ? 'Rift' : 'Tactical'}</b>
              {' · '}
              {active.name} · MV {active.moveLeft}/{active.move} · HP {active.hp.toFixed(0)}/{active.maxHp} · SH {active.shields.toFixed(0)}
            </div>
          ) : (
            <div className="combat-line">Awaiting initiative</div>
          )}
          {target && active ? (
            <div className="target-card">
              <b>{target.name}</b>
              <span>RNG {dist}</span>
              <span>HIT {(hit * 100).toFixed(0)}%</span>
              <span>DMG {expected.toFixed(0)}</span>
              <button
                className="btn primary"
                disabled={!playerTurn || dist > active.range}
                onClick={() => dispatch({ type: 'combatFireAll', shipId: active.id, targetId: target.id })}
              >
                Fire
              </button>
            </div>
          ) : (
            <div className="muted combat-hint">{logLine ?? 'Tap a tile to move, tap an enemy for telemetry.'}</div>
          )}
        </div>
        <div className="weapon-bar">
          {combat.winnerEmpireId ? (
            <div className="combat-exit">
              <button className="btn primary combat-return" onClick={onDismiss}>
                {state.colonies.some((c) => c.starId === combat.starId && c.empireId !== state.playerEmpireId) &&
                combat.winnerEmpireId === state.playerEmpireId
                  ? 'Planetary Assault'
                  : 'Return to Galaxy'}
              </button>
            </div>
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
                    {mount.name || COMPONENT_BY_ID[mount.id]?.name}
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
              <button className="btn" onClick={onFit}>FIT</button>
              <button className="btn" onClick={onCenter}>CENTER</button>
              {canStellar ? (
                <button className="btn gold" onClick={() => dispatch({ type: 'fireStellarConverter', fleetId: playerFleet?.id })}>
                  STELLAR CONVERTER
                </button>
              ) : null}
              <button className="btn danger" onClick={() => dispatch({ type: 'combatRetreat' })}>RETREAT</button>
              <button className="btn" onClick={onDismiss}>LEAVE</button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
