import { useEffect, useRef, useState } from 'react'
import { ASSETS } from '../data'
import { colonyAt, empireById, starById, type GameState, type InvasionReport } from '../sim'
import { raceEventCard } from './eventCards'
import { publicUrl } from './publicUrl'

const MARINE_BY_RACE: Record<string, string> = {
  aetheri: 'assets/armies/aetheri-marine.webp',
  terran: 'assets/armies/terran-marine.webp',
  ferrum: 'assets/armies/ferrum-marine.webp',
  kithari: 'assets/armies/kith-marine.webp',
  kith: 'assets/armies/kith-marine.webp',
  lumen: 'assets/armies/lumen-marine.webp',
  varkhul: 'assets/armies/varkhul-marine.webp',
  ursari: 'assets/armies/ursari-marine.webp',
  nyxari: 'assets/armies/nyxari-marine.webp',
  saurian: 'assets/armies/saurian-marine.webp',
  lithari: 'assets/armies/lithari-marine.webp',
}

type KnockedImage = HTMLCanvasElement

function loadKnockout(path: string): Promise<KnockedImage | null> {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = image.naturalWidth
      canvas.height = image.naturalHeight
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        resolve(null)
        return
      }
      ctx.drawImage(image, 0, 0)
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
      const data = pixels.data
      const w = canvas.width
      const h = canvas.height
      const seen = new Uint8Array(w * h)
      const stack: number[] = []
      const push = (x: number, y: number) => {
        if (x < 0 || y < 0 || x >= w || y >= h) return
        const i = y * w + x
        if (seen[i]) return
        const p = i * 4
        if (data[p]! > 22 || data[p + 1]! > 22 || data[p + 2]! > 22) return
        seen[i] = 1
        stack.push(i)
      }
      for (let x = 0; x < w; x += 1) {
        push(x, 0)
        push(x, h - 1)
      }
      for (let y = 0; y < h; y += 1) {
        push(0, y)
        push(w - 1, y)
      }
      while (stack.length) {
        const i = stack.pop()!
        data[i * 4 + 3] = 0
        const x = i % w
        const y = (i / w) | 0
        push(x + 1, y)
        push(x - 1, y)
        push(x, y + 1)
        push(x, y - 1)
      }
      ctx.putImageData(pixels, 0, 0)
      resolve(canvas)
    }
    image.onerror = () => resolve(null)
    image.src = publicUrl(path)
  })
}

function drawCover(ctx: CanvasRenderingContext2D, image: HTMLImageElement, width: number, height: number) {
  const imageRatio = image.naturalWidth / image.naturalHeight
  const canvasRatio = width / height
  let sx = 0
  let sy = 0
  let sw = image.naturalWidth
  let sh = image.naturalHeight
  if (imageRatio > canvasRatio) {
    sw = image.naturalHeight * canvasRatio
    sx = (image.naturalWidth - sw) * 0.5
  } else {
    sh = image.naturalWidth / canvasRatio
    sy = Math.max(0, image.naturalHeight - sh)
  }
  ctx.drawImage(image, sx, sy, sw, sh, 0, 0, width, height)
}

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
  const doneRef = useRef(false)

  useEffect(() => {
    setShown({ attacker: report.attackerTroops, defender: report.defenderTroops })
    doneRef.current = false
    setDone(false)
  }, [report])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let alive = true
    let frame = 0
    const biome = star?.planet?.environment ?? 'terran'
    const colonyMaps = (ASSETS as { colonyBiomes?: Record<string, string> }).colonyBiomes ?? {}
    const maps = (ASSETS as { biomes?: Record<string, string> }).biomes ?? {}
    const image = new Image()
    image.src = publicUrl(colonyMaps[biome] ?? maps[biome] ?? colonyMaps.terran ?? 'assets/colony/biomes/terran.webp')
    let started = 0
    let elapsed = 0
    let lastNow = 0
    const duration = Math.min(4200, 900 + (report.rounds?.length ?? 0) * 70)
    let lastShown = ''
    const sprites: Record<string, KnockedImage | null> = {}
    const attackerMarine = MARINE_BY_RACE[attacker?.raceId ?? ''] ?? 'assets/armies/terran-marine.webp'
    const defenderMarine = MARINE_BY_RACE[defender?.raceId ?? ''] ?? 'assets/armies/terran-marine.webp'
    void Promise.all([
      loadKnockout(attackerMarine).then((sprite) => {
        sprites.attacker = sprite
      }),
      loadKnockout(defenderMarine).then((sprite) => {
        sprites.defender = sprite
      }),
      loadKnockout('assets/armies/assault-tank.webp').then((sprite) => {
        sprites.tank = sprite
      }),
      loadKnockout('assets/armies/battle-bot.webp').then((sprite) => {
        sprites.bot = sprite
      }),
    ])

    const drawUnit = (
      sprite: KnockedImage | null | undefined,
      x: number,
      y: number,
      height: number,
      facing: number,
    ) => {
      if (!sprite) return
      const aspect = sprite.width / Math.max(1, sprite.height)
      const drawH = height
      const drawW = drawH * aspect
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(facing, 1)
      ctx.fillStyle = 'rgba(8, 12, 18, 0.28)'
      ctx.beginPath()
      ctx.ellipse(0, 4, drawW * 0.28, 6, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.drawImage(sprite, -drawW * 0.5, -drawH, drawW, drawH)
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
      if (!started) {
        started = now
        lastNow = now
      }
      elapsed += Math.min(48, Math.max(0, now - lastNow))
      lastNow = now
      const t = elapsed / 1000
      const u = Math.min(1, elapsed / duration)
      const idx = Math.min(report.rounds.length, Math.floor(u * report.rounds.length))
      let att = report.attackerTroops
      let def = report.defenderTroops
      for (let i = 0; i < idx; i += 1) {
        if (report.rounds[i]!.attackerLost) att -= 1
        else def -= 1
      }
      if (u >= 1) {
        att = report.attackerLeft
        def = report.defenderLeft
      }
      const shownKey = `${att}:${def}:${u >= 1 ? 1 : 0}`
      if (shownKey !== lastShown) {
        lastShown = shownKey
        setShown({ attacker: Math.max(0, att), defender: Math.max(0, def) })
        if (u >= 1 && !doneRef.current) {
          doneRef.current = true
          setDone(true)
        }
      }
      ctx.fillStyle = '#0b1420'
      ctx.fillRect(0, 0, width, height)
      if (image.complete && image.naturalWidth) drawCover(ctx, image, width, height)
      ctx.fillStyle = 'rgba(5, 10, 18, 0.08)'
      ctx.fillRect(0, 0, width, height)

      const compact = height < 280
      const unitH = compact ? Math.max(54, height * 0.34) : Math.max(92, height * 0.28)
      const ground = height * (compact ? 0.9 : 0.88)
      const advance = Math.min(1, Math.max(0, t - 0.35)) * (compact ? 18 : 36)
      const attCount = Math.min(5, Math.max(att > 0 || u < 1 ? 1 : 0, att))
      const defCount = Math.min(5, Math.max(def > 0 || u < 1 ? 1 : 0, def))
      const showArmor = (report.attackerTroops ?? 0) >= 12
      const showBot = (report.defenderTroops ?? 0) >= 6

      if (showArmor) {
        drawUnit(sprites.tank, width * 0.14 + advance * 0.6, ground + 6, unitH * 0.78, 1)
      }
      for (let i = 0; i < attCount; i += 1) {
        const x = width * 0.2 + i * (compact ? 28 : 46) + advance
        const y = ground + (i % 2) * (compact ? 8 : 12)
        drawUnit(sprites.attacker, x, y, unitH, 1)
      }
      if (showBot) {
        drawUnit(sprites.bot, width * 0.74 - advance * 0.5, ground + 4, unitH * 0.82, -1)
      }
      for (let i = 0; i < defCount; i += 1) {
        const x = width * 0.7 - i * (compact ? 28 : 46) - advance
        const y = ground + (i % 2) * (compact ? 8 : 12)
        drawUnit(sprites.defender, x, y, unitH, -1)
      }

      if (t > 0.45 && attCount > 0 && defCount > 0) {
        const leftMuzzle = width * 0.2 + (attCount - 1) * (compact ? 28 : 46) + advance + unitH * 0.28
        const rightMuzzle = width * 0.7 - (defCount - 1) * (compact ? 28 : 46) - advance - unitH * 0.28
        const shotY = ground - unitH * 0.52
        for (let i = 0; i < 4; i += 1) {
          const phase = (t * 1.8 + i * 0.23) % 1
          const fromLeft = i % 2 === 0
          const x0 = fromLeft ? leftMuzzle : rightMuzzle
          const x1 = fromLeft ? rightMuzzle : leftMuzzle
          const x = x0 + (x1 - x0) * phase
          const y = shotY + Math.sin(phase * Math.PI) * -6 + (i - 1.5) * 5
          ctx.strokeStyle = fromLeft ? 'rgba(170, 230, 255, 0.95)' : 'rgba(255, 150, 120, 0.95)'
          ctx.lineWidth = compact ? 2.2 : 3.2
          ctx.shadowColor = fromLeft ? '#9fe8ff' : '#ffb090'
          ctx.shadowBlur = 8
          ctx.beginPath()
          ctx.moveTo(x - (fromLeft ? 22 : -22), y)
          ctx.lineTo(x, y)
          ctx.stroke()
          ctx.shadowBlur = 0
          ctx.fillStyle = fromLeft ? '#e8fbff' : '#ffe0d0'
          ctx.beginPath()
          ctx.arc(x, y, compact ? 2.2 : 3.1, 0, Math.PI * 2)
          ctx.fill()
        }
        const flash = 0.45 + 0.55 * Math.abs(Math.sin(t * 16))
        ctx.fillStyle = `rgba(255, 244, 190, ${flash})`
        ctx.beginPath()
        ctx.arc(leftMuzzle, shotY, compact ? 4 : 6, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = `rgba(255, 170, 120, ${flash})`
        ctx.beginPath()
        ctx.arc(rightMuzzle, shotY + 4, compact ? 4 : 6, 0, Math.PI * 2)
        ctx.fill()
        for (let i = 0; i < 6; i += 1) {
          const sparkT = (t * 3 + i * 0.17) % 1
          const sx = width * 0.5 + Math.sin(t * 9 + i) * 18
          const sy = ground - unitH * 0.35 + sparkT * 10
          ctx.fillStyle = `rgba(255, 210, 120, ${1 - sparkT})`
          ctx.fillRect(sx, sy, 2, 2)
        }
        for (let i = 0; i < 5; i += 1) {
          const dust = (t * 0.7 + i * 0.2) % 1
          ctx.fillStyle = `rgba(90, 78, 62, ${0.22 * (1 - dust)})`
          ctx.beginPath()
          ctx.ellipse(width * (0.28 + i * 0.1), ground + 8 - dust * 10, 10 + dust * 8, 4 + dust * 3, 0, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      frame = requestAnimationFrame(paint)
    }
    frame = requestAnimationFrame(paint)
    return () => {
      alive = false
      cancelAnimationFrame(frame)
    }
  }, [
    attacker?.raceId,
    defender?.raceId,
    report,
    star?.planet?.environment,
  ])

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
          {attacker ? (
            <img
              className="salvage-card"
              src={publicUrl(raceEventCard(attacker.raceId, 'conquered-tech'))}
              alt={`${attacker.name} technology salvage`}
              loading="lazy"
            />
          ) : null}
          <div>
            <b>Tech Salvage</b>
            <ul>{report.salvage.map((name) => <li key={name}>{name}</li>)}</ul>
          </div>
        </div>
      )}
      <div className="assault-actions">
        <button className="btn primary" onClick={onContinue}>Continue</button>
      </div>
    </div>
  )
}
