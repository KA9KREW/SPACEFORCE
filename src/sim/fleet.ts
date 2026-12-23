import { BIOME_DEFS } from '../data'
import { biomeColonizable } from './events'
import { riftLocked } from './invaders'
import { vaultLocked } from './monsters'
import { colonyAtStar, dist, empireById, fleetById, fleetFuel, fleetSpeed, logLine, planetById, starById } from './query'
import { pushSummary } from './summary'
import type { GameState } from './types'

export function revealAround(state: GameState, empireId: string, starId: string, radius = 22) {
  const empire = empireById(state, empireId)
  const origin = starById(state, starId)
  for (const star of state.stars) {
    if (dist(origin, star) <= radius && !empire.knownStars.includes(star.id)) {
      empire.knownStars.push(star.id)
    }
  }
}

export function moveFleet(state: GameState, fleetId: string, starId: string) {
  const fleet = fleetById(state, fleetId)
  if (fleet.empireId !== state.playerEmpireId) return
  if (fleet.eta > 0 || !fleet.starId) return
  const from = starById(state, fleet.starId)
  const to = starById(state, starId)
  const range = fleetFuel(state, fleet)
  const distance = dist(from, to)
  if (distance > range + 0.01) {
    logLine(state, `${fleet.name} lacks fuel range for ${to.name}.`)
    return
  }
  const speed = fleetSpeed(state, fleet)
  fleet.destStarId = starId
  fleet.eta = Math.max(1, Math.ceil(distance / (speed * 6)))
  fleet.starId = null
  logLine(state, `${fleet.name} underway to ${to.name} (ETA ${fleet.eta}).`)
}

export function tickFleets(state: GameState) {
  for (const fleet of state.fleets) {
    if (fleet.eta <= 0 || !fleet.destStarId) continue
    const dest = starById(state, fleet.destStarId)
    fleet.eta -= 1
    const originX = fleet.x
    const originY = fleet.y
    const total = Math.max(1, fleet.eta + 1)
    fleet.x = originX + (dest.x - originX) / total
    fleet.y = originY + (dest.y - originY) / total
    if (fleet.eta <= 0) {
      fleet.starId = dest.id
      fleet.destStarId = null
      fleet.x = dest.x
      fleet.y = dest.y
      revealAround(state, fleet.empireId, dest.id)
      logLine(state, `${fleet.name} arrived at ${dest.name}.`)
      if (fleet.empireId === state.playerEmpireId) {
        pushSummary(state, 'fleet', `${fleet.name} arrived at ${dest.name}`, {
          starId: dest.id,
          fleetId: fleet.id,
          open: 'system',
        })
      }
    }
  }
}

export function colonize(state: GameState, fleetId: string, planetId: string) {
  const fleet = fleetById(state, fleetId)
  if (fleet.empireId !== state.playerEmpireId || !fleet.starId) return
  const planet = planetById(state, planetId)
  if (planet.starId !== fleet.starId) return
  if (!BIOME_DEFS[planet.biome].colonizable || planet.colonyId) return
  const empire = empireById(state, fleet.empireId)
  if (!biomeColonizable(planet.biome, empire.techs)) {
    logLine(state, `${planet.name} needs higher Planetology to colonize.`)
    return
  }
  if (planet.kind !== 'world' || !BIOME_DEFS[planet.biome].colonizable) {
    logLine(state, `${planet.name} cannot support a colony.`)
    return
  }
  if (vaultLocked(state, planet.starId)) {
    logLine(state, 'The Ancient Guardian still seals Aether Vault.')
    return
  }
  if (riftLocked(state, planet.starId)) {
    logLine(state, 'The Invader Rift Portal must be collapsed before colonization.')
    return
  }
  const shipIndex = fleet.ships.findIndex((s) => s.hullId === 'colony')
  if (shipIndex < 0) return
  fleet.ships.splice(shipIndex, 1)
  const colonyId = `col-${state.nextId++}`
  planet.colonyId = colonyId
  state.colonies.push({
    id: colonyId,
    planetId: planet.id,
    starId: planet.starId,
    empireId: empire.id,
    pop: 2,
    maxPop: planet.maxPop,
    factories: 1,
    sliders: { ship: 15, def: 10, ind: 30, eco: 25, tech: 20 },
    buildings: [],
    queue: [],
    storedProd: 0,
    food: 4,
    plagueTurns: 0,
    governorId: null,
  })
  revealAround(state, empire.id, planet.starId, 24)
  logLine(state, `${empire.name} founded a colony on ${planet.name}.`)
  if (empire.id === state.playerEmpireId) {
    pushSummary(state, 'colony', `Colony founded on ${planet.name}`, {
      starId: planet.starId,
      planetId: planet.id,
      colonyId,
      open: 'surface',
    })
  }
  if (fleet.ships.length === 0) {
    state.fleets = state.fleets.filter((f) => f.id !== fleet.id)
  }
}

export function mergeIdleFleets(state: GameState) {
  const groups = new Map<string, typeof state.fleets>()
  for (const fleet of state.fleets) {
    if (!fleet.starId || fleet.eta > 0) continue
    const key = `${fleet.empireId}:${fleet.starId}`
    const list = groups.get(key) ?? []
    list.push(fleet)
    groups.set(key, list)
  }
  for (const list of groups.values()) {
    if (list.length < 2) continue
    const keep = list[0]!
    for (const extra of list.slice(1)) {
      keep.ships.push(...extra.ships)
      state.fleets = state.fleets.filter((f) => f.id !== extra.id)
    }
  }
}

export function hostilePresent(state: GameState, starId: string) {
  const fleets = state.fleets.filter((f) => f.starId === starId && f.eta <= 0)
  const owners = new Set(fleets.map((f) => f.empireId))
  return owners.size > 1
}

export { colonyAtStar }
