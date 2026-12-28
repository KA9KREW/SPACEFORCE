import { useEffect, useRef } from 'react'
import type { EnvironmentId } from '../data'
import { createPlanetPreview, type PlanetPreviewHandle } from '../render/planetPreview'

export function PlanetPreview({
  biome,
  colonized,
  shielded = false,
  seed = 7,
  variant = 'thumb',
}: {
  biome: EnvironmentId
  colonized: boolean
  shielded?: boolean
  seed?: number
  variant?: 'thumb' | 'showcase'
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const viewRef = useRef<PlanetPreviewHandle | null>(null)
  const showcase = variant === 'showcase'

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let view: PlanetPreviewHandle | null = null
    try {
      view = createPlanetPreview(canvas, showcase)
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
  }, [showcase])

  useEffect(() => {
    void viewRef.current?.setPlanet({ biome, colonized, shielded, seed, rings: showcase })
  }, [biome, colonized, shielded, seed, showcase])

  return <canvas ref={canvasRef} className={showcase ? 'planet-showcase-canvas' : 'planet-preview'} data-testid={showcase ? 'planet-showcase-canvas' : 'planet-preview'} />
}
