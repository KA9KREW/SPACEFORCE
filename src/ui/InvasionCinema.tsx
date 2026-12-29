import { useEffect, useMemo, useRef, useState } from 'react'
import { RACE_BY_ID } from '../data'
import { playInvasionSting, playSfx, stopInvasionSting, unlockAudio } from '../audio/sfx'
import { createLandingView, type LandingViewHandle } from '../render/landingView'
import { colonyAt, empireById, starById, type GameState, type InvasionReport } from '../sim'
import { landingBackdropPath, marineSpritePath, racePlural } from './colonyBackdrop'
import { raceEventCard } from './eventCards'
import {
  COMBAT_PAUSE_MS,
  invasionCaptionLines,
  invasionResultLines,
  invasionRoundMs,
  troopSlot,
} from './invasionLayout'
import { demoKindFromUrl } from './combatDemo'
import { isInvasionSceneEnabled } from './invasionSceneSettings'
import { publicUrl } from './publicUrl'

type KnockedImage = HTMLCanvasElement
type Phase = 'descend' | 'combat' | 'result'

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

function raceShort(state: GameState, empireId: string): string {
  const empire = empireById(state, empireId)
  if (!empire) return 'Unknown'
  return RACE_BY_ID[empire.raceId]?.shortName ?? empire.name
}

function drawTroop(
  ctx: CanvasRenderingContext2D,
  sprite: KnockedImage | null,
  x: number,
  y: number,
  w: number,
  h: number,
  facing: number,
) {
  if (!sprite) return
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(facing, 1)
  ctx.drawImage(sprite, -w * 0.5, -h, w, h)
  ctx.restore()
}

function drawFlash(ctx: CanvasRenderingContext2D, x: number, y: number, age: number) {
  const u = Math.max(0, 1 - age)
  ctx.save()
  ctx.globalAlpha = u
  ctx.fillStyle = '#fff4c2'
  ctx.beginPath()
  ctx.arc(x, y, 3 + (1 - u) * 7, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = `rgba(255, 170, 70, ${u})`
  ctx.lineWidth = 1.4
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + age * 2
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + Math.cos(a) * (6 + age * 10), y + Math.sin(a) * (6 + age * 10))
    ctx.stroke()
  }
  ctx.restore()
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
  const sceneOn = isInvasionSceneEnabled() || demoKindFromUrl() === 'invade'
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const troopRef = useRef<HTMLCanvasElement>(null)
  const viewRef = useRef<LandingViewHandle | null>(null)
  const star = starById(state, report.starId)
  const colony = colonyAt(state, report.starId)
  const attacker = empireById(state, report.attackerId)
  const defender = empireById(state, report.defenderId)
  const planet = colony?.name ?? star?.name ?? 'Colony'
  const attackerRace = raceShort(state, report.attackerId)
  const defenderRace = raceShort(state, report.defenderId)
  const landed = report.transportsLanded ?? report.attackerTroops
  const sent = report.transportsSent ?? report.attackerTroops
  const factories = report.factories ?? 0
  const rebellion = Boolean(report.rebellion)
  const playerCaptured = report.captured && report.attackerId === state.playerId
  const [phase, setPhase] = useState<Phase>(sceneOn ? 'descend' : 'result')
  const [shown, setShown] = useState({ attacker: report.attackerTroops, defender: report.defenderTroops })
  const phaseRef = useRef(phase)
  const skipRef = useRef<() => void>(() => undefined)
  const continueRef = useRef(onContinue)
  const finishCombatRef = useRef<() => void>(() => undefined)
  const sprites = useRef<{ attacker: KnockedImage | null; defender: KnockedImage | null }>({ attacker: null, defender: null })
  const flashes = useRef<Array<{ x: number; y: number; born: number }>>([])
  const combatStarted = useRef(0)
  const roundsDone = useRef(0)
  const lastShot = useRef(0)
  const nextShotIn = useRef(2)
  const stingPlayed = useRef(false)
  const shownRef = useRef(shown)

  const captions = useMemo(
    () => invasionCaptionLines({ rebellion, landed, sent, attackerRace, defenderRace }),
    [attackerRace, defenderRace, landed, rebellion, sent],
  )
  const resultLines = useMemo(() => {
    const winnerRace = report.captured ? attackerRace : defenderRace
    return invasionResultLines({
      captured: report.captured,
      rebellion,
      winnerRacePlural: racePlural(winnerRace),
      planet,
      factories,
      salvage: report.salvage,
      playerCaptured,
    })
  }, [attackerRace, defenderRace, factories, planet, playerCaptured, rebellion, report.captured, report.salvage])

  const attackerGear = report.attackerGear ?? ['Titanium Combat Armor']
  const defenderGear = report.defenderGear ?? ['Titanium Combat Armor']
  const backdrop = landingBackdropPath(star?.planet?.environment)

  const finishCombat = () => {
    const next = { attacker: report.attackerLeft, defender: report.defenderLeft }
    shownRef.current = next
    setShown(next)
    setPhase('result')
  }

  const skip = () => {
    if (phaseRef.current === 'descend') {
      viewRef.current?.skipToLanded()
      setPhase('combat')
      combatStarted.current = 0
      roundsDone.current = 0
      return
    }
    if (phaseRef.current === 'combat') {
      finishCombat()
      return
    }
    continueRef.current()
  }

  useEffect(() => {
    phaseRef.current = phase
    skipRef.current = skip
    continueRef.current = onContinue
    finishCombatRef.current = finishCombat
  })

  useEffect(() => {
    const start = { attacker: report.attackerTroops, defender: report.defenderTroops }
    shownRef.current = start
    setShown(start)
    setPhase(sceneOn ? 'descend' : 'result')
    combatStarted.current = 0
    roundsDone.current = 0
    flashes.current = []
    stingPlayed.current = false
  }, [report, sceneOn])

  useEffect(() => {
    unlockAudio()
    return () => stopInvasionSting()
  }, [])

  useEffect(() => {
    void Promise.all([
      loadKnockout(marineSpritePath(attacker?.raceId)).then((sprite) => {
        sprites.current.attacker = sprite
      }),
      loadKnockout(marineSpritePath(defender?.raceId)).then((sprite) => {
        sprites.current.defender = sprite
      }),
    ])
  }, [attacker?.raceId, defender?.raceId])

  useEffect(() => {
    if (!sceneOn) return
    const canvas = canvasRef.current
    if (!canvas) return
    const view = createLandingView(canvas, {
      invasion: true,
      startLanded: false,
      onLanded: () => {
        setPhase((current) => (current === 'descend' ? 'combat' : current))
      },
    })
    viewRef.current = view
    const onResize = () => view.resize()
    window.addEventListener('resize', onResize)
    window.visualViewport?.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      window.visualViewport?.removeEventListener('resize', onResize)
      view.dispose()
      viewRef.current = null
    }
  }, [sceneOn, report.starId])

  useEffect(() => {
    if (phase !== 'combat' && phase !== 'result') return
    if (phase === 'combat') viewRef.current?.skipToLanded()
  }, [phase])

  useEffect(() => {
    if (phase !== 'result' || stingPlayed.current) return
    stingPlayed.current = true
    const attackerWon = report.captured
    const playerWon = report.attackerId === state.playerId ? attackerWon : !attackerWon
    playInvasionSting(playerWon)
  }, [phase, report.attackerId, report.captured, state.playerId])

  useEffect(() => {
    const canvas = troopRef.current
    if (!canvas || !sceneOn) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let alive = true
    let frame = 0
    const paint = (now: number) => {
      if (!alive) return
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }
      ctx.clearRect(0, 0, width, height)
      if (phaseRef.current === 'descend') {
        frame = requestAnimationFrame(paint)
        return
      }
      if (phaseRef.current === 'combat') {
        if (!combatStarted.current) combatStarted.current = now
        const elapsed = now - combatStarted.current
        const step = invasionRoundMs(report.rounds.length)
        let done = 0
        if (elapsed >= COMBAT_PAUSE_MS) {
          done = Math.min(report.rounds.length, Math.floor((elapsed - COMBAT_PAUSE_MS) / step))
        }
        if (done !== roundsDone.current) {
          for (let i = roundsDone.current; i < done; i += 1) {
            const round = report.rounds[i]!
            let att = report.attackerTroops
            let def = report.defenderTroops
            for (let j = 0; j < i; j += 1) {
              if (report.rounds[j]!.attackerLost) att -= 1
              else def -= 1
            }
            const side = round.attackerLost ? 'attacker' : 'defender'
            const remaining = round.attackerLost ? att : def
            const start = round.attackerLost ? report.attackerTroops : report.defenderTroops
            const slot = troopSlot(Math.max(0, remaining - 1), start, side, width, height)
            flashes.current.push({ x: slot.x, y: slot.y - slot.h * 0.45, born: now })
            lastShot.current += 1
            if (lastShot.current >= nextShotIn.current) {
              playSfx('laser')
              lastShot.current = 0
              nextShotIn.current = 2 + Math.floor(Math.random() * 3)
            }
          }
          roundsDone.current = done
          let att = report.attackerTroops
          let def = report.defenderTroops
          for (let i = 0; i < done; i += 1) {
            if (report.rounds[i]!.attackerLost) att -= 1
            else def -= 1
          }
          const next = { attacker: Math.max(0, att), defender: Math.max(0, def) }
          shownRef.current = next
          setShown(next)
        }
        if (done >= report.rounds.length && elapsed >= COMBAT_PAUSE_MS + report.rounds.length * step) {
          finishCombatRef.current()
        }
      }
      const att = phaseRef.current === 'result' ? report.attackerLeft : shownRef.current.attacker
      const def = phaseRef.current === 'result' ? report.defenderLeft : shownRef.current.defender
      for (let i = 0; i < att; i += 1) {
        const slot = troopSlot(i, report.attackerTroops, 'attacker', width, height)
        drawTroop(ctx, sprites.current.attacker, slot.x, slot.y, slot.w, slot.h, slot.facing)
      }
      for (let i = 0; i < def; i += 1) {
        const slot = troopSlot(i, report.defenderTroops, 'defender', width, height)
        drawTroop(ctx, sprites.current.defender, slot.x, slot.y, slot.w, slot.h, slot.facing)
      }
      flashes.current = flashes.current.filter((flash) => now - flash.born < 280)
      for (const flash of flashes.current) drawFlash(ctx, flash.x, flash.y, (now - flash.born) / 280)
      frame = requestAnimationFrame(paint)
    }
    frame = requestAnimationFrame(paint)
    return () => {
      alive = false
      cancelAnimationFrame(frame)
    }
  }, [report, sceneOn])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault()
        skipRef.current()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const attackerLabel = rebellion ? 'Rebel Troops' : `${attackerRace} Troops`
  const defenderLabel = `${defenderRace} Troops`

  if (!sceneOn) {
    return (
      <div className="invasion-cinema invasion-summary" data-testid="invasion-cinema" onClick={onContinue}>
        <div className="invasion-summary-card" data-testid="invasion-panel">
          {resultLines.map((line) => (
            <p key={line}>{line}</p>
          ))}
          <p>{report.attackerLeft} {attackerLabel} · {report.defenderLeft} {defenderLabel}</p>
          {playerCaptured && report.salvage.length > 0 && attacker && (
            <img
              className="salvage-card"
              src={publicUrl(raceEventCard(attacker.raceId, 'conquered-tech'))}
              alt={`${attacker.name} technology salvage`}
            />
          )}
          <button className="btn primary" data-testid="invasion-continue" onClick={onContinue}>Continue</button>
        </div>
      </div>
    )
  }

  return (
    <div
      className="invasion-cinema"
      data-testid="invasion-cinema"
      onClick={() => skip()}
    >
      <img className="colony-landing-backdrop" src={publicUrl(backdrop)} alt="" />
      <div className="colony-landing-clouds" style={{ backgroundImage: `url(${publicUrl('assets/planets/clouds.webp')})` }} />
      <div className="colony-landing-mute" />
      <canvas ref={canvasRef} className="colony-landing-ship" />
      <canvas ref={troopRef} className="invasion-troops" />
      <div className="invasion-caption" data-testid="invasion-caption">
        {phase === 'descend' && captions.map((line) => <p key={line}>{line}</p>)}
        {phase === 'combat' && <p>Ground Combat On {planet}</p>}
        {phase === 'result' && resultLines.map((line) => <p key={line}>{line}</p>)}
      </div>
      {phase !== 'descend' && (
        <div className="invasion-labels" data-testid="invasion-panel">
          <div className="invasion-side left">
            <b>{shown.attacker} {attackerLabel}</b>
            <i />
            {attackerGear.map((line) => <span key={line}>{line}</span>)}
          </div>
          <div className="invasion-side right">
            <b>{shown.defender} {defenderLabel}</b>
            <i />
            {defenderGear.map((line) => <span key={line}>{line}</span>)}
          </div>
        </div>
      )}
      {phase === 'result' && playerCaptured && report.salvage.length > 0 && attacker && (
        <div className="invasion-salvage" data-testid="tech-salvage">
          <img
            className="salvage-card"
            src={publicUrl(raceEventCard(attacker.raceId, 'conquered-tech'))}
            alt={`${attacker.name} technology salvage`}
          />
        </div>
      )}
      <button
        type="button"
        className="btn colony-landing-skip"
        data-testid="invasion-skip"
        onClick={(event) => {
          event.stopPropagation()
          skip()
        }}
      >
        {phase === 'result' ? 'Continue' : 'Skip'}
      </button>
    </div>
  )
}
