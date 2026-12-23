import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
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

export type CombatCanvasHandle = {
  fitArena: () => void
  centerActive: () => void
}

export const CombatCanvas = forwardRef<CombatCanvasHandle, Props>(function CombatCanvas(
  { game, combat, assault, bombardPulse, invadePulse, onCell, onShip },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const viewRef = useRef<CombatViewHandle | null>(null)
  const cellRef = useRef(onCell)
  const shipRef = useRef(onShip)
  const [bars, setBars] = useState<CombatBar[]>([])
  const [floaters, setFloaters] = useState<{ id: number; text: string; x: number; y: number }[]>([])
  const lastFx = useRef(0)
  cellRef.current = onCell
  shipRef.current = onShip
  useImperativeHandle(ref, () => ({
    fitArena: () => viewRef.current?.fitArena(),
    centerActive: () => viewRef.current?.centerActive(),
  }))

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
    const fx = combat?.lastFx
    if (!fx || fx.seq === lastFx.current || !fx.label) return
    lastFx.current = fx.seq
    const bar = bars.find((b) => b.id === fx.toId)
    const id = fx.seq
    setFloaters((prev) => [...prev, { id, text: fx.label, x: bar?.x ?? 120, y: bar?.y ?? 80 }])
    const t = window.setTimeout(() => setFloaters((prev) => prev.filter((f) => f.id !== id)), 900)
    return () => window.clearTimeout(t)
  }, [combat?.lastFx, bars])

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
          <div key={bar.id} className="combat-bar" style={{ transform: `translate(${bar.x}px, ${bar.y - 18}px)` }}>
            <div className="hp"><i style={{ width: `${Math.max(0, (bar.hp / bar.maxHp) * 100)}%` }} /></div>
            <div className="sh"><i style={{ width: `${bar.maxShields ? (bar.shields / bar.maxShields) * 100 : 0}%` }} /></div>
          </div>
        ))}
        {floaters.map((f) => (
          <div key={f.id} className="dmg-float" style={{ transform: `translate(${f.x}px, ${f.y - 18}px)` }}>{f.text}</div>
        ))}
      </div>
    </>
  )
})
