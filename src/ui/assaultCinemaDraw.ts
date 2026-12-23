import { armySpriteUrl } from './colonyAssets'

export type CinemaPhase = 'bombard' | 'invasion'

export type CinemaDrawState = {
  phase: CinemaPhase
  t: number
  width: number
  height: number
  attackerColor: string
  defenderColor: string
  attackerFactionId: string
  defenderFactionId: string
  attackerHeavy: boolean
  defenderHeavy: boolean
  mixedDemo: boolean
  ships: { hullId: string }[]
  shield: number
  missileBases: number
  attackerTroops: number
  defenderTroops: number
  attackerAlive: number
  defenderAlive: number
  shake: number
}

const armyImages = new Map<string, HTMLImageElement>()

function armyImage(id: string): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null
  const url = armySpriteUrl(id)
  let img = armyImages.get(url)
  if (!img) {
    img = new Image()
    img.src = url
    armyImages.set(url, img)
  }
  return img.complete && img.naturalWidth > 0 ? img : null
}

export function preloadArmySprites() {
  for (const id of ['terran', 'aetheri', 'ferrum', 'kith', 'varkhul', 'lumen', 'assaultTank', 'battleBot']) {
    armyImage(id)
  }
}

function hexRgb(hex: string): [number, number, number] {
  const raw = hex.replace('#', '')
  const n = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw
  const v = Number.parseInt(n, 16)
  if (!Number.isFinite(v)) return [126, 240, 255]
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255]
}

function rgba(hex: string, a: number): string {
  const [r, g, b] = hexRgb(hex)
  return `rgba(${r},${g},${b},${a})`
}

function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

function drawShip(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, hullId: string, color: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(scale, scale)
  ctx.fillStyle = rgba(color, 0.92)
  ctx.strokeStyle = 'rgba(230,246,255,0.7)'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  if (hullId === 'cruiser' || hullId === 'battleship' || hullId === 'titan' || hullId === 'doomstar') {
    ctx.moveTo(-22, 2)
    ctx.lineTo(-8, -7)
    ctx.lineTo(16, -5)
    ctx.lineTo(24, 0)
    ctx.lineTo(16, 5)
    ctx.lineTo(-8, 7)
    ctx.closePath()
  } else if (hullId === 'colony' || hullId === 'outpost') {
    ctx.rect(-12, -6, 24, 12)
  } else {
    ctx.moveTo(-16, 0)
    ctx.lineTo(-4, -6)
    ctx.lineTo(18, 0)
    ctx.lineTo(-4, 6)
    ctx.closePath()
  }
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#f4fbff'
  ctx.fillRect(6, -1.4, 5, 2.8)
  ctx.restore()
}

function drawArmyUnit(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  x: number,
  y: number,
  facing: 1 | -1,
  height: number,
  alive: boolean,
  flash: boolean,
  fallbackColor: string,
) {
  if (!img) {
    drawMarine(ctx, x, y, facing, fallbackColor, alive ? (flash ? 'fire' : 'stand') : 'fall', flash, height / 36)
    return
  }
  const width = height * (img.naturalWidth / Math.max(1, img.naturalHeight))
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(facing, 1)
  if (!alive) {
    ctx.rotate(1.05)
    ctx.globalAlpha = 0.72
  }
  ctx.drawImage(img, -width * 0.5, -height, width, height)
  if (flash && alive) {
    ctx.fillStyle = '#fff4c2'
    ctx.beginPath()
    ctx.arc(width * 0.42, -height * 0.55, 4.4, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffb14a'
    ctx.beginPath()
    ctx.arc(width * 0.42, -height * 0.55, 2.2, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

function drawMarine(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: 1 | -1,
  color: string,
  pose: 'stand' | 'fire' | 'fall',
  flash: boolean,
  scale = 1,
) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(facing * scale, scale)
  if (pose === 'fall') ctx.rotate(1.2)
  ctx.fillStyle = 'rgba(8,12,20,0.55)'
  ctx.beginPath()
  ctx.ellipse(1, 14, 11, 3.2, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = rgba(color, 0.98)
  ctx.strokeStyle = 'rgba(236,246,255,0.85)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(-6, -8)
  ctx.lineTo(-7, 4)
  ctx.lineTo(-3, 4)
  ctx.lineTo(-2, -2)
  ctx.lineTo(3, -2)
  ctx.lineTo(4, 4)
  ctx.lineTo(8, 4)
  ctx.lineTo(6, -8)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.fillRect(-8, -18, 16, 12)
  ctx.strokeRect(-8, -18, 16, 12)
  ctx.beginPath()
  ctx.arc(0, -22, 6.2, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#0b1424'
  ctx.fillRect(-4.5, -23.5, 9, 3.2)
  ctx.fillStyle = '#d7f6ff'
  ctx.fillRect(-3.2, -23, 3, 2)
  if (pose !== 'fall') {
    ctx.fillStyle = rgba(color, 0.98)
    ctx.fillRect(-6, 4, 4.2, 11)
    ctx.fillRect(2, 4, 4.2, 11)
  }
  ctx.strokeStyle = '#e8f4ff'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(6, -12)
  ctx.lineTo(20, pose === 'fire' ? -15 : -10)
  ctx.stroke()
  ctx.fillStyle = '#9eb4c8'
  ctx.fillRect(16, pose === 'fire' ? -17 : -12, 6, 2.4)
  if (flash) {
    ctx.fillStyle = '#fff4c2'
    ctx.beginPath()
    ctx.arc(24, pose === 'fire' ? -15 : -10, 4.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffb14a'
    ctx.beginPath()
    ctx.arc(24, pose === 'fire' ? -15 : -10, 2.1, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

function drawExplosion(ctx: CanvasRenderingContext2D, x: number, y: number, life: number, seed: number) {
  const grow = 10 + life * 46
  const glow = ctx.createRadialGradient(x, y, 2, x, y, grow)
  glow.addColorStop(0, `rgba(255,244,200,${0.95 * (1 - life)})`)
  glow.addColorStop(0.35, `rgba(255,140,50,${0.7 * (1 - life)})`)
  glow.addColorStop(1, 'rgba(80,20,8,0)')
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(x, y, grow, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = `rgba(255,210,120,${0.7 * (1 - life)})`
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(x, y, 8 + life * 62, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = `rgba(40,28,22,${0.28 * life})`
  for (let i = 0; i < 5; i += 1) {
    const a = hash(seed + i) * Math.PI * 2
    ctx.beginPath()
    ctx.arc(x + Math.cos(a) * life * 18, y - life * 22 - hash(seed + i + 9) * 10, 7 + life * 10, 0, Math.PI * 2)
    ctx.fill()
  }
}

export function drawAssaultCinema(ctx: CanvasRenderingContext2D, state: CinemaDrawState) {
  const { width: w, height: h, t } = state
  ctx.clearRect(0, 0, w, h)
  const shakeX = state.shake ? (hash(t * 40) - 0.5) * state.shake : 0
  const shakeY = state.shake ? (hash(t * 40 + 3) - 0.5) * state.shake : 0
  ctx.save()
  ctx.translate(shakeX, shakeY)

  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.42)
  sky.addColorStop(0, 'rgba(2,6,16,0.55)')
  sky.addColorStop(1, 'rgba(2,6,16,0)')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h * 0.45)

  if (state.phase === 'bombard') drawBombardment(ctx, state)
  else drawInvasion(ctx, state)

  ctx.restore()
}

function drawBombardment(ctx: CanvasRenderingContext2D, state: CinemaDrawState) {
  const { width: w, height: h, t } = state
  const ships = state.ships.length > 0 ? state.ships : [{ hullId: 'destroyer' }, { hullId: 'destroyer' }, { hullId: 'cruiser' }]
  const bandY = Math.max(36, h * 0.12)
  ships.slice(0, 8).forEach((ship, i) => {
    const x = w * (0.12 + (i + 0.5) * (0.76 / Math.min(8, ships.length)))
    const y = bandY + Math.sin(t * 1.6 + i) * 4
    drawShip(ctx, x, y, ship.hullId === 'cruiser' || ship.hullId === 'battleship' ? 1.15 : 1, ship.hullId, state.attackerColor)
  })

  const firing = t > 0.08 && t < 0.92
  if (firing) {
    ships.slice(0, 8).forEach((_, i) => {
      const x = w * (0.12 + (i + 0.5) * (0.76 / Math.min(8, ships.length)))
      const y = bandY + 8
      const tx = w * (0.18 + hash(i + 2) * 0.64)
      const ty = h * (0.58 + hash(i + 7) * 0.22)
      const pulse = (t * 3.4 + i * 0.17) % 1
      if (i % 3 === 0) {
        ctx.strokeStyle = rgba('#7ef0ff', 0.85)
        ctx.lineWidth = 2.4
        ctx.shadowColor = '#7ef0ff'
        ctx.shadowBlur = 12
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(tx, ty)
        ctx.stroke()
        ctx.shadowBlur = 0
      } else if (i % 3 === 1) {
        const px = x + (tx - x) * pulse
        const py = y + (ty - y) * pulse
        ctx.fillStyle = '#ffb14a'
        ctx.shadowColor = '#ff7a2a'
        ctx.shadowBlur = 14
        ctx.beginPath()
        ctx.arc(px, py, 5.5, 0, Math.PI * 2)
        ctx.fill()
        ctx.shadowBlur = 0
      } else {
        const px = x + (tx - x) * pulse
        const py = y + (ty - y) * pulse
        ctx.strokeStyle = '#ffe08a'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(px, py - 18)
        ctx.lineTo(px, py + 8)
        ctx.stroke()
      }
      if (pulse > 0.82) drawExplosion(ctx, tx, ty, (pulse - 0.82) / 0.18, i + t)
    })
  }

  if (state.shield > 0) {
    const flash = firing && Math.sin(t * 28) > 0.35
    ctx.strokeStyle = flash ? 'rgba(196,140,255,0.95)' : 'rgba(90,230,255,0.55)'
    ctx.lineWidth = flash ? 5 : 3
    ctx.shadowColor = flash ? '#c48cff' : '#5ae6ff'
    ctx.shadowBlur = flash ? 22 : 10
    ctx.beginPath()
    ctx.ellipse(w * 0.5, h * 0.62, w * 0.38, h * 0.2, 0, Math.PI, 0)
    ctx.stroke()
    ctx.fillStyle = flash ? 'rgba(140,90,255,0.16)' : 'rgba(80,210,255,0.08)'
    ctx.beginPath()
    ctx.ellipse(w * 0.5, h * 0.64, w * 0.37, h * 0.18, 0, Math.PI, 0)
    ctx.fill()
    ctx.shadowBlur = 0
  }

  if (state.missileBases > 0 && firing) {
    for (let i = 0; i < Math.min(4, state.missileBases + 1); i += 1) {
      const sx = w * (0.28 + i * 0.14)
      const sy = h * 0.72
      const p = (t * 2.2 + i * 0.2) % 1
      const mx = sx + (w * 0.2 + i * 30 - sx) * p
      const my = sy + (bandY - sy) * p
      ctx.strokeStyle = '#ff6b7a'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(mx, my + 16)
      ctx.lineTo(mx, my)
      ctx.stroke()
      ctx.fillStyle = '#ffd0d4'
      ctx.beginPath()
      ctx.arc(mx, my, 3, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  ctx.fillStyle = 'rgba(20,12,8,0.28)'
  for (let i = 0; i < 7; i += 1) {
    if (t < 0.2 + i * 0.08) continue
    ctx.beginPath()
    ctx.ellipse(w * (0.2 + hash(i) * 0.6), h * (0.7 + hash(i + 4) * 0.12), 16, 6, 0, 0, Math.PI * 2)
    ctx.fill()
  }
}

function drawInvasion(ctx: CanvasRenderingContext2D, state: CinemaDrawState) {
  const { width: w, height: h, t } = state
  const drop = Math.min(1, t / 0.36)
  if (t < 0.42) {
    for (let i = 0; i < 8; i += 1) {
      const x = w * (0.16 + i * 0.045)
      const y = h * (0.06 + drop * 0.62) + hash(i) * 10
      const trail = ctx.createLinearGradient(x + 10, y - 46, x, y)
      trail.addColorStop(0, 'rgba(255,90,30,0)')
      trail.addColorStop(1, 'rgba(255,180,70,0.95)')
      ctx.strokeStyle = trail
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.moveTo(x + 10, y - 46)
      ctx.lineTo(x, y)
      ctx.stroke()
      ctx.fillStyle = '#ffe0a0'
      ctx.beginPath()
      ctx.ellipse(x, y, 6, 10, 0.25, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#ff6a2a'
      ctx.beginPath()
      ctx.ellipse(x + 1, y + 8, 4, 6, 0.2, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  const groundY = h * 0.8
  ctx.fillStyle = 'rgba(3,6,15,0.32)'
  ctx.fillRect(0, groundY - 18, w, h - groundY + 18)

  const spriteH = Math.max(42, Math.min(78, h * 0.2))
  const atkCount = Math.max(4, Math.min(7, Math.round(state.attackerTroops) || 4))
  const defCount = Math.max(4, Math.min(7, Math.round(state.defenderTroops / 3) || 5))
  const atkAlive = Math.max(0, Math.min(atkCount, Math.round(state.attackerAlive)))
  const defAlive = Math.max(0, Math.min(defCount, Math.round(state.defenderAlive)))
  const landed = t > 0.28
  const battle = t > 0.38
  const volley = battle && Math.sin(t * 22) > -0.15
  const recoil = volley ? 3 : 0

  const unitKind = (i: number, heavy: boolean, mixed: boolean): string => {
    if (mixed) return i % 3 === 1 ? 'assaultTank' : i % 3 === 2 ? 'battleBot' : 'marine'
    if (heavy && i === 0) return 'assaultTank'
    if (heavy && i === 1) return 'battleBot'
    return 'marine'
  }

  if (landed) {
    for (let i = 0; i < atkCount; i += 1) {
      const x = w * 0.08 + i * Math.min(52, w * 0.055)
      const y = groundY - (i % 2) * 8
      const alive = i < atkAlive
      const kind = unitKind(i, state.attackerHeavy, state.mixedDemo)
      const spriteId = kind === 'marine' ? state.attackerFactionId : kind
      drawArmyUnit(ctx, armyImage(spriteId), x - recoil, y, 1, spriteH * (kind === 'marine' ? 1 : 1.12), alive, volley && i % 2 === 0, state.attackerColor)
    }
    for (let i = 0; i < defCount; i += 1) {
      const x = w * 0.92 - i * Math.min(52, w * 0.055)
      const y = groundY - (i % 2) * 8
      const alive = i < defAlive
      const kind = unitKind(i, state.defenderHeavy, state.mixedDemo)
      const spriteId = kind === 'marine' ? state.defenderFactionId : kind
      drawArmyUnit(ctx, armyImage(spriteId), x + recoil, y, -1, spriteH * (kind === 'marine' ? 1 : 1.12), alive, volley && i % 2 === 1, state.defenderColor)
    }
  }

  if (battle) {
    for (let i = 0; i < 8; i += 1) {
      const p = (t * 3.1 + i * 0.11) % 1
      const left = i % 2 === 0
      const x1 = left ? w * 0.3 : w * 0.7
      const x2 = left ? w * 0.68 : w * 0.32
      const y = groundY - 28 - (i % 3) * 8
      const x = x1 + (x2 - x1) * p
      ctx.strokeStyle = left ? rgba(state.attackerColor, 0.95) : rgba(state.defenderColor, 0.95)
      ctx.shadowColor = left ? state.attackerColor : state.defenderColor
      ctx.shadowBlur = 8
      ctx.lineWidth = 2.4
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + (left ? 18 : -18), y)
      ctx.stroke()
      ctx.shadowBlur = 0
      if (p > 0.84) {
        ctx.fillStyle = '#ffe9a0'
        ctx.beginPath()
        ctx.arc(x2, y, 5, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#ff8a3a'
        ctx.beginPath()
        ctx.arc(x2 + (left ? 4 : -4), y - 3, 2.4, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
}
