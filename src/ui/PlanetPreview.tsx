import { useEffect, useRef } from 'react'
import type { BiomeId } from '../data'
import { createPlanetPreview } from '../render/planetPreview'

type Props = { biome: BiomeId; rings: boolean; seed: number }

export function PlanetPreview({ biome, rings, seed }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const preview = createPlanetPreview(canvas)
    void preview.show(biome, rings, seed)
    const onResize = () => preview.resize()
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      preview.dispose()
    }
  }, [biome, rings, seed])

  return <canvas ref={canvasRef} className="preview" />
}
