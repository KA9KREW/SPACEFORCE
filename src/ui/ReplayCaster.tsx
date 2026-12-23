import { useEffect, useMemo, useState } from 'react'
import {
  empireScore,
  reconstructReplay,
  viewForFog,
  BLITZ_P1,
  BLITZ_P2,
  type BlitzReplay,
  type GameState,
} from '../sim'
import { GalaxyCanvas } from './GalaxyCanvas'

type FogView = 'p1' | 'p2' | 'omniscient'
type Speed = 1 | 2 | 4

type Props = {
  replay: BlitzReplay
  onClose: () => void
}

export function ReplayCaster({ replay, onClose }: Props) {
  const maxTurn = replay.turnActions.length
  const [turn, setTurn] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState<Speed>(1)
  const [fog, setFog] = useState<FogView>('omniscient')

  const raw: GameState = useMemo(() => reconstructReplay(replay, turn), [replay, turn])
  const view = useMemo(() => viewForFog(raw, fog), [raw, fog])
  const s1 = empireScore(raw, BLITZ_P1)
  const s2 = empireScore(raw, BLITZ_P2)
  const total = Math.max(1, s1.total + s2.total)

  useEffect(() => {
    if (!playing) return
    const id = window.setInterval(() => {
      setTurn((prev) => {
        if (prev >= maxTurn) {
          setPlaying(false)
          return prev
        }
        return prev + 1
      })
    }, 900 / speed)
    return () => window.clearInterval(id)
  }, [playing, speed, maxTurn])

  return (
    <>
      <GalaxyCanvas state={view} menuMode={false} onHover={() => undefined} onClick={() => undefined} />
      <div className="overlay">
        <div className="caster-bar">
          <div className="score-bar" title="Empire Score">
            <i style={{ width: `${(s1.total / total) * 100}%`, background: raw.empires.find((e) => e.id === BLITZ_P1)?.color }} />
            <b>{Math.round(s1.total)}</b>
            <span>vs</span>
            <b>{Math.round(s2.total)}</b>
            <i className="right" style={{ width: `${(s2.total / total) * 100}%`, background: raw.empires.find((e) => e.id === BLITZ_P2)?.color }} />
          </div>
          <div className="row">
            <button className="btn" onClick={() => setPlaying((p) => !p)}>{playing ? 'Pause' : 'Play'}</button>
            {([1, 2, 4] as Speed[]).map((n) => (
              <button key={n} className={`btn ${speed === n ? 'primary' : ''}`} onClick={() => setSpeed(n)}>{n}x</button>
            ))}
            <label className="field caster-scrub">
              Turn {turn}/{maxTurn}
              <input type="range" min={0} max={maxTurn} value={turn} onChange={(e) => setTurn(Number(e.target.value))} />
            </label>
            <button className={`btn ${fog === 'p1' ? 'primary' : ''}`} onClick={() => setFog('p1')}>Player 1</button>
            <button className={`btn ${fog === 'p2' ? 'primary' : ''}`} onClick={() => setFog('p2')}>Player 2</button>
            <button className={`btn ${fog === 'omniscient' ? 'primary' : ''}`} onClick={() => setFog('omniscient')}>Omniscient Caster</button>
            <button className="btn" onClick={onClose}>Close</button>
          </div>
          <div className="muted">
            {replay.players[0].handle} ({replay.players[0].factionId}) vs {replay.players[1].handle} ({replay.players[1].factionId}) · seed {replay.seed}
          </div>
        </div>
      </div>
    </>
  )
}
