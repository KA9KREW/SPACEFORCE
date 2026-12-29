import { useEffect, useRef, useState } from 'react'
import { createGalaxyView, type GalaxyHit, type GalaxyViewHandle } from '../render/galaxyView'
import type { StarLabel, TransportBadge } from '../render/labels'
import type { GameState } from '../sim'

type Props = {
  state: GameState | null
  menuMode: boolean
  previewFrom?: string | null
  previewDest?: string | null
  previewInRange?: boolean
  onHover: (starId: string | null) => void
  onClick: (hit: GalaxyHit) => void
  focusStarId?: string | null
  zoomRef?: { current: ((direction: number) => void) | null }
}

export function GalaxyCanvas({
  state,
  menuMode,
  previewFrom,
  previewDest,
  previewInRange = true,
  onHover,
  onClick,
  focusStarId,
  zoomRef,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const viewRef = useRef<GalaxyViewHandle | null>(null)
  const hoverRef = useRef(onHover)
  const clickRef = useRef(onClick)
  const [labels, setLabels] = useState<StarLabel[]>([])
  const [badges, setBadges] = useState<TransportBadge[]>([])
  useEffect(() => {
    hoverRef.current = onHover
    clickRef.current = onClick
  }, [onHover, onClick])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let view: GalaxyViewHandle | null = null
    try {
      view = createGalaxyView(
        canvas,
        (id) => hoverRef.current(id),
        (hit) => clickRef.current(hit),
        (next) => setLabels(next),
        (next) => setBadges(next),
      )
    } catch {
      view = null
    }
    viewRef.current = view
    if (zoomRef) zoomRef.current = (direction) => view?.zoomBy(direction)
    const onResize = () => view?.resize()
    window.addEventListener('resize', onResize)
    window.visualViewport?.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      window.visualViewport?.removeEventListener('resize', onResize)
      view?.dispose()
      viewRef.current = null
      if (zoomRef) zoomRef.current = null
    }
  }, [zoomRef])

  useEffect(() => {
    viewRef.current?.setState(state, menuMode)
  }, [state, menuMode])

  useEffect(() => {
    viewRef.current?.setPreview(previewFrom ?? null, previewDest ?? null, previewInRange)
  }, [previewFrom, previewDest, previewInRange])

  useEffect(() => {
    if (focusStarId) viewRef.current?.focusStar(focusStarId)
  }, [focusStarId])

  return (
    <div className="galaxy-stage">
      <canvas ref={canvasRef} className="galaxy-canvas" />
      <div className="star-labels">
        {labels
          .filter((label) => label.visible && label.name)
          .map((label) => (
            <span key={label.id} className="star-label" style={{ left: label.x, top: label.y, color: label.color }}>
              {label.name}
            </span>
          ))}
        {badges
          .filter((badge) => badge.visible)
          .map((badge) => (
            <span
              key={badge.id}
              className="transport-badge"
              data-testid="transport-badge"
              style={{ left: badge.x, top: badge.y, color: badge.color, borderColor: badge.color }}
            >
              {badge.text}
            </span>
          ))}
      </div>
    </div>
  )
}
