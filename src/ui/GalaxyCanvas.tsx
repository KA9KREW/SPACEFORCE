import { useEffect, useRef, useState } from 'react'
import { createGalaxyView, type GalaxyHit, type GalaxyViewHandle } from '../render/galaxyView'
import type { StarLabel } from '../render/labels'
import type { GameState } from '../sim'

type Props = {
  state: GameState | null
  menuMode: boolean
  onHover: (starId: string | null) => void
  onClick: (hit: GalaxyHit) => void
  focusStarId?: string | null
  focusNonce?: number
}

export function GalaxyCanvas({ state, menuMode, onHover, onClick, focusStarId, focusNonce }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const viewRef = useRef<GalaxyViewHandle | null>(null)
  const hoverRef = useRef(onHover)
  const clickRef = useRef(onClick)
  const [labels, setLabels] = useState<StarLabel[]>([])
  hoverRef.current = onHover
  clickRef.current = onClick

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const view = createGalaxyView(
      canvas,
      (id) => hoverRef.current(id),
      (id) => clickRef.current(id),
      (next) => setLabels(next),
    )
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
  }, [])

  useEffect(() => {
    viewRef.current?.setState(state, menuMode)
  }, [state, menuMode])

  useEffect(() => {
    if (focusStarId) viewRef.current?.focusStar(focusStarId)
  }, [focusStarId, focusNonce])

  return (
    <>
      <canvas ref={canvasRef} className={`viewport ${menuMode ? 'viewport-locked' : ''}`} />
      <div className="star-labels">
        {labels.filter((l) => l.visible).map((label) => (
          <div
            key={label.id}
            className={`star-label ${label.known ? '' : 'unknown'}`}
            style={{
              transform: `translate(${label.x}px, ${label.y}px) scale(${label.scale})`,
              borderColor: label.color,
            }}
          >
            <span className="pip" style={{ background: label.color }} />
            <span>{label.name}</span>
            {label.colony ? <span className="colony-ico">◆</span> : null}
            {label.outpost && !label.colony ? <span className="outpost-ico">◎</span> : null}
            {label.fleets > 0 ? <span className="fleet-badge">{label.fleets}</span> : null}
          </div>
        ))}
      </div>
    </>
  )
}
