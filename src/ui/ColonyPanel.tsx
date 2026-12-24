import { useState } from 'react'
import { BIOME_DEFS, BUILDINGS, BUILDING_BY_ID, LEADER_BY_ID, SPECIAL_DEFS } from '../data'
import {
  SLIDER_KEYS,
  biomeColonizable,
  canBuild,
  canRefitAt,
  colonyOutput,
  dist,
  fleetCanReach,
  fleetEtaTurns,
  fleetFuel,
  queueTurnsLeft,
  gravityLabel,
  outpostAtPlanet,
  vaultLocked,
  type Command,
  type GameState,
  type SliderKey,
} from '../sim'
import { PlanetPreview } from './PlanetPreview'
import { PortraitFrame } from './PortraitFrame'
import { leaderPortraitUrl } from './portraits'

type Props = {
  state: GameState
  dispatch: (command: Command) => void
  onClose: () => void
  onSurface: () => void
}

const SLIDER_LABEL: Record<SliderKey, string> = {
  ship: 'Ship',
  def: 'Def',
  ind: 'Build',
  eco: 'Eco',
  tech: 'Tech',
}

type Tab = 'colony' | 'fleets' | 'buildings'

function orbitLabel(body: { kind: string; name: string }, index: number): string {
  if (body.kind === 'belt') return 'Belt'
  if (body.kind === 'gas') return 'Gas'
  return ['I', 'II', 'III', 'IV', 'V'][index] ?? String(index + 1)
}

export function ColonyPanel({ state, dispatch, onClose, onSurface }: Props) {
  const [tab, setTab] = useState<Tab>('colony')
  const star = state.stars.find((s) => s.id === state.selectedStarId)
  if (!star) return null
  const known = state.empires.find((e) => e.id === state.playerEmpireId)?.knownStars.includes(star.id)
  const planet = star.planets.find((p) => p.id === state.selectedPlanetId) ?? star.planets[0]
  const colony = planet ? state.colonies.find((c) => c.planetId === planet.id) : undefined
  const fleets = state.fleets.filter((f) => f.starId === star.id)
  const playerFleets = fleets.filter((f) => f.empireId === state.playerEmpireId)
  const owner = colony ? state.empires.find((e) => e.id === colony.empireId) : undefined
  const player = state.empires.find((e) => e.id === state.playerEmpireId)
  const kindLabel = planet?.kind === 'belt' ? 'Asteroid Belt' : planet?.kind === 'gas' ? 'Gas Giant' : 'World'
  const selectedFleet = playerFleets.find((f) => f.id === state.selectedFleetId) ?? playerFleets[0]
  const output = colony ? colonyOutput(state, colony) : null

  return (
    <aside className="panel open system-drawer">
      <div className="panel-head drawer-top">
        <h3>{known ? star.name : 'Unknown Star'}</h3>
        {known ? (
          <div className="orbit-switch">
            {star.planets.map((body, index) => {
              const held = state.colonies.find((c) => c.planetId === body.id)
              return (
                <button
                  key={body.id}
                  className={`btn orbit-btn ${planet?.id === body.id ? 'primary' : ''}`}
                  onClick={() => dispatch({ type: 'selectPlanet', planetId: body.id })}
                >
                  {orbitLabel(body, index)}
                  {held ? ' ●' : ''}
                </button>
              )
            })}
          </div>
        ) : null}
        <button className="btn icon-btn" onClick={onClose} aria-label="Close system">×</button>
      </div>
      <div className="muted orbit-meta">Class {star.spectral} · {star.planets.length} orbital bodies</div>
      {planet && known ? <PlanetPreview biome={planet.biome} rings={planet.rings} seed={star.x + star.y + planet.orbit} /> : null}
      {known && planet ? (
        <p className="planet-line">
          {planet.name} · {kindLabel} · {BIOME_DEFS[planet.biome].name} · {planet.size} · {gravityLabel(planet.gravity)}
          {planet.special !== 'none' ? ` · ${SPECIAL_DEFS[planet.special].name}` : ''}
          {outpostAtPlanet(state, planet.id) ? ' · Orbital Outpost' : ''}
          {star.ancientVault ? ' · Ancient Vault' : ''}
          {star.riftPortal ? ' · Rift Portal' : ''}
        </p>
      ) : (
        <p className="muted">Unscouted. Send a fleet to reveal this system.</p>
      )}
      {star.ancientVault && vaultLocked(state, star.id) ? (
        <p className="gold-line">Orion Guardian seals this vault until defeated in combat.</p>
      ) : null}
      {star.riftPortal && state.crisis.portalAlive ? (
        <p className="gold-line">Invader Rift Portal active. Collapse it in tactical combat.</p>
      ) : null}

      <div className="tabs">
        <button className={`btn ${tab === 'colony' ? 'primary' : ''}`} onClick={() => setTab('colony')}>Colony</button>
        <button className={`btn ${tab === 'fleets' ? 'primary' : ''}`} onClick={() => setTab('fleets')}>Fleets</button>
        <button className={`btn ${tab === 'buildings' ? 'primary' : ''}`} onClick={() => setTab('buildings')}>Buildings</button>
      </div>

      <div className="panel-body">
        {tab === 'colony' && colony && colony.empireId === state.playerEmpireId ? (
          <>
            <div className="colony-stats">
              <span>Pop {colony.pop.toFixed(1)}/{colony.maxPop}</span>
              <span>Fac {colony.factories.toFixed(1)}</span>
              <span>{planet ? BIOME_DEFS[planet.biome].name : ''}</span>
              {output ? <span>I{output.industry.toFixed(1)} R{output.research.toFixed(1)}</span> : null}
              {output ? (
                <span>
                  Food {output.food.toFixed(1)}
                  {colony.foodImport > 0 || colony.foodExport > 0
                    ? ` (${colony.foodExport > 0 ? `-${colony.foodExport.toFixed(1)}` : ''}${colony.foodImport > 0 ? `+${colony.foodImport.toFixed(1)}` : ''} via Freighters)`
                    : ''}
                </span>
              ) : null}
              <label className="ship-build">
                Build Ship
                <select
                  defaultValue=""
                  onChange={(e) => {
                    if (!e.target.value) return
                    dispatch({ type: 'queueShip', colonyId: colony.id, designId: e.target.value })
                    e.target.value = ''
                  }}
                >
                  <option value="">Select design</option>
                  {player?.designs.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </label>
            </div>
            {colony.governorId && LEADER_BY_ID[colony.governorId] ? (
              <p className="gold-line compact-hide leader-mini">
                <PortraitFrame
                  src={leaderPortraitUrl(colony.governorId, LEADER_BY_ID[colony.governorId]!.portrait)}
                  alt={LEADER_BY_ID[colony.governorId]!.name}
                  accent={LEADER_BY_ID[colony.governorId]!.color}
                  size="xs"
                />
                Gov {LEADER_BY_ID[colony.governorId]!.name}
              </p>
            ) : null}
            <button className="btn primary surface-open" onClick={onSurface}>
              Surface
            </button>
            {colony.plagueTurns > 0 ? <p className="gold-line">Plague · {colony.plagueTurns}t</p> : null}
            {player?.techs.includes('terraforming') && planet && BIOME_DEFS[planet.biome].terraformTo ? (
              <button className="btn gold compact-hide" onClick={() => dispatch({ type: 'terraform', colonyId: colony.id })}>
                Terraform ({BIOME_DEFS[planet.biome].name}) · 25 treasury
              </button>
            ) : null}
            <div className="slider-stack">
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
            </div>
          </>
        ) : null}
        {tab === 'colony' && colony && colony.empireId !== state.playerEmpireId ? (
          <p>Held by {owner?.name}. Hostile world.</p>
        ) : null}
        {tab === 'colony' && !colony && planet ? (
          <p className="muted">
            {outpostAtPlanet(state, planet.id)
              ? 'Orbital outpost in place. A Colony Ship can upgrade this world later.'
              : planet.kind === 'world'
                ? 'Uncolonized world. A colony ship can found a settlement here.'
                : `${kindLabel} — Outpost Only.`}
          </p>
        ) : null}
        {tab === 'colony' && playerFleets.some((f) => f.ships.some((s) => s.hullId === 'colony' || s.hullId === 'outpost')) ? (
          <button className="btn gold" onClick={() => dispatch({ type: 'openColonize', starId: star.id })}>
            System Colonization
          </button>
        ) : null}

        {tab === 'buildings' && colony && colony.empireId === state.playerEmpireId ? (
          <>
            <div className="build-grid">
              {BUILDINGS.map((b) => {
                const reason = canBuild(state, colony, b.id)
                return (
                  <button
                    key={b.id}
                    className="btn"
                    disabled={Boolean(reason)}
                    onClick={() =>
                      dispatch({
                        type: colony.queue[0]?.kind === 'building' ? 'swapQueue' : 'queueBuilding',
                        colonyId: colony.id,
                        buildingId: b.id,
                      })
                    }
                  >
                    {b.name} ({b.cost}) {reason ? `· ${reason}` : ''}
                  </button>
                )
              })}
            </div>
            <div className="list queue-list">
              {colony.queue.length === 0 ? <div className="muted">Queue empty</div> : null}
              {colony.queue.map((item, index) => (
                <div className="chip" key={`${item.kind}-${index}`}>
                  <span>
                    {item.kind === 'building' ? BUILDING_BY_ID[item.id].name : item.designId} · {item.remaining.toFixed(0)} · {queueTurnsLeft(state, colony, index)}t
                  </span>
                  <button className="btn" onClick={() => dispatch({ type: 'cancelQueue', colonyId: colony.id, index })}>
                    {index === 0 ? 'Cancel' : 'X'}
                  </button>
                </div>
              ))}
            </div>
            <p className="muted">Ship slider builds ships. Build slider builds colony projects. Tap a building to swap the active project.</p>
          </>
        ) : null}

        {tab === 'fleets' ? (
          <>
            <div className="list fleet-list">
              {fleets.length === 0 ? <div className="muted">No fleets in system</div> : null}
              {fleets.map((fleet) => {
                const empire = state.empires.find((e) => e.id === fleet.empireId)
                const selected = state.selectedFleetId === fleet.id
                const admiral = fleet.admiralId ? LEADER_BY_ID[fleet.admiralId] : undefined
                return (
                  <button
                    key={fleet.id}
                    className={`btn fleet-row ${selected ? 'primary' : ''}`}
                    onClick={() => dispatch({ type: 'selectFleet', fleetId: fleet.id })}
                  >
                    {admiral ? (
                      <PortraitFrame src={leaderPortraitUrl(admiral.id, admiral.portrait)} alt={admiral.name} accent={admiral.color} size="xs" />
                    ) : null}
                    {empire?.name}: {fleet.ships.map((s) => (s.unitKind !== 'ship' ? s.unitKind : s.hullId)).join(', ')}
                    {fleet.empireId === state.playerEmpireId ? ` · fuel ${fleetFuel(state, fleet).toFixed(0)}` : ''}
                    {admiral ? ` · ${admiral.name}` : ''}
                  </button>
                )
              })}
            </div>
            {selectedFleet ? (
              <div className="ship-select-list">
                {selectedFleet.ships.map((ship) => (
                  <div key={ship.id} className="chip ship-row">
                    <span>{ship.hullId}</span>
                    <span>{ship.hp}/{ship.maxHp}</span>
                  </div>
                ))}
              </div>
            ) : null}
            <div className="fleet-actions">
              {playerFleets[0] && planet && planet.kind === 'world' && !planet.colonyId ? (
                <button
                  className="btn gold"
                  disabled={!player || !biomeColonizable(planet.biome, player.techs) || vaultLocked(state, star.id)}
                  onClick={() => dispatch({ type: 'colonize', fleetId: playerFleets[0]!.id, planetId: planet.id })}
                >
                  Colonize {planet.name}
                </button>
              ) : null}
              {playerFleets[0] && colony && colony.empireId !== state.playerEmpireId ? (
                <button className="btn danger" onClick={() => dispatch({ type: 'beginAssault', fleetId: playerFleets[0]!.id, planetId: colony.planetId })}>
                  Planetary Assault
                </button>
              ) : null}
              {selectedFleet && canRefitAt(state, selectedFleet.id) === null ? (
                <select
                  className="refit-select"
                  defaultValue=""
                  onChange={(e) => {
                    if (!e.target.value) return
                    dispatch({ type: 'refitFleet', fleetId: selectedFleet.id, designId: e.target.value })
                    e.target.value = ''
                  }}
                >
                  <option value="">Refit selected fleet</option>
                  {player?.designs.map((d) => (
                    <option key={d.id} value={d.id}>Refit to {d.name}</option>
                  ))}
                </select>
              ) : null}
            </div>
            {state.selectedFleetId ? (
              <div className="list dest-list">
                {state.stars
                  .filter((s) => {
                    const fleet = state.fleets.find((f) => f.id === state.selectedFleetId)
                    if (!fleet?.starId || s.id === fleet.starId) return false
                    return fleetCanReach(state, fleet, s.id)
                  })
                  .sort((a, b) => {
                    const fleet = state.fleets.find((f) => f.id === state.selectedFleetId)
                    const from = state.stars.find((x) => x.id === fleet?.starId)
                    if (!from) return 0
                    return dist(from, a) - dist(from, b)
                  })
                  .slice(0, 6)
                  .map((s) => (
                    <button
                      key={s.id}
                      className="btn"
                      onClick={() => dispatch({ type: 'moveFleet', fleetId: state.selectedFleetId!, starId: s.id })}
                    >
                      Send: {s.name} · {(() => {
                        const fleet = state.fleets.find((f) => f.id === state.selectedFleetId)
                        return fleet ? `${fleetEtaTurns(state, fleet, s.id)}t` : ''
                      })()}
                    </button>
                  ))}
              </div>
            ) : (
              <p className="muted">Select a fleet, then send it or tap a destination star.</p>
            )}
          </>
        ) : null}
      </div>
    </aside>
  )
}
