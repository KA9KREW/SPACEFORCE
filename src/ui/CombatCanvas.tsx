import { useEffect, useRef } from 'react'
import { createCombatView, type CombatViewHandle } from '../render/combatView'
import type { CombatState, GameState } from '../sim'

type Props = {
  game: GameState
  combat: CombatState
  onCell: (x: number, y: number) => void
  onShip: (shipId: string) => void
}

export function CombatCanvas({ game, combat, onCell, onShip }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const viewRef = useRef<CombatViewHandle | null>(null)
  const cellRef = useRef(onCell)
  const shipRef = useRef(onShip)
  cellRef.current = onCell
  shipRef.current = onShip

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const view = createCombatView(
      canvas,
      (x, y) => cellRef.current(x, y),
      (id) => shipRef.current(id),
    )
    viewRef.current = view
    const onResize = () => view.resize()
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      view.dispose()
    }
  }, [])

  useEffect(() => {
    viewRef.current?.setCombat(game, combat)
  }, [game, combat])

  return <canvas ref={canvasRef} className="viewport" />
}
