import type { Command, GameState } from '../sim'
import { ColonyPanel } from './ColonyPanel'

type Props = {
  state: GameState
  dispatch: (c: Command) => void
  onMenu: () => void
  onSaveLoad: () => void
  onTech: () => void
  onDesign: () => void
}

export function HUD({ state, dispatch, onMenu, onSaveLoad, onTech, onDesign }: Props) {
  const player = state.empires.find((e) => e.id === state.playerEmpireId)!
  return (
    <>
      <div className="hud-top">
        <div className="row">
          <div className="stat"><span>Turn</span><b>{state.turn}</b></div>
          <div className="stat"><span>Treasury</span><b>{player.treasury.toFixed(0)}</b></div>
          <div className="stat"><span>Research</span><b>{player.research.toFixed(0)}</b></div>
        </div>
        <div className="row">
          <button className="btn" onClick={onTech}>Tech</button>
          <button className="btn" onClick={onDesign}>Designer</button>
          <button className="btn" onClick={onSaveLoad}>Save / Load</button>
          <button className="btn" onClick={onMenu}>Menu</button>
          <button className="btn primary" onClick={() => dispatch({ type: 'endTurn' })}>End Turn</button>
        </div>
      </div>
      <ColonyPanel state={state} dispatch={dispatch} />
      <div className="log panel">
        {state.log.slice(0, 8).map((entry, i) => (
          <div key={`${entry.turn}-${i}`}>T{entry.turn}: {entry.text}</div>
        ))}
      </div>
      {state.phase === 'victory' ? <div className="banner">Victory — rival empires have fallen</div> : null}
      {state.phase === 'defeat' ? <div className="banner">Defeat — the last colony is lost</div> : null}
    </>
  )
}
