import { useEffect, useRef } from 'react'
import type { EnvironmentId } from '../data'
import { createPlanetPreview, type PlanetPreviewHandle, type PlanetPreviewMode } from '../render/planetPreview'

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
  variant?: PlanetPreviewMode
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const viewRef = useRef<PlanetPreviewHandle | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let view: PlanetPreviewHandle | null = null
    try {
      view = createPlanetPreview(canvas, variant)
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
  }, [variant])

  useEffect(() => {
    void viewRef.current?.setPlanet({ biome, colonized, shielded, seed, rings: variant !== 'thumb' })
  }, [biome, colonized, shielded, seed, variant])

  const className = variant === 'hero' ? 'planet-hero-canvas' : variant === 'showcase' ? 'planet-showcase-canvas' : 'planet-preview'
  const testId = variant === 'hero' ? 'planet-hero-canvas' : variant === 'showcase' ? 'planet-showcase-canvas' : 'planet-preview'
  return <canvas ref={canvasRef} className={className} data-testid={testId} />
}
