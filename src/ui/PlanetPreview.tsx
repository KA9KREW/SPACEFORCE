import { useEffect, useRef } from 'react'
import type { EnvironmentId } from '../data'
import { createPlanetPreview } from '../render/planetPreview'

export function PlanetPreview({ biome, colonized }: { biome: EnvironmentId; colonized: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const view = createPlanetPreview(canvas)
    void view.setPlanet(biome, colonized)
    const onResize = () => view.resize()
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      view.dispose()
    }
  }, [biome, colonized])

  return <canvas ref={canvasRef} className="planet-preview" />
}
