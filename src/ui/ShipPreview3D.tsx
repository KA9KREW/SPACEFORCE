import { useEffect, useRef } from 'react'
import type { HullId } from '../data'
import { createShipPreview, type ShipPreviewHandle } from '../render/shipPreview'

export function ShipPreview3D({
  hull,
  color,
  skinId,
  raceId,
  className = 'ship-preview',
}: {
  hull: HullId
  color: string
  skinId?: string
  raceId?: string
  className?: string
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const viewRef = useRef<ShipPreviewHandle | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let view: ShipPreviewHandle | null = null
    try {
      view = createShipPreview(canvas)
    } catch {
      view = null
    }
    viewRef.current = view
    const onResize = () => view?.resize()
    const observer = new ResizeObserver(onResize)
    observer.observe(canvas)
    window.addEventListener('resize', onResize)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', onResize)
      view?.dispose()
      viewRef.current = null
    }
  }, [])

  useEffect(() => {
    viewRef.current?.setHull(hull, color, skinId, raceId)
  }, [hull, color, skinId, raceId])

  return <canvas ref={canvasRef} className={className} data-testid="ship-preview" />
}
