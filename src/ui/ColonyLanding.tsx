import { useEffect, useMemo, useRef, useState } from 'react'
import { RACE_BY_ID } from '../data'
import { playColonizationFanfare, stopColonizationFanfare, unlockAudio } from '../audio/sfx'
import { createLandingView, type LandingViewHandle } from '../render/landingView'
import { defaultColonyName, sanitizeColonyName, COLONY_NAME_MAX, empireById, playerEmpire, starById, type GameState } from '../sim'
import { landingBackdropPath, marineSpritePath, racePlural } from './colonyBackdrop'
import {
  FLAG_PLANT_MS,
  NAME_BOX_DELAY_MS,
  WALK_DELAY_MS,
  WALK_MS,
  colonyNameBoxVisible,
  explorerWalkPose,
  shouldAutoFocusColonyName,
} from './colonyLandingUi'
import { isTouchDevice } from './fullscreen'
import { publicUrl } from './publicUrl'

function loadKnockout(path: string): Promise<string | null> {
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
      resolve(canvas.toDataURL())
    }
    image.onerror = () => resolve(null)
    image.src = publicUrl(path)
  })
}

export function ColonyLanding({
  state,
  namingOnly,
  startLanded,
  onConfirm,
}: {
  state: GameState
  namingOnly?: boolean
  startLanded?: boolean
  onConfirm: (name: string) => void
}) {
  const pending = state.pendingColonize
  const star = pending ? starById(state, pending.starId) : undefined
  const player = playerEmpire(state)
  const race = RACE_BY_ID[player.raceId]
  const fallback = defaultColonyName(star?.name ?? 'Colony')
  const touch = isTouchDevice()
  const skipToPlanted = Boolean(startLanded)
  const [name, setName] = useState(fallback)
  const [phase, setPhase] = useState<'descend' | 'landed' | 'walk' | 'plant' | 'ready'>(
    namingOnly || skipToPlanted ? 'ready' : 'descend',
  )
  const [fade, setFade] = useState<'in' | 'out' | null>('in')
  const [marine, setMarine] = useState<string | null>(null)
  const [walkT, setWalkT] = useState(skipToPlanted ? 1 : 0)
  const [editing, setEditing] = useState(() => !isTouchDevice())
  const [keyboardOpen, setKeyboardOpen] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const viewRef = useRef<LandingViewHandle | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const boxRef = useRef<HTMLFormElement>(null)
  const confirming = useRef(false)
  const walkStarted = useRef(Boolean(namingOnly || skipToPlanted))
  const phaseRef = useRef(phase)
  const nameRef = useRef(name)
  const skipRef = useRef<() => void>(() => undefined)
  const finishRef = useRef<(raw: string) => void>(() => undefined)
  const flagSettled = phase === 'ready'
  const showNaming = colonyNameBoxVisible({ namingOnly, flagSettled })
  const showFlag = phase === 'plant' || phase === 'ready'
  const caption = `In the year ${state.year} the ${racePlural(race?.shortName ?? player.name)} form a new colony`
  const backdrop = landingBackdropPath(star?.planet?.environment)
  const empire = empireById(state, player.id)

  const finish = (raw: string) => {
    if (confirming.current) return
    confirming.current = true
    stopColonizationFanfare()
    setFade('out')
    window.setTimeout(() => onConfirm(sanitizeColonyName(raw, fallback)), 420)
  }

  const jumpToPlanted = () => {
    viewRef.current?.skipToLanded()
    walkStarted.current = true
    setWalkT(1)
    setPhase('ready')
  }

  const skipDescent = () => {
    if (namingOnly || phaseRef.current !== 'descend') return
    jumpToPlanted()
  }

  const beginEdit = () => {
    setEditing(true)
    window.setTimeout(() => inputRef.current?.focus(), 20)
  }

  useEffect(() => {
    phaseRef.current = phase
    nameRef.current = name
    skipRef.current = skipDescent
    finishRef.current = finish
  })

  useEffect(() => {
    unlockAudio()
    if (!namingOnly) playColonizationFanfare()
    const fadeTimer = window.setTimeout(() => setFade(null), 480)
    return () => {
      window.clearTimeout(fadeTimer)
      stopColonizationFanfare()
    }
  }, [namingOnly])

  useEffect(() => {
    void loadKnockout(marineSpritePath(player.raceId)).then(setMarine)
  }, [player.raceId])

  useEffect(() => {
    if (namingOnly) return
    const canvas = canvasRef.current
    if (!canvas) return
    const view = createLandingView(canvas, {
      startLanded: skipToPlanted,
      onLanded: () => setPhase((current) => (current === 'descend' ? 'landed' : current)),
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
  }, [namingOnly, skipToPlanted])

  useEffect(() => {
    if (namingOnly || phase !== 'landed' || walkStarted.current) return
    const timer = window.setTimeout(() => {
      walkStarted.current = true
      setPhase('walk')
    }, WALK_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [namingOnly, phase])

  useEffect(() => {
    if (phase !== 'walk' || namingOnly) return
    let frame = 0
    const started = performance.now()
    const tick = (now: number) => {
      const u = Math.min(1, (now - started) / WALK_MS)
      setWalkT(u)
      if (u >= 1) setPhase('plant')
      else frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [phase, namingOnly])

  useEffect(() => {
    if (phase !== 'plant' || namingOnly) return
    let nameTimer = 0
    const plantTimer = window.setTimeout(() => {
      nameTimer = window.setTimeout(() => setPhase('ready'), NAME_BOX_DELAY_MS)
    }, FLAG_PLANT_MS)
    return () => {
      window.clearTimeout(plantTimer)
      window.clearTimeout(nameTimer)
    }
  }, [phase, namingOnly])

  useEffect(() => {
    if (!showNaming) return
    if (!shouldAutoFocusColonyName(touch)) return
    const id = window.setTimeout(() => inputRef.current?.focus(), 40)
    return () => window.clearTimeout(id)
  }, [showNaming, touch])

  useEffect(() => {
    const place = () => {
      const box = boxRef.current
      const vv = window.visualViewport
      if (!box) return
      if (keyboardOpen && touch && vv) {
        box.style.top = `${Math.max(8, vv.offsetTop + 8)}px`
        box.style.transform = 'translate(-50%, 0)'
      } else {
        box.style.top = ''
        box.style.transform = ''
      }
    }
    place()
    window.visualViewport?.addEventListener('resize', place)
    window.visualViewport?.addEventListener('scroll', place)
    window.addEventListener('resize', place)
    return () => {
      window.visualViewport?.removeEventListener('resize', place)
      window.visualViewport?.removeEventListener('scroll', place)
      window.removeEventListener('resize', place)
    }
  }, [keyboardOpen, showNaming, touch])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === ' ' && phaseRef.current === 'descend') {
        event.preventDefault()
        skipRef.current()
      }
      if (event.key === 'Escape' && (namingOnly || phaseRef.current === 'ready')) {
        event.preventDefault()
        finishRef.current('')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [namingOnly])

  const explorerStyle = useMemo(() => {
    const pose = explorerWalkPose(walkT, typeof window === 'undefined' ? 390 : window.innerHeight)
    return {
      left: `${pose.xPct}%`,
      transform: `translate(-50%, ${pose.yPx}px) rotate(${pose.leanDeg}deg)`,
    }
  }, [walkT])

  if (!pending || !star) return null

  return (
    <div
      className={`colony-landing ${namingOnly ? 'naming-only' : ''}`}
      data-testid="colony-landing"
      onClick={() => {
        if (phase === 'descend') skipDescent()
      }}
    >
      {!namingOnly && (
        <>
          <img className="colony-landing-backdrop" src={publicUrl(backdrop)} alt="" />
          <div className="colony-landing-clouds" style={{ backgroundImage: `url(${publicUrl('assets/planets/clouds.webp')})` }} />
          <div className="colony-landing-mute" />
          <canvas ref={canvasRef} className="colony-landing-ship" />
          {(phase === 'walk' || phase === 'plant' || phase === 'ready') && marine && (
            <img className="colony-landing-explorer" src={marine} alt="" style={explorerStyle} />
          )}
          {showFlag && (
            <div
              className={`colony-landing-flag ${phase === 'plant' ? 'planting' : ''}`}
              style={{ ['--flag' as string]: empire?.color ?? player.color }}
            >
              <span className="colony-landing-pole" />
              <span className="colony-landing-cloth" />
            </div>
          )}
          <p className="colony-landing-caption">{caption}</p>
          {phase === 'descend' && (
            <button
              type="button"
              className="btn colony-landing-skip"
              data-testid="colony-landing-skip"
              onClick={(event) => {
                event.stopPropagation()
                skipDescent()
              }}
            >
              Skip
            </button>
          )}
        </>
      )}
      {showNaming && (
        <form
          ref={boxRef}
          className={`colony-name-box ${keyboardOpen ? 'keyboard-open' : ''}`}
          data-testid="colony-name-box"
          onClick={(event) => event.stopPropagation()}
          onSubmit={(event) => {
            event.preventDefault()
            finish(nameRef.current)
          }}
        >
          <label>
            Colony Name...
            {editing || !touch ? (
              <input
                ref={inputRef}
                data-testid="colony-name-input"
                value={name}
                maxLength={COLONY_NAME_MAX}
                autoCapitalize="words"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="done"
                onFocus={() => setKeyboardOpen(touch)}
                onBlur={() => {
                  setKeyboardOpen(false)
                  if (touch) setEditing(false)
                }}
                onChange={(event) => setName(event.target.value.slice(0, COLONY_NAME_MAX))}
              />
            ) : (
              <button
                type="button"
                className="colony-name-value"
                data-testid="colony-name-input"
                onClick={beginEdit}
              >
                {name}
              </button>
            )}
          </label>
          {touch && (
            <button
              type="button"
              className="btn colony-name-edit"
              data-testid="colony-name-edit"
              aria-label="Edit colony name"
              onClick={beginEdit}
            >
              ✎
            </button>
          )}
          <button className="btn primary colony-name-confirm" type="submit" data-testid="colony-name-confirm">Confirm</button>
        </form>
      )}
      {fade && <div className={`colony-landing-fade ${fade}`} />}
    </div>
  )
}
