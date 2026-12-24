import { useEffect, useRef, useState } from 'react'
import { playSfx } from '../audio/sfx'
import { createStellarCinema, type StellarCinemaPhase } from '../render/stellarCinema'
import type { StellarCinema } from '../sim'

type Props = {
  cinema: StellarCinema
  onSkip: () => void
}

const PHASE_LABEL: Record<StellarCinemaPhase, string> = {
  charge: 'STELLAR CONVERTER CHARGING',
  pierce: 'CORE PIERCE',
  fracture: 'MOLTEN FRACTURE',
  detonate: 'CATACLYSMIC DETONATION',
  belt: 'PLANET DESTROYED — REDUCED TO ASTEROID BELT',
}

export function StellarConverterCinema({ cinema, onSkip }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const handleRef = useRef<ReturnType<typeof createStellarCinema> | null>(null)
  const [phase, setPhase] = useState<StellarCinemaPhase>('charge')

  useEffect(() => {
    playSfx('stellarCharge')
    const canvas = canvasRef.current
    const stage = stageRef.current
    if (!canvas || !stage) return
    let handle: ReturnType<typeof createStellarCinema> | null = null
    let cancelled = false
    const start = () => {
      if (cancelled) return
      handle = createStellarCinema(canvas, cinema.biome, cinema.hullId, cinema.shielded, (next) => {
        setPhase(next)
        if (next === 'pierce') playSfx('stellarFire')
        if (next === 'detonate') playSfx('stellarBoom')
      })
      handleRef.current = handle
      const rect = stage.getBoundingClientRect()
      handle.setSize(Math.max(1, rect.width), Math.max(1, rect.height))
    }
    const raf = window.requestAnimationFrame(start)
    const resize = () => {
      const rect = stage.getBoundingClientRect()
      handle?.setSize(Math.max(1, rect.width), Math.max(1, rect.height))
    }
    window.addEventListener('resize', resize)
    window.visualViewport?.addEventListener('resize', resize)
    return () => {
      cancelled = true
      window.cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.visualViewport?.removeEventListener('resize', resize)
      handle?.dispose()
      handleRef.current = null
    }
  }, [cinema.biome, cinema.hullId, cinema.shielded, cinema.planetId])

  return (
    <div className="stellar-cinema" data-stellar-phase={phase}>
      <div className="stellar-cinema-frame">
        <header className="stellar-cinema-head">
          <div>
            <div className="assault-kicker">Stellar Converter Cinema</div>
            <h2>{cinema.planetName}</h2>
            <div className="muted">
              {cinema.attackerName} · {cinema.hullId === 'doomstar' ? 'Doom Star' : 'Titan'}
              {cinema.shielded ? ' · Planetary Shield engaged' : ''}
            </div>
          </div>
          <button
            className="btn primary"
            onClick={() => {
              handleRef.current?.skip()
              onSkip()
            }}
          >
            {phase === 'belt' ? 'Continue' : 'Skip'}
          </button>
        </header>
        <div className="stellar-stage" ref={stageRef}>
          <canvas ref={canvasRef} className="stellar-canvas" />
          <div className={`stellar-banner ${phase === 'belt' ? 'show' : ''}`}>{PHASE_LABEL[phase]}</div>
        </div>
      </div>
    </div>
  )
}
