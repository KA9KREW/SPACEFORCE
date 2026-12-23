import { useEffect, useState } from 'react'
import { colonyOutput, researchProgress, type Command, type GameState } from '../sim'
import { ColonyPanel } from './ColonyPanel'
import { fullscreenSupported, isFullscreen, toggleFullscreen } from './fullscreen'

export type ActivePanel =
  | null
  | 'system'
  | 'planets'
  | 'fleets'
  | 'surface'
  | 'tech'
  | 'design'
  | 'diplomacy'
  | 'espionage'
  | 'leaders'
  | 'news'
  | 'game'
  | 'pvp'

type Props = {
  state: GameState
  dispatch: (c: Command) => void
  activePanel: ActivePanel
  onPanel: (panel: ActivePanel) => void
  onMuteSfx: () => void
  onMuteMusic: () => void
  onSurface: () => void
  sfxMuted: boolean
  musicMuted: boolean
  blitz?: {
    timerLeft: number
    locked: boolean
    scoreSelf: number
    scoreFoe: number
    hotseatLabel?: string
    onLock: () => void
  }
}

export function HUD({
  state,
  dispatch,
  activePanel,
  onPanel,
  onMuteSfx,
  onMuteMusic,
  onSurface,
  sfxMuted,
  musicMuted,
  blitz,
}: Props) {
  const player = state.empires.find((e) => e.id === state.playerEmpireId)!
  const colonies = state.colonies.filter((c) => c.empireId === player.id)
  const income = colonies.reduce((sum, colony) => sum + colonyOutput(state, colony).credits, 0)
  const research = researchProgress(state, player.id)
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

  const toggle = (panel: ActivePanel) => onPanel(activePanel === panel ? null : panel)

  return (
    <>
      <div className={`status-strip ${activePanel && activePanel !== 'system' ? 'status-hidden' : ''}`}>
        <span className="hud-stat"><i className="hud-ico turn-ico" />T{state.turn}</span>
        {blitz ? <span>{blitz.hotseatLabel ?? 'Blitz'} · {blitz.timerLeft}s</span> : null}
        {blitz ? <span>{Math.round(blitz.scoreSelf)}–{Math.round(blitz.scoreFoe)}</span> : null}
        <span className="hud-stat"><i className="hud-ico bc-ico" />{player.treasury.toFixed(0)} BC <i>+{income.toFixed(0)}</i></span>
        <span className="hud-stat"><i className="hud-ico frt-ico" />Frt {(player.freighters?.total ?? 5) - (player.freighters?.inUse ?? 0)}/{player.freighters?.total ?? 5}</span>
        <span className="research-chip" title={research.tech?.name ?? 'Research'}>
          <i className="hud-ico res-ico" />R {research.tech ? `${Math.round(research.ratio * 100)}%` : '—'}
          <b className="research-bar"><i style={{ width: `${Math.round(research.ratio * 100)}%` }} /></b>
        </span>
        <button className="btn strip-btn" onClick={onMuteSfx}>{sfxMuted ? 'SFX×' : 'SFX'}</button>
        <button className="btn strip-btn" onClick={onMuteMusic}>{musicMuted ? 'MUS×' : 'MUS'}</button>
        {canFullscreen ? (
          <button className="btn strip-btn" onClick={() => void toggleFullscreen().then(() => setFullscreen(isFullscreen()))}>
            {fullscreen ? 'Exit' : 'Full'}
          </button>
        ) : null}
      </div>
      {activePanel === 'system' ? (
        <ColonyPanel state={state} dispatch={dispatch} onClose={() => onPanel(null)} onSurface={onSurface} />
      ) : null}
      <nav className={`cmd-bar ${activePanel && activePanel !== 'system' ? 'cmd-hidden' : ''}`}>
        <div className="cmd-scroll">
          <button className={`btn ${activePanel === 'planets' ? 'primary' : ''}`} onClick={() => toggle('planets')}>Planets</button>
          <button className={`btn ${activePanel === 'fleets' ? 'primary' : ''}`} onClick={() => toggle('fleets')}>Fleets</button>
          <button className={`btn ${activePanel === 'tech' ? 'primary' : ''}`} onClick={() => toggle('tech')}>Tech</button>
          <button className={`btn ${activePanel === 'design' ? 'primary' : ''}`} onClick={() => toggle('design')}>Design</button>
          <button className={`btn ${activePanel === 'diplomacy' || activePanel === 'espionage' ? 'primary' : ''}`} onClick={() => toggle('diplomacy')}>Races</button>
          <button className={`btn ${activePanel === 'leaders' ? 'primary' : ''}`} onClick={() => toggle('leaders')}>Leaders</button>
          <button className={`btn ${activePanel === 'news' ? 'primary' : ''}`} onClick={() => toggle('news')}>News</button>
          <button className={`btn ${activePanel === 'game' ? 'primary' : ''}`} onClick={() => toggle('game')}>Game</button>
          <button className={`btn ${activePanel === 'pvp' ? 'primary' : ''}`} onClick={() => toggle('pvp')}>PvP</button>
        </div>
        {blitz ? (
          <button className="btn primary next-turn" disabled={blitz.locked} onClick={blitz.onLock}>
            {blitz.locked ? 'Locked' : 'Lock In'}
          </button>
        ) : (
          <button className="btn primary next-turn" onClick={() => dispatch({ type: 'endTurn' })}>Next Turn</button>
        )}
      </nav>
      {state.phase === 'victory' ? <div className="banner">Conquest Victory — rival empires have fallen</div> : null}
      {state.phase === 'council' ? <div className="banner">Galactic Council Victory</div> : null}
      {state.phase === 'crisis' ? <div className="banner">Crisis Victory — the Invader Rift is collapsed</div> : null}
      {state.phase === 'defeat' ? <div className="banner">Defeat — the last colony is lost</div> : null}
    </>
  )
}
