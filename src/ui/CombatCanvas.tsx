import { useEffect, useRef, useState } from 'react'
import { createCombatView, type CombatLabel, type CombatViewHandle } from '../render/combatView'
import type { BattleState, GameState } from '../sim'

export function CombatCanvas({
  state,
  battle,
  selectedId,
  mode,
  onCell,
}: {
  state: GameState
  battle: BattleState
  selectedId: string | null
  mode: 'move' | 'fire' | 'special' | 'scan'
  onCell: (x: number, y: number) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const viewRef = useRef<CombatViewHandle | null>(null)
  const clickRef = useRef(onCell)
  const [labels, setLabels] = useState<CombatLabel[]>([])
  useEffect(() => {
    clickRef.current = onCell
  }, [onCell])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const view = createCombatView(canvas, setLabels)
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
    viewRef.current?.setBattle(state, battle, selectedId, mode)
  }, [state, battle, selectedId, mode])

  return (
    <div className="combat-stage">
      <canvas
        ref={canvasRef}
        className="combat-canvas"
        onClick={(event) => {
          const cell = viewRef.current?.cellAt(event.clientX, event.clientY)
          if (cell) clickRef.current(cell.x, cell.y)
        }}
      />
      <div className="combat-labels">
        {labels.map((label) => (
          <span key={label.id} className={`stack-badge ${label.kind === 'planet' ? 'planet-badge' : ''}`} style={{ left: label.x, top: label.y, color: label.color }}>
            {label.text}
          </span>
        ))}
      </div>
    </div>
  )
}
