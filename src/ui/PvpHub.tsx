import { useEffect, useMemo, useState } from 'react'
import { FACTIONS } from '../data'
import {
  BLITZ_TURN_TIMERS,
  defaultRuleset,
  type BlitzReplay,
  type BlitzRuleset,
  type BlitzTurnTimer,
} from '../sim'
import { createPrivateRoom, fetchDaily, submitDailyScore } from '../net/api'
import { isLivePvpConfigured } from '../net/config'
import { identityTier, loadIdentity, saveIdentity, type LocalIdentity } from '../net/identity'
import { demoReplay, loadLocalDaily, loadLocalReplays, saveLocalDaily, todayDaily } from '../net/local'
import { connectQueue } from '../net/socket'

export type PvpLaunch =
  | { kind: 'practice'; ruleset: BlitzRuleset; seed: number }
  | { kind: 'hotseat'; ruleset: BlitzRuleset; seed: number }
  | { kind: 'daily'; ruleset: BlitzRuleset; seed: number; dayKey: string }
  | { kind: 'live'; ruleset: BlitzRuleset; code: string; slot: 0 | 1 }
  | { kind: 'replay'; replay: BlitzReplay }

type Props = {
  onBack: () => void
  onLaunch: (launch: PvpLaunch) => void
  onRanks: () => void
}

export function PvpHub({ onBack, onLaunch, onRanks }: Props) {
  const live = isLivePvpConfigured()
  const [identity, setIdentity] = useState<LocalIdentity>(() => loadIdentity())
  const [timer, setTimer] = useState<BlitzTurnTimer>(60)
  const [turnCap, setTurnCap] = useState(50)
  const [roomCode, setRoomCode] = useState('')
  const [queueMsg, setQueueMsg] = useState('')
  const [queued, setQueued] = useState(false)
  const daily = useMemo(() => todayDaily(), [])
  const localDaily = loadLocalDaily().filter((row) => row.dayKey === daily.dayKey)
  const [remoteDaily, setRemoteDaily] = useState(localDaily)

  useEffect(() => {
    void fetchDaily(daily.dayKey).then((rows) => {
      if (rows.length) {
        setRemoteDaily(
          rows.map((r) => ({
            dayKey: r.day_key,
            playerId: r.player_id,
            handle: r.handle ?? r.player_id,
            score: r.score,
            turns: r.turns,
            faction: r.faction,
          })),
        )
      }
    })
  }, [daily.dayKey])

  const ruleset = (mode: BlitzRuleset['mode']): BlitzRuleset => ({
    ...defaultRuleset(mode),
    turnTimer: timer,
    turnCap,
  })

  const saveHandle = (handle: string) => {
    const next = { ...identity, handle: handle.slice(0, 18) || 'Commander' }
    setIdentity(next)
    saveIdentity(next)
  }

  const quickRanked = () => {
    if (!live) {
      setQueueMsg('Live queue needs VITE_PVP_API_URL. Starting AI Blitz practice instead.')
      onLaunch({ kind: 'practice', ruleset: ruleset('practice'), seed: (Math.random() * 0xffffffff) >>> 0 })
      return
    }
    const ws = connectQueue(identity, {
      onMatched: (code, slot) => {
        ws?.close()
        onLaunch({ kind: 'live', ruleset: ruleset('ranked'), code, slot })
      },
      onQueued: (waiting) => setQueueMsg(`Queued · ${waiting} waiting · window expands while you wait`),
      onError: (message) => setQueueMsg(message),
    })
    ws?.addEventListener('open', () => {
      ws.send(JSON.stringify({ type: 'enqueue' }))
      setQueued(true)
      setQueueMsg('Searching for a Glicko-2 match…')
    })
  }

  const createRoom = async () => {
    if (!live) {
      onLaunch({ kind: 'hotseat', ruleset: ruleset('hotseat'), seed: (Math.random() * 0xffffffff) >>> 0 })
      return
    }
    const created = await createPrivateRoom(ruleset('private'))
    if (!created) {
      setQueueMsg('Could not create a live room. Use Hotseat practice.')
      return
    }
    onLaunch({ kind: 'live', ruleset: ruleset('private'), code: created.code, slot: 0 })
  }

  const joinRoom = () => {
    const code = roomCode.trim().toUpperCase()
    if (code.length !== 6) {
      setQueueMsg('Enter a 6-character room code.')
      return
    }
    if (!live) {
      setQueueMsg('Joining live rooms needs the Cloudflare Worker. Hotseat is available offline.')
      return
    }
    onLaunch({ kind: 'live', ruleset: ruleset('private'), code, slot: 1 })
  }

  return (
    <div className="menu">
      <div className="setup pvp-hub">
        <h2>PvP / Ranked</h2>
        {!live ? (
          <div className="offline-banner">
            Live Cloudflare matchmaking is offline. Daily Seed, Hotseat / AI Blitz, local replays, and Caster Mode still run on GitHub Pages.
            Set <code>VITE_PVP_API_URL</code> after deploying the Worker (see CLOUDFLARE_DEPLOY.md).
          </div>
        ) : (
          <div className="offline-banner live">Connected to {import.meta.env.VITE_PVP_API_URL}</div>
        )}
        <div className="row" style={{ marginBottom: 10 }}>
          <label className="field">
            Handle
            <input value={identity.handle} onChange={(e) => saveHandle(e.target.value)} maxLength={18} />
          </label>
          <div className="field">
            <label>Rating</label>
            <div className="tier-badge">{identityTier(identity)} · {Math.round(identity.rating.rating)}</div>
          </div>
          <div className="field">
            <label>Turn Timer</label>
            <select value={timer} onChange={(e) => setTimer(Number(e.target.value) as BlitzTurnTimer)}>
              {BLITZ_TURN_TIMERS.map((n) => (
                <option key={n} value={n}>{n}s</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Turn Cap</label>
            <input type="number" min={10} max={80} value={turnCap} onChange={(e) => setTurnCap(Number(e.target.value) || 50)} />
          </div>
        </div>
        <div className="pvp-grid">
          <section>
            <h3>Quick Ranked</h3>
            <p className="muted">Glicko-2 expanding window starts at ±100 and widens until a fair match is found.</p>
            <button className="btn primary" onClick={quickRanked}>{queued ? 'Searching…' : 'Find Ranked Match'}</button>
            {queueMsg ? <p className="muted">{queueMsg}</p> : null}
          </section>
          <section>
            <h3>Private Tournament</h3>
            <p className="muted">Create a 6-character room or join a friend. Draft / Ban, then simultaneous Blitz turns.</p>
            <div className="row">
              <button className="btn" onClick={() => void createRoom()}>{live ? 'Create Room' : 'Hotseat Blitz'}</button>
              <input value={roomCode} onChange={(e) => setRoomCode(e.target.value.toUpperCase())} maxLength={6} placeholder="CODE" />
              <button className="btn" onClick={joinRoom}>Join</button>
            </div>
          </section>
          <section>
            <h3>Daily Seed Solo Ladder</h3>
            <p className="muted">Today {daily.dayKey} · seed {daily.seed}. Playable immediately, even offline.</p>
            <button
              className="btn gold"
              onClick={() => onLaunch({ kind: 'daily', ruleset: ruleset('daily'), seed: daily.seed, dayKey: daily.dayKey })}
            >
              Play Daily Seed
            </button>
            <div className="list">
              {(remoteDaily.length ? remoteDaily : localDaily).slice(0, 5).map((row) => (
                <div key={`${row.playerId}-${row.score}`} className="chip">
                  <span>{row.handle}</span>
                  <span>{Math.round(row.score)} · {row.faction}</span>
                </div>
              ))}
            </div>
          </section>
          <section>
            <h3>Practice & Caster</h3>
            <div className="pvp-actions">
              <button className="btn" onClick={() => onLaunch({ kind: 'practice', ruleset: ruleset('practice'), seed: (Math.random() * 0xffffffff) >>> 0 })}>
                AI Blitz Practice
              </button>
              <button className="btn" onClick={() => onLaunch({ kind: 'hotseat', ruleset: ruleset('hotseat'), seed: (Math.random() * 0xffffffff) >>> 0 })}>
                Local 1v1 Hotseat
              </button>
              <button className="btn primary" onClick={() => onLaunch({ kind: 'replay', replay: demoReplay() })}>
                YouTube Caster Demo
              </button>
              <button className="btn" onClick={onRanks}>Global Rank & Balance</button>
            </div>
            <p className="muted">Saved replays: {loadLocalReplays().length}. Factions: {FACTIONS.map((f) => f.shortName).join(', ')}</p>
          </section>
        </div>
        <div className="row" style={{ marginTop: 12 }}>
          <button className="btn" onClick={onBack}>Back</button>
        </div>
      </div>
    </div>
  )
}

export function recordDailyResult(dayKey: string, score: number, turns: number, faction: string) {
  const identity = loadIdentity()
  saveLocalDaily({ dayKey, playerId: identity.id, handle: identity.handle, score, turns, faction })
  void submitDailyScore({ playerId: identity.id, handle: identity.handle, score, turns, faction, dayKey })
}
