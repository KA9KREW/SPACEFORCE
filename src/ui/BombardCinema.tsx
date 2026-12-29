import { useEffect, useMemo, useRef, useState } from 'react'
import { WEAPON_BY_ID, type EnvironmentId, type HullId } from '../data'
import { createBombardView, type BombardShipSpec, type BombardViewHandle } from '../render/bombardView'
import { colonyAt, empireById, starById, type BombardReport, type GameState } from '../sim'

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
  const attackerId = state.pendingBombard?.attackerId ?? state.playerId
  const attacker = empireById(state, attackerId)
  const [shown, setShown] = useState({
    pop: colony?.pop ?? report?.popBefore ?? 0,
    factories: colony?.factories ?? report?.factoriesBefore ?? 0,
    bases: colony?.bases ?? report?.basesBefore ?? 0,
  })

  const payloads = useMemo(() => {
    if (report?.payloads.length) return report.payloads
    const ids = new Set<string>()
    if (!attacker) return ['laser']
    for (const fleet of state.fleets) {
      if (fleet.ownerId !== attacker.id || fleet.starId !== starId) continue
      for (const designId of Object.keys(fleet.ships)) {
        const design = attacker.designs.find((item) => item.id === designId)
        design?.weapons.forEach((mount) => ids.add(mount.id))
      }
    }
    if (attacker.tech.known.includes('spores') || attacker.tech.known.includes('virus') || attacker.tech.known.includes('terminator')) ids.add('bio')
    if (ids.size === 0) ids.add('laser')
    return ids.size ? [...ids] : ['laser']
  }, [attacker, report, starId, state.fleets])

  const ships = useMemo(() => {
    const specs: BombardShipSpec[] = []
    if (!attacker) return specs
    for (const fleet of state.fleets) {
      if (fleet.ownerId !== attacker.id || fleet.starId !== starId) continue
      for (const [designId, count] of Object.entries(fleet.ships)) {
        if (count <= 0 || designId === 'transport') continue
        const design = attacker.designs.find((item) => item.id === designId)
        specs.push({
          hull: (design?.hull ?? 'small') as HullId,
          raceId: attacker.raceId,
          color: attacker.color,
        })
      }
    }
    return specs.length ? specs : [{ hull: 'large', raceId: attacker.raceId, color: attacker.color }]
  }, [attacker, starId, state.fleets])
  const shipKey = ships.map((ship) => `${ship.raceId}:${ship.hull}:${ship.color}`).join('|')
  const payloadKey = payloads.join('|')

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
      ships,
      payloads,
      bombing: Boolean(report),
      bases: report?.basesBefore ?? colony?.bases ?? 0,
      factories: report?.factoriesBefore ?? colony?.factories ?? 0,
      basesAfter: report?.basesAfter ?? colony?.bases ?? 0,
      factoriesAfter: report?.factoriesAfter ?? colony?.factories ?? 0,
    })
  }, [payloadKey, report, shipKey, star?.planet?.environment])

  const before = report
    ? { pop: report.popBefore, factories: report.factoriesBefore, bases: report.basesBefore }
    : { pop: colony?.pop ?? 0, factories: colony?.factories ?? 0, bases: colony?.bases ?? 0 }

  return (
    <div className="assault-cinema" data-testid="bombard-cinema">
      <header className="assault-head">
        <b>Orbital Bombardment · {star?.name ?? colony?.name ?? 'Colony'}</b>
        <span>{report ? (report.destroyed ? 'Colony destroyed.' : 'Bombardment complete.') : 'Your fleet holds orbit. Bombard the colony?'}</span>
      </header>
      <canvas ref={canvasRef} className="assault-canvas" />
      <div className="assault-stats">
        <div><b>Population</b><span>{before.pop} → {shown.pop}</span></div>
        <div><b>Factories</b><span>{before.factories} → {shown.factories}</span></div>
        <div><b>Missile Bases</b><span>{before.bases} → {shown.bases}</span></div>
        <div><b>Payload</b><span>{payloads.map((id) => WEAPON_BY_ID[id]?.name ?? (id === 'bio' ? 'Bio-Toxin' : id)).join(', ')}</span></div>
      </div>
      <div className="assault-actions">
        {!report && (
          <>
            <button className="btn primary" onClick={onBomb}>Bomb</button>
            <button className="btn" onClick={onHold}>Hold</button>
          </>
        )}
        {report && <button className="btn primary" onClick={onContinue}>Continue</button>}
      </div>
    </div>
  )
}
