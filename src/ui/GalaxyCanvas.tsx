import { useEffect, useRef } from 'react'
import { createGalaxyView, type GalaxyViewHandle } from '../render/galaxyView'
import type { GameState } from '../sim'

type Props = {
  state: GameState | null
  menuMode: boolean
  onHover: (starId: string | null) => void
  onClick: (starId: string) => void
}

export function GalaxyCanvas({ state, menuMode, onHover, onClick }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const viewRef = useRef<GalaxyViewHandle | null>(null)
  const hoverRef = useRef(onHover)
  const clickRef = useRef(onClick)
  hoverRef.current = onHover
  clickRef.current = onClick

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const view = createGalaxyView(
      canvas,
      (id) => hoverRef.current(id),
      (id) => clickRef.current(id),
    )
    viewRef.current = view
    const onResize = () => view.resize()
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      view.dispose()
      viewRef.current = null
    }
  }, [])

  useEffect(() => {
    viewRef.current?.setState(state, menuMode)
  }, [state, menuMode])

  return <canvas ref={canvasRef} className="viewport" />
}
