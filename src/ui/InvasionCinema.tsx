import { useEffect, useRef, useState } from 'react'
import { ASSETS } from '../data'
import { colonyAt, empireById, starById, type GameState, type InvasionReport } from '../sim'
import { publicUrl } from './publicUrl'

export function InvasionCinema({
  state,
  report,
  onContinue,
}: {
  state: GameState
  report: InvasionReport
  onContinue: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const star = starById(state, report.starId)
  const colony = colonyAt(state, report.starId)
  const attacker = empireById(state, report.attackerId)
  const defender = empireById(state, report.defenderId)
  const [shown, setShown] = useState({ attacker: report.attackerTroops, defender: report.defenderTroops })
  const [done, setDone] = useState(false)

  useEffect(() => {
    const start = performance.now()
    const duration = Math.min(4200, 900 + report.rounds.length * 70)
    let frame = 0
    const tick = (now: number) => {
      const u = Math.min(1, (now - start) / duration)
      const idx = Math.min(report.rounds.length, Math.floor(u * report.rounds.length))
      let att = report.attackerTroops
      let def = report.defenderTroops
      for (let i = 0; i < idx; i += 1) {
        if (report.rounds[i]!.attackerLost) att -= 1
        else def -= 1
      }
      setShown({ attacker: Math.max(0, att), defender: Math.max(0, def) })
      if (u < 1) frame = requestAnimationFrame(tick)
      else {
        setShown({ attacker: report.attackerLeft, defender: report.defenderLeft })
        setDone(true)
      }
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [report])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let alive = true
    let frame = 0
    const biome = star?.planet?.environment ?? 'terran'
    const maps = (ASSETS as { colonyBiomes?: Record<string, string>; biomes?: Record<string, string> }).colonyBiomes
      ?? (ASSETS as { biomes?: Record<string, string> }).biomes
      ?? {}
    const image = new Image()
    image.src = publicUrl(maps[biome] ?? maps.terran ?? 'assets/colony/biomes/terran.webp')
    const started = performance.now()

    const drawTrooper = (x: number, y: number, color: string, facing: number, flash: boolean) => {
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(facing * 2.4, 2.4)
      ctx.fillStyle = '#101826'
      ctx.fillRect(-9, 0, 7, 14)
      ctx.fillRect(2, 0, 7, 14)
      ctx.fillStyle = color
      ctx.fillRect(-13, -20, 26, 20)
      ctx.fillStyle = '#c5d4ea'
      ctx.fillRect(-8, -32, 16, 12)
      ctx.fillStyle = '#8aa0c4'
      ctx.fillRect(-18, -16, 6, 12)
      ctx.fillRect(12, -16, 6, 12)
      ctx.fillStyle = flash ? '#fff4c2' : '#7ad7ff'
      ctx.fillRect(16, -14, 18, 4)
      ctx.strokeStyle = '#0b1220'
      ctx.lineWidth = 1
      ctx.strokeRect(-13, -20, 26, 20)
      ctx.restore()
    }

    const drawPod = (x: number, y: number, color: string) => {
      ctx.save()
      ctx.translate(x, y)
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.ellipse(0, 0, 14, 22, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#d7e8ff'
      ctx.fillRect(-6, -8, 12, 10)
      ctx.fillStyle = '#9fe8ff'
      ctx.fillRect(-4, 16, 8, 12)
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
      const sky = ctx.createLinearGradient(0, 0, 0, height * 0.42)
      sky.addColorStop(0, '#071428')
      sky.addColorStop(1, '#1a3a58')
      ctx.fillStyle = sky
      ctx.fillRect(0, 0, width, height)
      if (image.complete && image.naturalWidth) {
        const srcY = image.naturalHeight * 0.38
        ctx.drawImage(image, 0, srcY, image.naturalWidth, image.naturalHeight - srcY, 0, height * 0.28, width, height * 0.72)
      } else {
        ctx.fillStyle = '#1a2a18'
        ctx.fillRect(0, height * 0.28, width, height * 0.72)
      }
      ctx.fillStyle = 'rgba(5, 10, 18, 0.12)'
      ctx.fillRect(0, 0, width, height)

      const land = Math.min(1, t / 1.1)
      drawPod(width * 0.22, height * (0.08 + land * 0.42), attacker?.color ?? '#6ec8ff')
      drawPod(width * 0.32, height * (0.04 + land * 0.46), attacker?.color ?? '#6ec8ff')

      const attCount = Math.min(6, Math.max(1, shown.attacker))
      const defCount = Math.min(6, Math.max(1, shown.defender || (done ? 0 : 1)))
      for (let i = 0; i < attCount; i += 1) {
        const x = width * 0.16 + i * 18 + Math.min(1, Math.max(0, t - 1)) * 40
        const y = height * 0.72 + (i % 2) * 10
        drawTrooper(x, y, attacker?.color ?? '#6ec8ff', 1, Math.sin(t * 14 + i) > 0.6)
      }
      for (let i = 0; i < defCount; i += 1) {
        const x = width * 0.84 - i * 18 - Math.min(1, Math.max(0, t - 1)) * 40
        const y = height * 0.72 + (i % 2) * 10
        drawTrooper(x, y, defender?.color ?? '#ff6b6b', -1, Math.cos(t * 13 + i) > 0.6)
      }
      if (t > 1.1) {
        ctx.strokeStyle = '#ffe08a'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(width * 0.34, height * 0.66)
        ctx.lineTo(width * 0.62, height * 0.64)
        ctx.stroke()
        ctx.strokeStyle = '#ff7a7a'
        ctx.beginPath()
        ctx.moveTo(width * 0.66, height * 0.68)
        ctx.lineTo(width * 0.4, height * 0.7)
        ctx.stroke()
      }
      frame = requestAnimationFrame(paint)
    }
    frame = requestAnimationFrame(paint)
    return () => {
      alive = false
      cancelAnimationFrame(frame)
    }
  }, [attacker?.color, defender?.color, done, shown.attacker, shown.defender, star?.planet?.environment])

  return (
    <div className="assault-cinema" data-testid="invasion-cinema">
      <header className="assault-head">
        <b>Ground Invasion · {colony?.name ?? star?.name ?? 'Colony'}</b>
        <span>{done ? (report.captured ? 'Colony captured.' : 'The assault failed.') : 'Drop pods inbound. Ground forces engaging.'}</span>
      </header>
      <canvas ref={canvasRef} className="assault-canvas" />
      <div className="assault-stats" data-testid="invasion-panel">
        <div><b>Attacker</b><span>{report.attackerTroops} → {shown.attacker}</span></div>
        <div><b>Defender</b><span>{report.defenderTroops} → {shown.defender}</span></div>
      </div>
      {done && report.salvage.length > 0 && (
        <div className="salvage-list" data-testid="tech-salvage">
          <b>Tech Salvage</b>
          <ul>{report.salvage.map((name) => <li key={name}>{name}</li>)}</ul>
        </div>
      )}
      <div className="assault-actions">
        <button className="btn primary" onClick={onContinue}>Continue</button>
      </div>
    </div>
  )
}
