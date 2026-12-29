import { useEffect, useRef, useState } from 'react'
import type { EnvironmentId } from '../data'
import { createBombardView, type BombardViewHandle } from '../render/bombardView'
import { colonyAt, starById, type BombardReport, type GameState } from '../sim'

export function BombardCinema({
  state,
  report,
  onBomb,
  onHold,
  onContinue,
}: {
  state: GameState
  report: BombardReport | null
  onBomb: () => void
  onHold: () => void
  onContinue: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const viewRef = useRef<BombardViewHandle | null>(null)
  const [starId, setStarId] = useState(state.pendingBombard?.starId ?? state.selectedStarId ?? '')
  useEffect(() => {
    if (state.pendingBombard?.starId) setStarId(state.pendingBombard.starId)
  }, [state.pendingBombard?.starId])
  const star = starById(state, starId)
  const colony = colonyAt(state, starId)
  const [shown, setShown] = useState({
    pop: colony?.pop ?? report?.popBefore ?? 0,
    factories: colony?.factories ?? report?.factoriesBefore ?? 0,
    bases: colony?.bases ?? report?.basesBefore ?? 0,
  })

  useEffect(() => {
    if (!report) {
      setShown({ pop: colony?.pop ?? 0, factories: colony?.factories ?? 0, bases: colony?.bases ?? 0 })
      return
    }
    const start = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const u = Math.min(1, (now - start) / 2200)
      setShown({
        pop: Math.round(report.popBefore + (report.popAfter - report.popBefore) * u),
        factories: Math.round(report.factoriesBefore + (report.factoriesAfter - report.factoriesBefore) * u),
        bases: Math.round(report.basesBefore + (report.basesAfter - report.basesBefore) * u),
      })
      if (u < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [report, colony?.pop, colony?.factories, colony?.bases])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const view = createBombardView(canvas)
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
    viewRef.current?.setScene({
      biome: (star?.planet?.environment ?? 'terran') as EnvironmentId,
      bombing: Boolean(report),
      shielded: (colony?.planetShield ?? 0) > 0,
      seed: starId.length + (star?.name.length ?? 0),
    })
  }, [report, star?.planet?.environment, star?.name, starId, colony?.planetShield])

  const before = report
    ? { pop: report.popBefore, factories: report.factoriesBefore, bases: report.basesBefore }
    : { pop: colony?.pop ?? 0, factories: colony?.factories ?? 0, bases: colony?.bases ?? 0 }

  return (
    <div className="assault-cinema bombard-panel" data-testid="bombard-cinema">
      <header className="assault-head">
        <b>Orbital Bombardment · {star?.name ?? colony?.name ?? 'Colony'}</b>
        <span>{report ? (report.destroyed ? 'Colony destroyed.' : 'Bombardment complete.') : 'Your fleet holds orbit. Bombard the colony?'}</span>
      </header>
      <canvas ref={canvasRef} className="assault-canvas" />
      <div className="assault-stats">
        <div><b>Population</b><span>{before.pop} → {shown.pop}</span></div>
        <div><b>Factories</b><span>{before.factories} → {shown.factories}</span></div>
        <div><b>Missile Bases</b><span>{before.bases} → {shown.bases}</span></div>
      </div>
      <div className="assault-actions">
        {!report && (
          <>
            <button className="btn primary" onClick={onBomb}>Bombard</button>
            <button className="btn" onClick={onHold}>Hold</button>
          </>
        )}
        {report && <button className="btn primary" onClick={onContinue}>Continue</button>}
      </div>
    </div>
  )
}
