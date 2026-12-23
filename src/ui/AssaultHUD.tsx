import type { Command, GameState } from '../sim'

type Props = {
  state: GameState
  dispatch: (c: Command) => void
  onBombard: () => void
  onInvade: () => void
}

export function AssaultHUD({ state, dispatch, onBombard, onInvade }: Props) {
  const assault = state.assault
  if (!assault) return null
  const planet = state.stars.flatMap((s) => s.planets).find((p) => p.id === assault.planetId)
  const fleet = state.fleets.find((f) => f.id === assault.attackerFleetId)
  const troops = fleet?.ships.filter((s) => s.hullId !== 'scout' && s.hullId !== 'colony' && s.hullId !== 'outpost').length ?? 0
  return (
    <div className="combat-hud">
      <div className="combat-stats">
        <h3>Planetary Assault</h3>
        <div>{planet?.name} · Defense {assault.defense.toFixed(0)} · Pop {assault.pop.toFixed(1)}</div>
        <div className="muted">Attacker troops {troops} · Missile bases {assault.missileBases} · Star bases {assault.starBases}</div>
        <div className="combat-log">
          {assault.log.slice(0, 4).map((line, i) => (
            <div key={`${line}-${i}`}>{line}</div>
          ))}
        </div>
        {assault.captured ? <div className="banner-inline">Colony captured</div> : null}
      </div>
      <div className="row">
        {!assault.resolved ? (
          <>
            <button className="btn gold" disabled={assault.bombarded} onClick={onBombard}>BOMBARD</button>
            <button className="btn danger" disabled={troops <= 0} onClick={onInvade}>INVADE</button>
          </>
        ) : null}
        <button className="btn" onClick={() => dispatch({ type: 'assaultLeave' })}>LEAVE</button>
      </div>
    </div>
  )
}
