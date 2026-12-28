import { useEffect, useRef } from 'react'
import type { HullId } from '../data'
import { createShipPreview, type ShipPreviewHandle } from '../render/shipPreview'

export function ShipPreview3D({ hull, color }: { hull: HullId; color: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const viewRef = useRef<ShipPreviewHandle | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const view = createShipPreview(canvas)
    viewRef.current = view
    const onResize = () => view.resize()
    const observer = new ResizeObserver(onResize)
    observer.observe(canvas)
    window.addEventListener('resize', onResize)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', onResize)
      view.dispose()
      viewRef.current = null
    }
  }, [])

  useEffect(() => {
    viewRef.current?.setHull(hull, color)
  }, [hull, color])

  return <canvas ref={canvasRef} className="ship-preview" />
}
