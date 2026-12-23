import { useEffect, useState } from 'react'
import type { Command, GameState } from '../sim'
import { ColonyPanel } from './ColonyPanel'
import { fullscreenSupported, isFullscreen, toggleFullscreen } from './fullscreen'

type Props = {
  state: GameState
  dispatch: (c: Command) => void
  onMenu: () => void
  onSaveLoad: () => void
  onTech: () => void
  onDesign: () => void
  onDiplo: () => void
  onNews: () => void
  onEspionage: () => void
  onLeaders: () => void
  onMuteSfx: () => void
  onMuteMusic: () => void
  sfxMuted: boolean
  musicMuted: boolean
}

export function HUD({
  state,
  dispatch,
  onMenu,
  onSaveLoad,
  onTech,
  onDesign,
  onDiplo,
  onNews,
  onEspionage,
  onLeaders,
  onMuteSfx,
  onMuteMusic,
  sfxMuted,
  musicMuted,
}: Props) {
  const player = state.empires.find((e) => e.id === state.playerEmpireId)!
  const canFullscreen = fullscreenSupported()
  const [fullscreen, setFullscreen] = useState(() => isFullscreen())

  useEffect(() => {
    const sync = () => setFullscreen(isFullscreen())
    document.addEventListener('fullscreenchange', sync)
    document.addEventListener('webkitfullscreenchange', sync)
    return () => {
      document.removeEventListener('fullscreenchange', sync)
      document.removeEventListener('webkitfullscreenchange', sync)
    }
  }, [])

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
          <button className="btn" onClick={onDiplo}>Diplomacy</button>
          <button className="btn" onClick={onEspionage}>Espionage</button>
          <button className="btn" onClick={onLeaders}>Leaders</button>
          <button className="btn" onClick={onNews}>News Log</button>
          <button className="btn" onClick={onMuteSfx}>{sfxMuted ? 'SFX Off' : 'SFX On'}</button>
          <button className="btn" onClick={onMuteMusic}>{musicMuted ? 'Music Off' : 'Music On'}</button>
          {canFullscreen ? (
            <button className="btn" onClick={() => void toggleFullscreen().then(() => setFullscreen(isFullscreen()))}>
              {fullscreen ? 'Exit Full' : 'Fullscreen'}
            </button>
          ) : null}
          <button className="btn" onClick={onSaveLoad}>Save / Load</button>
          <button className="btn" onClick={onMenu}>Menu</button>
          <button className="btn primary" onClick={() => dispatch({ type: 'endTurn' })}>End Turn</button>
        </div>
      </div>
      <ColonyPanel state={state} dispatch={dispatch} />
      <div className="log">
        {state.log.slice(0, 8).map((entry, i) => (
          <div key={`${entry.turn}-${i}`}>T{entry.turn}: {entry.text}</div>
        ))}
      </div>
      {state.phase === 'victory' ? <div className="banner">Conquest Victory — rival empires have fallen</div> : null}
      {state.phase === 'council' ? <div className="banner">Galactic Council Victory</div> : null}
      {state.phase === 'crisis' ? <div className="banner">Crisis Victory — the Invader Rift is collapsed</div> : null}
      {state.phase === 'defeat' ? <div className="banner">Defeat — the last colony is lost</div> : null}
    </>
  )
}
