import { useEffect, useRef, useState } from 'react'
import { createCombatView, type CombatBar, type CombatViewHandle } from '../render/combatView'
import type { AssaultState, CombatState, GameState } from '../sim'

type Props = {
  game: GameState
  combat: CombatState | null
  assault: AssaultState | null
  bombardPulse: number
  invadePulse: number
  onCell: (x: number, y: number) => void
  onShip: (shipId: string) => void
}

export function CombatCanvas({ game, combat, assault, bombardPulse, invadePulse, onCell, onShip }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const viewRef = useRef<CombatViewHandle | null>(null)
  const cellRef = useRef(onCell)
  const shipRef = useRef(onShip)
  const [bars, setBars] = useState<CombatBar[]>([])
  cellRef.current = onCell
  shipRef.current = onShip

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const view = createCombatView(
      canvas,
      (x, y) => cellRef.current(x, y),
      (id) => shipRef.current(id),
      (next) => setBars(next),
    )
    viewRef.current = view
    const onResize = () => view.resize()
    window.addEventListener('resize', onResize)
    window.visualViewport?.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      window.visualViewport?.removeEventListener('resize', onResize)
      view.dispose()
    }
  }, [])

  useEffect(() => {
    if (combat) viewRef.current?.setCombat(game, combat)
    else if (assault) viewRef.current?.setAssault(game, assault)
  }, [game, combat, assault])

  useEffect(() => {
    if (bombardPulse > 0) viewRef.current?.playBombard()
  }, [bombardPulse])

  useEffect(() => {
    if (invadePulse > 0) viewRef.current?.playInvade()
  }, [invadePulse])

  return (
    <>
      <canvas ref={canvasRef} className="viewport" />
      <div className="combat-bars">
        {bars.filter((b) => b.visible).map((bar) => (
          <div key={bar.id} className="combat-bar" style={{ transform: `translate(${bar.x}px, ${bar.y}px)` }}>
            <div className="hp"><i style={{ width: `${Math.max(0, (bar.hp / bar.maxHp) * 100)}%` }} /></div>
            <div className="sh"><i style={{ width: `${bar.maxShields ? (bar.shields / bar.maxShields) * 100 : 0}%` }} /></div>
          </div>
        ))}
      </div>
    </>
  )
}
