import { useEffect, useMemo, useRef, useState } from 'react'
import { ASSETS, ENVIRONMENT_DEFS, WEAPON_BY_ID } from '../data'
import { colonyAt, empireById, starById, type BombardReport, type GameState } from '../sim'
import { publicUrl } from './publicUrl'

type PayloadKind = 'nuclear' | 'fusion' | 'antimatter' | 'omega' | 'bio' | 'laser'

function payloadKind(id: string): PayloadKind {
  if (id.includes('bio') || id === 'spores' || id === 'virus' || id === 'terminator') return 'bio'
  if (id.includes('antimatter')) return 'antimatter'
  if (id.includes('fusion')) return 'fusion'
  if (id.includes('omega') || id.includes('neutronium')) return 'omega'
  if (id.includes('bomb')) return 'nuclear'
  return 'laser'
}

function payloadColor(kind: PayloadKind): string {
  if (kind === 'fusion') return '#9ef6ff'
  if (kind === 'antimatter') return '#d46bff'
  if (kind === 'omega') return '#ff5a3a'
  if (kind === 'bio') return '#6dff6a'
  if (kind === 'laser') return '#7ad7ff'
  return '#ffb347'
}

export function BombardCinema({
  state,
  report,
  onBomb,
  onHold,
  onContinue,
}: {
  state: GameState
  report: BombardReport | null
  onBomb: () => void
  onHold: () => void
  onContinue: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pending = state.pendingBombard
  const starId = pending?.starId ?? ''
  const star = starById(state, starId)
  const colony = colonyAt(state, starId)
  const attacker = pending ? empireById(state, pending.attackerId) : null
  const [shown, setShown] = useState({
    pop: colony?.pop ?? report?.popBefore ?? 0,
    factories: colony?.factories ?? report?.factoriesBefore ?? 0,
    bases: colony?.bases ?? report?.basesBefore ?? 0,
  })

  const payloads = useMemo(() => {
    if (report?.payloads.length) return report.payloads
    const ids = new Set<string>()
    if (!pending || !attacker) return ['laser']
    for (const fleet of state.fleets) {
      if (fleet.ownerId !== pending.attackerId || fleet.starId !== pending.starId) continue
      for (const designId of Object.keys(fleet.ships)) {
        const design = attacker.designs.find((item) => item.id === designId)
        design?.weapons.forEach((mount) => ids.add(mount.id))
      }
    }
    if (attacker.tech.known.includes('spores') || attacker.tech.known.includes('virus') || attacker.tech.known.includes('terminator')) ids.add('bio')
    return ids.size ? [...ids] : ['laser']
  }, [attacker, pending, report, state.fleets])

  useEffect(() => {
    if (!report) {
      setShown({ pop: colony?.pop ?? 0, factories: colony?.factories ?? 0, bases: colony?.bases ?? 0 })
      return
    }
    const start = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const u = Math.min(1, (now - start) / 2200)
      setShown({
        pop: Math.round(report.popBefore + (report.popAfter - report.popBefore) * u),
        factories: Math.round(report.factoriesBefore + (report.factoriesAfter - report.factoriesBefore) * u),
        bases: Math.round(report.basesBefore + (report.basesAfter - report.basesBefore) * u),
      })
      if (u < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [report, colony?.pop, colony?.factories, colony?.bases])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let alive = true
    let frame = 0
    const biome = star?.planet?.environment ?? 'terran'
    const map = (ASSETS as { planetMaps?: Record<string, string> }).planetMaps?.[biome] ?? 'assets/planets/terran.webp'
    const image = new Image()
    image.src = publicUrl(map)
    const started = performance.now()
    const bombs = payloads.slice(0, 8).map((id, i) => ({
      id,
      kind: payloadKind(id),
      x: 0.18 + (i % 4) * 0.18,
      delay: i * 180,
    }))

    const drawShip = (x: number, y: number, color: string) => {
      ctx.save()
      ctx.translate(x, y)
      ctx.fillStyle = '#24344f'
      ctx.fillRect(-28, 2, 22, 5)
      ctx.fillRect(4, 2, 18, 5)
      ctx.fillStyle = color
      ctx.fillRect(-26, -6, 48, 12)
      ctx.fillStyle = '#d5e4f7'
      ctx.fillRect(-8, -14, 18, 9)
      ctx.fillStyle = '#9fe8ff'
      ctx.fillRect(20, -4, 14, 7)
      ctx.fillStyle = '#ffe08a'
      ctx.fillRect(-32, -2, 7, 5)
      ctx.restore()
    }

    const drawBomb = (x: number, y: number, kind: PayloadKind) => {
      ctx.save()
      ctx.translate(x, y)
      ctx.fillStyle = payloadColor(kind)
      if (kind === 'bio') {
        ctx.beginPath()
        ctx.arc(0, 0, 7, 0, Math.PI * 2)
        ctx.fill()
      } else if (kind === 'antimatter') {
        ctx.beginPath()
        ctx.moveTo(0, -9)
        ctx.lineTo(8, 0)
        ctx.lineTo(0, 9)
        ctx.lineTo(-8, 0)
        ctx.closePath()
        ctx.fill()
      } else if (kind === 'fusion') {
        ctx.beginPath()
        ctx.arc(0, 0, 8, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#fff'
        ctx.beginPath()
        ctx.arc(0, 0, 3.5, 0, Math.PI * 2)
        ctx.fill()
      } else {
        ctx.fillRect(-4, -10, 8, 16)
        ctx.beginPath()
        ctx.arc(0, 8, 5, 0, Math.PI)
        ctx.fill()
      }
      ctx.restore()
    }

    const paint = (now: number) => {
      if (!alive) return
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }
      const t = (now - started) / 1000
      ctx.fillStyle = '#050814'
      ctx.fillRect(0, 0, width, height)
      for (let i = 0; i < 80; i += 1) {
        ctx.fillStyle = `rgba(210,230,255,${0.25 + (i % 5) * 0.1})`
        ctx.fillRect((i * 97) % width, (i * 53) % height, i % 7 === 0 ? 2 : 1, i % 7 === 0 ? 2 : 1)
      }
      const cx = width * 0.5
      const cy = height * 1.18
      const radius = Math.min(width, height) * 0.92
      const impactY = Math.max(height * 0.52, cy - radius * 0.42)
      ctx.save()
      ctx.beginPath()
      ctx.arc(cx, cy, radius, Math.PI, 0)
      ctx.clip()
      if (image.complete && image.naturalWidth) {
        ctx.drawImage(image, cx - radius, cy - radius, radius * 2, radius * 2)
      } else {
        ctx.fillStyle = ENVIRONMENT_DEFS[biome].color
        ctx.fillRect(0, 0, width, height)
      }
      const shade = ctx.createLinearGradient(0, height * 0.35, 0, height)
      shade.addColorStop(0, 'rgba(255, 220, 160, 0.18)')
      shade.addColorStop(1, 'rgba(0, 0, 0, 0.45)')
      ctx.fillStyle = shade
      ctx.fillRect(0, 0, width, height)
      ctx.restore()
      ctx.strokeStyle = 'rgba(140, 210, 255, 0.55)'
      ctx.lineWidth = 6
      ctx.beginPath()
      ctx.arc(cx, cy, radius + 4, Math.PI * 1.05, Math.PI * 1.95)
      ctx.stroke()

      const shipColor = attacker?.color ?? '#6ec8ff'
      drawShip(width * 0.28, height * 0.16 + Math.sin(t * 1.4) * 3, shipColor)
      drawShip(width * 0.5, height * 0.12 + Math.cos(t * 1.2) * 3, shipColor)
      drawShip(width * 0.72, height * 0.17 + Math.sin(t * 1.1) * 3, shipColor)

      if (report) {
        for (const bomb of bombs) {
          const local = now - started - bomb.delay
          if (local < 0) continue
          const u = Math.min(1, local / 900)
          const x = cx + (bomb.x - 0.5) * radius * 0.9
          const y = height * 0.18 + u * (impactY - height * 0.18)
          if (u < 1) {
            drawBomb(x, y, bomb.kind)
            ctx.strokeStyle = payloadColor(bomb.kind)
            ctx.globalAlpha = 0.45
            ctx.beginPath()
            ctx.moveTo(x, y - 16)
            ctx.lineTo(x, y - 36)
            ctx.stroke()
            ctx.globalAlpha = 1
          } else {
            const blast = Math.min(1, (local - 900) / 1100)
            ctx.strokeStyle = payloadColor(bomb.kind)
            ctx.lineWidth = 4
            ctx.globalAlpha = 1 - blast * 0.7
            ctx.beginPath()
            ctx.arc(x, impactY, 12 + blast * 70, 0, Math.PI * 2)
            ctx.stroke()
            ctx.fillStyle = payloadColor(bomb.kind)
            ctx.beginPath()
            ctx.arc(x, impactY, 14 + blast * 10, 0, Math.PI * 2)
            ctx.fill()
            ctx.fillStyle = '#fff4c2'
            ctx.beginPath()
            ctx.arc(x, impactY, 6, 0, Math.PI * 2)
            ctx.fill()
            ctx.globalAlpha = 1
          }
        }
      } else {
        ctx.strokeStyle = 'rgba(122, 215, 255, 0.35)'
        ctx.beginPath()
        ctx.moveTo(width * 0.5, height * 0.18)
        ctx.lineTo(width * 0.5, height * 0.62)
        ctx.stroke()
      }
      frame = requestAnimationFrame(paint)
    }
    frame = requestAnimationFrame(paint)
    return () => {
      alive = false
      cancelAnimationFrame(frame)
    }
  }, [attacker?.color, payloads, report, star?.planet?.environment])

  const before = report
    ? { pop: report.popBefore, factories: report.factoriesBefore, bases: report.basesBefore }
    : { pop: colony?.pop ?? 0, factories: colony?.factories ?? 0, bases: colony?.bases ?? 0 }

  return (
    <div className="assault-cinema" data-testid="bombard-cinema">
      <header className="assault-head">
        <b>Orbital Bombardment · {star?.name ?? 'Colony'}</b>
        <span>{report ? (report.destroyed ? 'Colony destroyed.' : 'Bombardment complete.') : 'Your fleet holds orbit. Bombard the colony?'}</span>
      </header>
      <canvas ref={canvasRef} className="assault-canvas" />
      <div className="assault-stats">
        <div><b>Population</b><span>{before.pop} → {shown.pop}</span></div>
        <div><b>Factories</b><span>{before.factories} → {shown.factories}</span></div>
        <div><b>Missile Bases</b><span>{before.bases} → {shown.bases}</span></div>
        <div><b>Payload</b><span>{payloads.map((id) => WEAPON_BY_ID[id]?.name ?? (id === 'bio' ? 'Bio-Toxin' : id)).join(', ')}</span></div>
      </div>
      <div className="assault-actions">
        {!report && (
          <>
            <button className="btn primary" onClick={onBomb}>Bomb</button>
            <button className="btn" onClick={onHold}>Hold</button>
          </>
        )}
        {report && <button className="btn primary" onClick={onContinue}>Continue</button>}
      </div>
    </div>
  )
}
