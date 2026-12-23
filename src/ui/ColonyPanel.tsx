import { useState } from 'react'
import { BIOME_DEFS, BUILDINGS, BUILDING_BY_ID, SPECIAL_DEFS } from '../data'
import {
  SLIDER_KEYS,
  biomeLockReason,
  canBuild,
  colonyOutput,
  dist,
  fleetFuel,
  vaultLocked,
  type Command,
  type GameState,
  type SliderKey,
} from '../sim'
import { PlanetPreview } from './PlanetPreview'

type Props = {
  state: GameState
  dispatch: (command: Command) => void
}

const SLIDER_LABEL: Record<SliderKey, string> = {
  ship: 'Ship',
  def: 'Def',
  ind: 'Ind',
  eco: 'Eco',
  tech: 'Tech',
}

type Tab = 'colony' | 'fleets' | 'buildings'

export function ColonyPanel({ state, dispatch }: Props) {
  const [tab, setTab] = useState<Tab>('colony')
  const star = state.stars.find((s) => s.id === state.selectedStarId)
  if (!star) {
    return (
      <aside className="panel">
        <h3>No system selected</h3>
        <p className="muted">Click a star to inspect worlds, colonies, and fleets.</p>
      </aside>
    )
  }
  const known = state.empires.find((e) => e.id === state.playerEmpireId)?.knownStars.includes(star.id)
  const colony = state.colonies.find((c) => c.starId === star.id)
  const planet = colony ? star.planets.find((p) => p.id === colony.planetId) ?? star.planets[0] : star.planets[0]
  const fleets = state.fleets.filter((f) => f.starId === star.id)
  const playerFleets = fleets.filter((f) => f.empireId === state.playerEmpireId)
  const owner = colony ? state.empires.find((e) => e.id === colony.empireId) : undefined
  const player = state.empires.find((e) => e.id === state.playerEmpireId)

  return (
    <aside className="panel">
      <h3>{known ? star.name : 'Unknown Star'}</h3>
      <div className="muted">Class {star.spectral} · {star.planets.length} worlds</div>
      {planet && known ? <PlanetPreview biome={planet.biome} rings={planet.rings} seed={star.x + star.y} /> : null}
      {known && planet ? (
        <p className="planet-line">
          {planet.name} · {BIOME_DEFS[planet.biome].name} · {planet.size}
          {planet.special !== 'none' ? ` · ${SPECIAL_DEFS[planet.special].name}` : ''}
        </p>
      ) : (
        <p className="muted">Unscouted. Send a fleet to reveal this system.</p>
      )}

      <div className="tabs">
        <button className={`btn ${tab === 'colony' ? 'primary' : ''}`} onClick={() => setTab('colony')}>Colony</button>
        <button className={`btn ${tab === 'fleets' ? 'primary' : ''}`} onClick={() => setTab('fleets')}>Fleets</button>
        <button className={`btn ${tab === 'buildings' ? 'primary' : ''}`} onClick={() => setTab('buildings')}>Buildings</button>
      </div>

      <div className="panel-body">
        {tab === 'colony' && colony && colony.empireId === state.playerEmpireId ? (
          <>
            <div className="muted">Population {colony.pop.toFixed(1)} / {colony.maxPop}</div>
            {colony.plague > 0 ? <div className="muted">Plague outbreak · {colony.plague.toFixed(1)} cycles remaining</div> : null}
            {planet ? <div className="muted">Terraform {planet.terraform.toFixed(1)} / 3</div> : null}
            <div className="muted">
              Output I{colonyOutput(state, colony).industry.toFixed(1)} · R{colonyOutput(state, colony).research.toFixed(1)}
            </div>
            {SLIDER_KEYS.map((key) => (
              <label key={key} className="slider">
                <span>{SLIDER_LABEL[key]}</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={colony.sliders[key]}
                  onChange={(e) => dispatch({ type: 'setSlider', colonyId: colony.id, key, value: Number(e.target.value) })}
                />
                <span>{colony.sliders[key]}</span>
              </label>
            ))}
          </>
        ) : null}
        {tab === 'colony' && colony && colony.empireId !== state.playerEmpireId ? (
          <p>Held by {owner?.name}. Hostile world.</p>
        ) : null}

        {tab === 'buildings' && colony && colony.empireId === state.playerEmpireId ? (
          <>
            <div className="list">
              {BUILDINGS.map((b) => {
                const reason = canBuild(state, colony, b.id)
                return (
                  <button
                    key={b.id}
                    className="btn"
                    disabled={Boolean(reason)}
                    onClick={() => dispatch({ type: 'queueBuilding', colonyId: colony.id, buildingId: b.id })}
                  >
                    {b.name} ({b.cost}) {reason ? `· ${reason}` : ''}
                  </button>
                )
              })}
            </div>
            <h3>Queue</h3>
            <div className="list">
              {colony.queue.length === 0 ? <div className="muted">Empty</div> : null}
              {colony.queue.map((item, index) => (
                <div className="chip" key={`${item.kind}-${index}`}>
                  <span>
                    {item.kind === 'building' ? BUILDING_BY_ID[item.id].name : item.designId} · {item.remaining.toFixed(0)}
                  </span>
                  <button className="btn" onClick={() => dispatch({ type: 'cancelQueue', colonyId: colony.id, index })}>X</button>
                </div>
              ))}
            </div>
            <h3>Shipyard</h3>
            <div className="list">
              {player?.designs.map((d) => (
                <button key={d.id} className="btn" onClick={() => dispatch({ type: 'queueShip', colonyId: colony.id, designId: d.id })}>
                  Build {d.name}
                </button>
              ))}
            </div>
          </>
        ) : null}

        {tab === 'fleets' ? (
          <>
            <div className="list">
              {fleets.length === 0 ? <div className="muted">No fleets in system</div> : null}
              {fleets.map((fleet) => {
                const empire = state.empires.find((e) => e.id === fleet.empireId)
                return (
                  <button
                    key={fleet.id}
                    className="btn"
                    onClick={() => dispatch({ type: 'selectFleet', fleetId: fleet.id })}
                  >
                    {empire?.name}: {fleet.ships.map((s) => s.hullId).join(', ')}
                    {fleet.empireId === state.playerEmpireId ? ` · fuel ${fleetFuel(state, fleet).toFixed(0)}` : ''}
                  </button>
                )
              })}
            </div>
            {star.vault && vaultLocked(state, star.id) ? <p className="muted">Ancient Vault sealed. Defeat the Guardian to land.</p> : null}
            {player && planet && biomeLockReason(player, planet.biome) && !planet.colonyId ? (
              <p className="muted">{biomeLockReason(player, planet.biome)}</p>
            ) : null}
            {playerFleets[0] && planet && !planet.colonyId && !vaultLocked(state, star.id) ? (
              <button className="btn gold" onClick={() => dispatch({ type: 'colonize', fleetId: playerFleets[0]!.id, planetId: planet.id })}>
                Colonize {planet.name}
              </button>
            ) : null}
            {colony && colony.empireId === state.playerEmpireId && player?.techs.includes('terraforming') ? (
              <button className="btn" onClick={() => dispatch({ type: 'terraform', colonyId: colony.id })}>Terraform World (20)</button>
            ) : null}
            {playerFleets[0] && colony && colony.empireId !== state.playerEmpireId ? (
              <button className="btn danger" onClick={() => dispatch({ type: 'beginAssault', fleetId: playerFleets[0]!.id, planetId: colony.planetId })}>
                Planetary Assault
              </button>
            ) : null}
            {state.selectedFleetId ? (
              <>
                <p className="muted">Fleet selected. Click a destination or plot a course.</p>
                <div className="list">
                  {state.stars
                    .filter((s) => {
                      const fleet = state.fleets.find((f) => f.id === state.selectedFleetId)
                      if (!fleet?.starId || s.id === fleet.starId) return false
                      const from = state.stars.find((x) => x.id === fleet.starId)
                      return Boolean(from && dist(from, s) <= fleetFuel(state, fleet) + 0.01)
                    })
                    .sort((a, b) => {
                      const fleet = state.fleets.find((f) => f.id === state.selectedFleetId)
                      const from = state.stars.find((x) => x.id === fleet?.starId)
                      if (!from) return 0
                      return dist(from, a) - dist(from, b)
                    })
                    .map((s) => (
                      <button
                        key={s.id}
                        className="btn"
                        onClick={() => dispatch({ type: 'moveFleet', fleetId: state.selectedFleetId!, starId: s.id })}
                      >
                        Plot course: {s.name}
                      </button>
                    ))}
                </div>
              </>
            ) : null}
          </>
        ) : null}
      </div>
    </aside>
  )
}
