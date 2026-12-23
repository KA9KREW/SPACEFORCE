import type { Command, GameState } from '../sim'

type Props = { state: GameState; dispatch: (c: Command) => void }

export function AssaultHUD({ state, dispatch }: Props) {
  const assault = state.assault
  if (!assault) return null
  const planet = state.stars.flatMap((s) => s.planets).find((p) => p.id === assault.planetId)
  return (
    <div className="combat-hud">
      <div>
        <h3>Planetary Assault</h3>
        <div>{planet?.name} · Defense {assault.defense.toFixed(0)} · Pop {assault.pop.toFixed(1)}</div>
        <div className="muted">Missile bases {assault.missileBases} · Star bases {assault.starBases}</div>
        <div className="muted">{assault.log[0]}</div>
      </div>
      <div className="row">
        {!assault.resolved ? (
          <>
            <button className="btn gold" disabled={assault.bombarded} onClick={() => dispatch({ type: 'assaultBombard' })}>Bombard</button>
            <button className="btn danger" onClick={() => dispatch({ type: 'assaultInvade' })}>Invade</button>
          </>
        ) : null}
        <button className="btn" onClick={() => dispatch({ type: 'assaultLeave' })}>Leave Orbit</button>
      </div>
    </div>
  )
}
