import { useState } from 'react'
import { ENVIRONMENT_DEFS, SPECIAL_LABEL } from '../data'
import {
  SLIDER_IDS,
  canColonize,
  colonyAt,
  colonyGross,
  colonyNet,
  empireById,
  fleetsAt,
  maxFactories,
  playerEmpire,
  productionBudget,
  shipCount,
  starById,
  visibleColonyOwner,
  visibleFleets,
  type Command,
  type GameState,
  type SliderId,
} from '../sim'
import { playSfx } from '../audio/sfx'
import { LockToggle } from './LockToggle'
import { PlanetPreview } from './PlanetPreview'
import { previewColonyReadout } from './colonyPreview'
import { starSeed } from './starSeed'

const SLIDER_LABEL: Record<SliderId, string> = { ship: 'Ship', def: 'Def', ind: 'Ind', eco: 'Eco', tech: 'Tech' }

export function PlanetView({
  state,
  starId,
  fromPlanets,
  dispatch,
  onClose,
  onBackToPlanets,
  onCycle,
  onReloc,
  onTrans,
}: {
  state: GameState
  starId: string
  fromPlanets: boolean
  dispatch: (command: Command) => void
  onClose: () => void
  onBackToPlanets: () => void
  onCycle: (starId: string) => void
  onReloc: () => void
  onTrans: () => void
}) {
  const [reserveAmt, setReserveAmt] = useState(0)
  const player = playerEmpire(state)
  const star = starById(state, starId)
  const colony = colonyAt(state, starId)
  const ownerId = visibleColonyOwner(state, player, starId)
  const owned = Boolean(colony && colony.ownerId === player.id)
  const myColonies = state.colonies.filter((item) => item.ownerId === player.id)
  const cycleIndex = myColonies.findIndex((item) => item.starId === starId)
  const orbitFleets = visibleFleets(state, player).filter((fleet) => fleet.starId === starId)
  const orbitCount = orbitFleets.reduce((sum, fleet) => sum + shipCount(fleet), 0)
  const env = star?.planet ? ENVIRONMENT_DEFS[star.planet.environment] : null
  const minerals = star?.planet ? SPECIAL_LABEL[star.planet.special] || 'Average' : '—'
  const ownerName = ownerId ? empireById(state, ownerId)?.name ?? 'Unknown' : 'Unclaimed'
  const budget = owned && colony ? productionBudget(state, colony) : 0

  const cycle = (dir: number) => {
    if (myColonies.length === 0) return
    playSfx('click')
    const start = cycleIndex >= 0 ? cycleIndex : dir > 0 ? -1 : 0
    const next = myColonies[(start + dir + myColonies.length) % myColonies.length]!
    onCycle(next.starId)
  }

  if (!star?.planet) return null

  return (
    <div className="planet-view" data-testid="planet-view" role="dialog" aria-label="Planet View">
      <header className="planet-view-top">
        <div className="planet-view-cycle">
          <button className="btn" data-testid="planet-view-prev" disabled={myColonies.length === 0} onClick={() => cycle(-1)} aria-label="Previous colony">‹</button>
          <button className="btn" data-testid="planet-view-next" disabled={myColonies.length === 0} onClick={() => cycle(1)} aria-label="Next colony">›</button>
        </div>
        <div className="planet-view-title">
          <h2>{owned && colony ? colony.name : star.name}</h2>
          <span className="env-badge">{env?.name}{star.planet.fertile ? ' · Fertile' : ''} · {minerals}</span>
        </div>
        <div className="planet-view-actions">
          {fromPlanets && (
            <button className="btn" data-testid="planet-view-back" onClick={onBackToPlanets}>Back to Planets</button>
          )}
          <button className="btn" data-testid="planet-view-close" onClick={onClose}>Close</button>
        </div>
      </header>
      <div className="planet-view-body">
        <section className="planet-view-hero">
          <PlanetPreview
            biome={star.planet.environment}
            colonized={Boolean(ownerId)}
            shielded={Boolean(owned && colony && colony.planetShield > 0)}
            seed={starSeed(star.id)}
            variant="hero"
          />
          <div className="planet-view-badges">
            {owned && colony ? <span>Missile Bases {colony.bases}</span> : null}
            {owned && colony ? <span>Planetary Shield {colony.planetShield > 0 ? `Class ${colony.planetShield}` : 'none'}</span> : null}
            <span>Orbiting Fleet {orbitCount}</span>
          </div>
        </section>
        <section className="planet-view-side">
          {owned && colony ? (
            <>
              <div className="planet-view-stats">
                <span>Population {colony.pop} / {star.planet.maxPop}</span>
                <span>Factories {colony.factories} / {maxFactories(colony, star, player)}</span>
                <span>Missile Bases {colony.bases}</span>
                <span>Planetary Shield {colony.planetShield > 0 ? `Class ${colony.planetShield}` : 'none'}</span>
                <span>Production {Math.floor(colonyNet(state, colony))} / {Math.floor(colonyGross(state, colony))} BC</span>
                <span>Waste {Math.floor(colony.waste)} · {colony.waste > 0 ? 'polluted' : 'clean'}</span>
              </div>
              {SLIDER_IDS.map((id) => {
                const readout = previewColonyReadout(state, starId, id, budget)
                return (
                  <div key={id} className="slider-row">
                    <LockToggle
                      locked={colony.locks[id]}
                      onToggle={() => dispatch({ type: 'toggleLock', starId, slider: id })}
                      testId={`planet-lock-${id}`}
                    />
                    <span>{SLIDER_LABEL[id]}</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={colony.sliders[id]}
                      disabled={colony.locks[id]}
                      onChange={(e) => dispatch({ type: 'setSlider', starId, slider: id, value: Number(e.target.value) })}
                    />
                    <em className={readout.alert ? 'waste' : undefined}>{readout.text}</em>
                  </div>
                )
              })}
              <label className="build-row">Build
                <select value={colony.buildDesignId} onChange={(e) => dispatch({ type: 'setBuildDesign', starId, designId: e.target.value })}>
                  {player.designs.map((design) => <option key={design.id} value={design.id}>{design.name}</option>)}
                </select>
              </label>
              <div className="row colony-actions">
                <button className="btn" onClick={onReloc}>RELOC</button>
                <button className="btn" onClick={onTrans}>TRANS</button>
                <button
                  className="btn"
                  data-testid="planet-reserve-apply"
                  disabled={player.treasury <= 0}
                  onClick={() => {
                    dispatch({ type: 'transferReserve', starId, amount: Math.min(reserveAmt || Math.floor(player.treasury), Math.floor(player.treasury)) })
                    setReserveAmt(0)
                  }}
                >
                  RESERVE
                </button>
              </div>
              <label className="audio-row">Reserve {Math.floor(colony.reserve)} / {Math.floor(player.treasury)} BC
                <input
                  data-testid="planet-reserve-slider"
                  type="range"
                  min={0}
                  max={Math.max(0, Math.floor(player.treasury))}
                  value={Math.min(reserveAmt, Math.floor(player.treasury))}
                  onChange={(e) => setReserveAmt(Number(e.target.value))}
                />
              </label>
            </>
          ) : (
            <div className="planet-scout-card" data-testid="planet-scout-card">
              <b>Scout report</b>
              <p>Environment {env?.name}{star.planet.fertile ? ' · Fertile' : ''}</p>
              <p>Mineral Richness {minerals}</p>
              <p>Max Pop {star.planet.maxPop}</p>
              <p>Owner / Empire {ownerName}</p>
              {!ownerId && (
                <p className="muted">
                  {canColonize(player, star)
                    ? 'Uninhabited. Send a colony ship to found a colony.'
                    : 'Uninhabited. This environment needs later planetology before you can colonize.'}
                </p>
              )}
              {ownerId && ownerId !== player.id ? <p className="muted">Foreign colony. Scout intel only.</p> : null}
              {fleetsAt(state, starId).length > 0 ? <p>Ships in orbit nearby.</p> : null}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
