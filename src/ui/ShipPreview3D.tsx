import { useEffect, useRef } from 'react'
import type { ChassisStyle, FactionId, HullId } from '../data'
import { createShipPreview } from '../render/shipPreview'

type Props = {
  hullId: HullId
  chassisStyle: ChassisStyle
  factionColor: string
  factionId?: FactionId | string
}

export function ShipPreview3D({ hullId, chassisStyle, factionColor, factionId }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const previewRef = useRef<ReturnType<typeof createShipPreview> | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const preview = createShipPreview(canvas)
    previewRef.current = preview
    const onResize = () => preview.resize()
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      preview.dispose()
      previewRef.current = null
    }
  }, [])

  useEffect(() => {
    void previewRef.current?.show(hullId, chassisStyle, factionColor, factionId)
  }, [hullId, chassisStyle, factionColor, factionId])

  return <canvas ref={canvasRef} className="ship-preview" />
}
