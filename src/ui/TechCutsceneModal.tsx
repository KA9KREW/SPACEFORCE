import { useEffect, useMemo, useRef } from 'react'
import { TECH_FIELDS, techById, techUnlocks, type TechField } from '../data'
import type { Command, GameState, TechCutscene } from '../sim'
import { biomeBackdropUrl } from './biomeBackdrop'

type Props = {
  state: GameState
  dispatch: (c: Command) => void
  skipAll: boolean
  onSkipAll: (next: boolean) => void
  onChooseTech: () => void
}

const FIELD_TINT: Record<TechField, string> = {
  computers: '#7ef0ff',
  construction: '#f4c56a',
  force: '#c9a6ff',
  planetology: '#7dffb0',
  propulsion: '#7ab8ff',
  weapons: '#ff8a6a',
}

function fieldName(field: TechField) {
  return TECH_FIELDS.find((item) => item.id === field)?.name ?? field
}

function headline(scene: TechCutscene) {
  if (scene.kind === 'research') return 'RESEARCH BREAKTHROUGH'
  if (scene.kind === 'spy_theft') return 'TECHNOLOGY STOLEN'
  if (scene.kind === 'spy_breach') return 'SECURITY BREACH'
  if (scene.kind === 'spy_sabotage') return `SABOTAGE — ${scene.colonyName ?? 'Colony'}`
  return `TECHNOLOGY SALVAGED — ${scene.colonyName ?? 'Colony'}`
}

function statusLabel(scene: TechCutscene) {
  if (scene.status === 'undetected') return 'UNDETECTED'
  if (scene.status === 'framed') return 'BLAME FRAMED'
  if (scene.status === 'breach') return 'SECURITY BREACH'
  return null
}

function CutsceneCanvas({ scene }: { scene: TechCutscene }) {
  const ref = useRef<HTMLCanvasElement | null>(null)
  const field = techById(scene.techIds[0] ?? '')?.field ?? 'computers'
  const tint = scene.kind === 'spy_theft' || scene.kind === 'spy_breach' || scene.kind === 'spy_sabotage' ? '#ff6b7a' : FIELD_TINT[field]

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let frame = 0
    let raf = 0
    const particles = Array.from({ length: 48 }, (_, i) => ({
      x: (i * 47) % 100,
      y: (i * 29) % 100,
      s: 0.4 + (i % 5) * 0.18,
      v: 0.12 + (i % 7) * 0.04,
    }))

    const draw = () => {
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      ctx.clearRect(0, 0, w, h)
      const t = frame / 60
      const cx = w * (scene.kind === 'invasion_salvage' ? 0.28 : 0.5)
      const cy = h * 0.46

      if (scene.kind === 'research') {
        for (let i = 0; i < 4; i += 1) {
          ctx.beginPath()
          ctx.strokeStyle = `${tint}${i === 0 ? 'cc' : '66'}`
          ctx.lineWidth = 1.4
          ctx.arc(cx, cy, 28 + i * 22 + Math.sin(t * 1.4 + i) * 4, 0, Math.PI * 2)
          ctx.stroke()
        }
        const scan = ((t * 70) % (h + 40)) - 20
        const beam = ctx.createLinearGradient(0, scan - 18, 0, scan + 18)
        beam.addColorStop(0, 'rgba(126,240,255,0)')
        beam.addColorStop(0.5, 'rgba(126,240,255,0.38)')
        beam.addColorStop(1, 'rgba(126,240,255,0)')
        ctx.fillStyle = beam
        ctx.fillRect(0, scan - 18, w, 36)
      }

      if (scene.kind === 'spy_theft' || scene.kind === 'spy_breach' || scene.kind === 'spy_sabotage') {
        ctx.strokeStyle = scene.kind === 'spy_breach' ? 'rgba(255,107,122,0.28)' : 'rgba(126,240,255,0.22)'
        ctx.lineWidth = 1
        for (let x = 0; x < w; x += 28) {
          ctx.beginPath()
          ctx.moveTo(x + ((t * 40) % 28), 0)
          ctx.lineTo(x + ((t * 40) % 28) - 40, h)
          ctx.stroke()
        }
        ctx.strokeStyle = 'rgba(255,80,90,0.45)'
        const laserY = (Math.sin(t * 1.8) * 0.5 + 0.5) * h
        ctx.beginPath()
        ctx.moveTo(0, laserY)
        ctx.lineTo(w, laserY + 18)
        ctx.stroke()
        for (let i = 0; i < 5; i += 1) {
          const unlock = Math.min(1, Math.max(0, t * 0.55 - i * 0.12))
          const y = h * 0.16 + i * 16
          ctx.fillStyle = 'rgba(8,16,28,0.78)'
          ctx.fillRect(w * 0.14, y, w * 0.72, 10)
          ctx.fillStyle = unlock > 0.98 ? '#7ef0ff' : '#ff6b7a'
          ctx.fillRect(w * 0.14, y, w * 0.72 * unlock, 10)
        }
      }

      if (scene.kind === 'invasion_salvage') {
        for (let i = 0; i < 3; i += 1) {
          ctx.strokeStyle = `rgba(244,197,106,${0.18 + i * 0.08})`
          ctx.beginPath()
          ctx.moveTo(cx, h)
          ctx.quadraticCurveTo(cx + Math.sin(t + i) * 30, cy, w * 0.72, 24 + i * 18)
          ctx.stroke()
        }
      }

      for (const p of particles) {
        p.y -= p.v
        if (p.y < -4) p.y = 104
        ctx.fillStyle = scene.kind === 'invasion_salvage' ? 'rgba(255,150,70,0.7)' : `${tint}aa`
        ctx.beginPath()
        ctx.arc((p.x / 100) * w, (p.y / 100) * h, p.s, 0, Math.PI * 2)
        ctx.fill()
      }

      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate(t * 0.35)
      ctx.strokeStyle = tint
      ctx.lineWidth = 1.6
      ctx.strokeRect(-34, -34, 68, 68)
      ctx.rotate(-t * 0.7)
      ctx.strokeStyle = '#f4c56a'
      ctx.strokeRect(-22, -22, 44, 44)
      ctx.restore()

      frame += 1
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [scene, tint])

  return <canvas ref={ref} className="cutscene-canvas" aria-hidden="true" />
}

export function TechCutsceneModal({ state, dispatch, skipAll, onSkipAll, onChooseTech }: Props) {
  const scene = state.pendingTechCutscene
  const counterpart = scene?.empireId ? state.empires.find((e) => e.id === scene.empireId) : null
  const framed = scene?.framedEmpireId ? state.empires.find((e) => e.id === scene.framedEmpireId) : null
  const techs = useMemo(() => (scene ? scene.techIds.map((id) => techById(id)).filter(Boolean) : []), [scene])
  const queued = state.techCutsceneQueue.length

  useEffect(() => {
    if (!scene) return
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' || ev.key === ' ') {
        ev.preventDefault()
        dispatch({ type: 'skipTechCutscenes' })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [scene, dispatch])

  if (!scene) return null
  const sabotage = scene.kind === 'spy_sabotage'
  if (!sabotage && techs.length === 0) {
    return (
      <div className="cutscene-back" role="dialog" aria-modal="true" aria-label="Theater interrupted">
        <div className="cutscene-stage">
          <div className="cutscene-body">
            <h2 className="cutscene-title">THEATER INTERRUPTED</h2>
            <p>The archive reel could not be resolved.</p>
            <div className="cutscene-actions">
              <button className="btn primary" onClick={() => dispatch({ type: 'dismissTechCutscene' })}>Continue</button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const backdrop =
    scene.kind === 'invasion_salvage' || sabotage ? biomeBackdropUrl(scene.biome ?? 'terran') : undefined
  const pill = statusLabel(scene)

  return (
    <div className={`cutscene-back cutscene-${scene.kind}`} role="dialog" aria-modal="true" aria-label={headline(scene)}>
      {backdrop ? <div className="cutscene-planet" style={{ backgroundImage: `url(${backdrop})` }} /> : null}
      <div className="cutscene-stage">
        <div className="cutscene-viewport">
          {backdrop ? <div className="cutscene-planet-fill" style={{ backgroundImage: `url(${backdrop})` }} /> : null}
          <CutsceneCanvas scene={scene} />
        </div>
        <div className="cutscene-body">
          <div className="cutscene-kicker">
            Command Bridge Theater
            {queued ? ` · ${queued} more` : ''}
          </div>
          <h2 className="cutscene-title">{headline(scene)}</h2>
          <div className="cutscene-meta">
            {counterpart ? (
              <span className="cutscene-empire" style={{ borderColor: counterpart.color, color: counterpart.color }}>
                {scene.kind === 'spy_theft' || scene.kind === 'spy_sabotage' ? 'Target' : scene.kind === 'spy_breach' ? 'Culprit' : 'Archives'} · {counterpart.name}
              </span>
            ) : null}
            {framed ? (
              <span className="cutscene-empire" style={{ borderColor: framed.color, color: framed.color }}>
                Framed · {framed.name}
              </span>
            ) : null}
            {pill ? <span className={`cutscene-pill status-${scene.status}`}>{pill}</span> : null}
          </div>
          {sabotage ? (
            <article className="cutscene-card">
              <header>
                <b>{scene.colonyName ?? 'Rival colony'}</b>
                <span className="cutscene-field">Sabotage</span>
              </header>
              <p>{scene.sabotageDetail ?? 'Operatives wrecked a colony installation.'}</p>
            </article>
          ) : (
          <div className={`cutscene-cards ${techs.length > 1 ? 'multi' : ''}`}>
            {techs.map((tech) => {
              if (!tech) return null
              const unlocks = techUnlocks(tech.id)
              return (
                <article className="cutscene-card" key={tech.id}>
                  <header>
                    <b>{tech.name}</b>
                    <span className="cutscene-field">{fieldName(tech.field)}</span>
                    <span className="cutscene-tier">Tier {tech.tier}</span>
                  </header>
                  <p>{tech.desc}</p>
                  <div className="cutscene-unlocks">
                    {unlocks.map((unlock) => (
                      <span key={unlock}>{unlock}</span>
                    ))}
                  </div>
                </article>
              )
            })}
          </div>
          )}
          <div className="cutscene-actions">
            {scene.kind === 'research' ? (
              <button
                className="btn gold"
                onClick={() => {
                  dispatch({ type: 'dismissTechCutscene' })
                  onChooseTech()
                }}
              >
                Choose Next Tech
              </button>
            ) : null}
            <button className="btn primary" onClick={() => dispatch({ type: 'dismissTechCutscene' })}>
              Continue
            </button>
            <button className="btn" onClick={() => dispatch({ type: 'skipTechCutscenes' })}>
              Skip
            </button>
            <button
              className={`btn ${skipAll ? 'gold' : ''}`}
              onClick={() => {
                const next = !skipAll
                onSkipAll(next)
                if (next) dispatch({ type: 'skipTechCutscenes' })
              }}
            >
              {skipAll ? 'Cutscenes Off' : 'Skip Cutscenes'}
            </button>
          </div>
          <div className="cutscene-hint muted">SPACE / ESC skips remaining theater</div>
        </div>
      </div>
    </div>
  )
}
