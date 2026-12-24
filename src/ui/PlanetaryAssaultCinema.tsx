import { useEffect, useMemo, useRef, useState } from 'react'
import { playSfx } from '../audio/sfx'
import { fleetCanStellarConvert, type Command, type GameState } from '../sim'
import { biomeBackdropUrl } from './biomeBackdrop'
import { ColonySurfaceView } from './ColonySurfaceView'
import { drawAssaultCinema, preloadArmySprites, type CinemaPhase } from './assaultCinemaDraw'
import { readAssaultCinema, type AssaultCinemaKind, type AssaultCinemaView } from './assaultCinemaModel'

type Props = {
  state: GameState
  dispatch: (c: Command) => void
  demo?: AssaultCinemaKind | null
}

type AnimKind = 'idle' | 'salvo' | 'invasion' | 'result'

type Snap = {
  pop: number
  defense: number
  casualties: number
  atk: number
  def: number
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * Math.min(1, Math.max(0, t))
}

export function PlanetaryAssaultCinema({ state, dispatch, demo = null }: Props) {
  const assault = state.assault
  const [startPop, setStartPop] = useState(assault?.pop ?? 0)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<AssaultCinemaView | null>(null)
  const animRef = useRef<AnimKind>('idle')
  const phaseRef = useRef<CinemaPhase>('bombard')
  const progressRef = useRef(0)
  const animStartRef = useRef(0)
  const speedRef = useRef(1)
  const pendingInvade = useRef(false)
  const snapRef = useRef<Snap>({ pop: 0, defense: 0, casualties: 0, atk: 0, def: 0 })
  const [snap, setSnap] = useState<Snap>({ pop: 0, defense: 0, casualties: 0, atk: 0, def: 0 })
  const [speed, setSpeed] = useState(1)
  const [phase, setPhase] = useState<CinemaPhase>('bombard')
  const [anim, setAnim] = useState<AnimKind>('idle')
  const [progress, setProgress] = useState(0)
  const [banner, setBanner] = useState<string | null>(null)
  const autoInvade = useRef(demo === 'invade')
  const demoRef = useRef(demo)
  const view = useMemo(() => (assault ? readAssaultCinema(state, startPop) : null), [state, assault, startPop])
  const assaultFleet = assault ? state.fleets.find((f) => f.id === assault.attackerFleetId) : undefined
  const canStellar = Boolean(assaultFleet && fleetCanStellarConvert(state, assaultFleet))

  useEffect(() => {
    viewRef.current = view
    animRef.current = anim
    phaseRef.current = phase
    speedRef.current = speed
    demoRef.current = demo
  }, [view, anim, phase, speed, demo])

  useEffect(() => {
    setStartPop(assault?.pop ?? 0)
  }, [assault?.colonyId])

  useEffect(() => {
    preloadArmySprites()
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    const stage = stageRef.current
    if (!canvas || !stage) return
    const resize = () => {
      const rect = stage.getBoundingClientRect()
      const mobile = window.innerWidth <= 960 || window.innerHeight <= 520
      const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.5)
      canvas.width = Math.max(1, Math.floor(rect.width * dpr))
      canvas.height = Math.max(1, Math.floor(rect.height * dpr))
      canvas.style.width = `${rect.width}px`
      canvas.style.height = `${rect.height}px`
      const ctx = canvas.getContext('2d')
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    const obs = new ResizeObserver(resize)
    obs.observe(stage)
    return () => obs.disconnect()
  }, [])

  useEffect(() => {
    let raf = 0
    let lastUi = 0
    const tick = (now: number) => {
      const currentAnim = animRef.current
      if (currentAnim === 'salvo' || currentAnim === 'invasion') {
        const dur = (currentAnim === 'salvo' ? 2.6 : 4.4) / speedRef.current
        progressRef.current = Math.min(1, (now - animStartRef.current) / 1000 / dur)
        if (now - lastUi > 50 || progressRef.current >= 1) {
          lastUi = now
          setProgress(progressRef.current)
        }
      }
      const canvas = canvasRef.current
      const stage = stageRef.current
      const ctx = canvas?.getContext('2d')
      const live = viewRef.current
      if (ctx && stage && live) {
        const w = stage.clientWidth
        const h = stage.clientHeight
        const t = currentAnim === 'idle' ? 0.04 : currentAnim === 'result' ? 1 : progressRef.current
        const invade = phaseRef.current === 'invasion'
        const snap = snapRef.current
        drawAssaultCinema(ctx, {
          phase: invade ? 'invasion' : 'bombard',
          t: currentAnim === 'idle' ? 0.04 : t,
          width: w,
          height: h,
          attackerColor: live.attackerColor,
          defenderColor: live.defenderColor,
          attackerFactionId: live.attackerFactionId,
          defenderFactionId: live.defenderFactionId,
          attackerHeavy: live.attackerHeavy,
          defenderHeavy: live.defenderHeavy,
          mixedDemo: demoRef.current === 'invade',
          ships: live.attackerShips,
          shield: live.shield,
          missileBases: live.missileBases,
          attackerTroops: live.attackerTroops,
          defenderTroops: live.defenderTroops,
          attackerAlive: lerp(snap.atk || live.attackerTroops, Math.max(2, (snap.atk || live.attackerTroops) - 1), t),
          defenderAlive: lerp(
            snap.def || Math.min(7, Math.max(4, Math.round(live.defenderTroops / 3))),
            live.captured ? 0 : Math.max(1, Math.round((snap.def || 5) * 0.4)),
            t,
          ),
          shake: currentAnim === 'salvo' && t > 0.18 && t < 0.88 ? 5.5 : currentAnim === 'invasion' && t > 0.32 ? 2.2 : 0,
        })
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  useEffect(() => {
    if ((anim !== 'salvo' && anim !== 'invasion') || progress < 1) return
    if (anim === 'salvo') {
      setAnim('idle')
      setProgress(0)
      progressRef.current = 0
      return
    }
    if (pendingInvade.current) {
      pendingInvade.current = false
      dispatch({ type: 'assaultInvade' })
      return
    }
    if (!assault) return
    if (assault.captured) setBanner('COLONY CAPTURED')
    else if (assault.resolved && !assault.captured) setBanner('FLEET DESTROYED')
    else setBanner('INVASION REPELLED')
    setAnim('result')
  }, [anim, progress, assault, dispatch])

  useEffect(() => {
    const api = window as unknown as {
      __sfCinema?: { phase: string; anim: string; progress: number }
    }
    api.__sfCinema = { phase, anim, progress }
  }, [phase, anim, progress])

  const startBombard = () => {
    if (!view || view.bombarded || view.resolved || anim !== 'idle') return
    const nextSnap = {
      pop: view.pop,
      defense: view.defense,
      casualties: view.casualties,
      atk: view.attackerTroops,
      def: view.defenderTroops,
    }
    snapRef.current = nextSnap
    setSnap(nextSnap)
    progressRef.current = 0
    animStartRef.current = performance.now()
    setProgress(0)
    setPhase('bombard')
    setAnim('salvo')
    dispatch({ type: 'assaultBombard' })
    playSfx('bombard')
    playSfx('laser')
    if (view.shield > 0) playSfx('shield')
    if (view.missileBases > 0) playSfx('missile')
    window.setTimeout(() => playSfx('explode'), 700)
  }

  const launchInvasion = () => {
    if (!view || view.resolved || view.attackerTroops <= 0) return
    if (anim === 'salvo' || anim === 'invasion') return
    const nextSnap = {
      pop: view.pop,
      defense: view.defense,
      casualties: view.casualties,
      atk: view.attackerTroops,
      def: Math.min(8, Math.max(3, Math.round(view.defenderTroops / 3))),
    }
    snapRef.current = nextSnap
    setSnap(nextSnap)
    progressRef.current = 0
    animStartRef.current = performance.now()
    pendingInvade.current = true
    setProgress(0)
    setBanner(null)
    setPhase('invasion')
    setAnim('invasion')
    playSfx('missile')
    playSfx('plasma')
    window.setTimeout(() => playSfx('laser'), 900)
    window.setTimeout(() => playSfx('explode'), 1800)
  }

  useEffect(() => {
    if (!autoInvade.current || !view?.playerIsAttacker) return
    if (anim !== 'idle' || phase !== 'bombard') return
    const id = window.setTimeout(() => {
      autoInvade.current = false
      launchInvasion()
    }, 240)
    return () => window.clearTimeout(id)
  }, [anim, phase, view?.playerIsAttacker])

  useEffect(() => {
    if (!view || view.playerIsAttacker || anim !== 'idle') return
    const id = window.setTimeout(() => {
      if (!view.bombarded && !view.resolved) startBombard()
      else if (!view.resolved) launchInvasion()
    }, 480)
    return () => window.clearTimeout(id)
  }, [view?.playerIsAttacker, view?.bombarded, view?.resolved, anim])

  if (!assault || !view) return null

  const t = anim === 'salvo' || anim === 'invasion' ? progress : 1
  const showPop = anim === 'salvo' ? lerp(snap.pop, view.pop, t) : view.pop
  const showDef = anim === 'salvo' ? lerp(snap.defense, view.defense, t) : view.defense
  const showCas = anim === 'salvo' ? lerp(snap.casualties, view.casualties, t) : view.casualties
  const atkEnd = view.captured ? Math.max(1, view.attackerTroops - 1) : view.resolved ? 0 : view.attackerTroops
  const defEnd = view.captured ? 0 : view.defenderTroops
  const atkShow = anim === 'invasion' || anim === 'result' ? lerp(snap.atk, atkEnd, anim === 'result' ? 1 : t) : view.attackerTroops
  const defShow = anim === 'invasion' || anim === 'result' ? lerp(snap.def, defEnd, anim === 'result' ? 1 : t) : view.defenderTroops
  const busy = anim === 'salvo' || anim === 'invasion'
  const canAct = view.playerIsAttacker && !view.resolved && !busy

  return (
    <div className="assault-cinema" data-cinema-phase={phase} data-cinema-anim={anim}>
      <div className="assault-cinema-frame">
        <header className="assault-cinema-head">
          <div>
            <div className="assault-kicker">Planetary Assault Cinema</div>
            <h2>{view.planetName}</h2>
            <div className="muted">
              {view.starName} · {view.attackerName} vs {view.defenderName}
            </div>
          </div>
          <div className="assault-speed">
            <button className={`btn ${speed === 2 ? 'gold' : ''}`} onClick={() => setSpeed((s) => (s === 2 ? 1 : 2))}>
              2×
            </button>
            <button
              className="btn"
              onClick={() => {
                progressRef.current = 1
                animStartRef.current = performance.now() - 10_000
                setProgress(1)
                if (anim === 'invasion' && pendingInvade.current) {
                  pendingInvade.current = false
                  dispatch({ type: 'assaultInvade' })
                }
                setAnim(anim === 'invasion' ? 'result' : 'idle')
              }}
              disabled={!busy}
            >
              SKIP
            </button>
          </div>
        </header>

        <div className="assault-stage" ref={stageRef}>
          {phase === 'bombard' ? (
            <ColonySurfaceView biome={view.biome} buildings={view.colonyBuildings} pop={view.pop} interactive={false} />
          ) : (
            <img className="assault-planetscape" src={biomeBackdropUrl(view.biome)} alt="" />
          )}
          <div className="assault-vignette" />
          <canvas ref={canvasRef} className="assault-fx" />
          {banner ? <div className="assault-banner">{banner}</div> : null}
        </div>

        {phase === 'bombard' ? (
          <div className="assault-telemetry">
            <div>
              <span>Population</span>
              <b>{showPop.toFixed(1)}</b>
            </div>
            <div>
              <span>Buildings / Factories</span>
              <b>
                {view.buildings} / {view.factories}
              </b>
            </div>
            <div>
              <span>Defense / Shield</span>
              <b>
                {showDef.toFixed(0)} / {view.shield.toFixed(0)}
              </b>
            </div>
            <div>
              <span>Bombardment Casualties</span>
              <b>{showCas.toFixed(1)}</b>
            </div>
          </div>
        ) : (
          <div className="assault-battle-tele">
            <div className="assault-side">
              <span style={{ color: view.attackerColor }}>{view.attackerName}</span>
              <b>{atkShow.toFixed(0)}</b>
              <i
                style={{
                  width: `${Math.max(6, (atkShow / Math.max(1, view.attackerTroops)) * 100)}%`,
                  background: view.attackerColor,
                }}
              />
            </div>
            <div className="assault-mods">
              {view.modifiers.map((mod) => (
                <div key={mod.label}>
                  <em>{mod.label}</em>
                  <span>{mod.attacker}</span>
                  <span>{mod.defender}</span>
                </div>
              ))}
              <div className="assault-power">
                Ground {view.attackPower.toFixed(0)} vs Defense {(anim === 'invasion' || anim === 'result' ? snap.defense : view.defensePower).toFixed(0)}
              </div>
            </div>
            <div className="assault-side right">
              <span style={{ color: view.defenderColor }}>{view.defenderName}</span>
              <b>{defShow.toFixed(0)}</b>
              <i
                style={{
                  width: `${Math.max(6, (defShow / Math.max(1, view.defenderTroops)) * 100)}%`,
                  background: view.defenderColor,
                }}
              />
            </div>
          </div>
        )}

        <div className="assault-log muted">{(view.log[0] ?? '').replace(/(\d+\.\d{2,})/g, (n) => Number(n).toFixed(0))}</div>

        <footer className="assault-actions">
          {phase === 'bombard' ? (
            <>
              <button className="btn gold" disabled={!canAct || view.bombarded} onClick={startBombard}>
                BOMBARD
              </button>
              <button className="btn danger" disabled={!canAct || view.attackerTroops <= 0} onClick={launchInvasion}>
                LAUNCH INVASION
              </button>
              {canStellar ? (
                <button
                  className="btn gold"
                  disabled={!canAct}
                  onClick={() => dispatch({ type: 'fireStellarConverter', fleetId: assault?.attackerFleetId, planetId: assault?.planetId })}
                >
                  STELLAR CONVERTER
                </button>
              ) : null}
            </>
          ) : (
            <button
              className="btn danger"
              disabled={!canAct || view.attackerTroops <= 0 || Boolean(banner && view.captured)}
              onClick={launchInvasion}
            >
              LAUNCH INVASION
            </button>
          )}
          <button
            className="btn primary"
            onClick={() => {
              pendingInvade.current = false
              dispatch({ type: 'assaultLeave' })
            }}
          >
            {view.resolved || banner ? 'CONTINUE TO GALAXY' : 'CEASE FIRE / CLOSE'}
          </button>
        </footer>
      </div>
    </div>
  )
}
