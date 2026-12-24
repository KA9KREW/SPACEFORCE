import { BIOME_DEFS } from '../data'
import { biomeColonizable } from './events'
import { clearDismissedAssaultsAtStar } from './assault'
import { riftLocked } from './invaders'
import { vaultLocked } from './monsters'
import {
  colonyAtStar,
  dist,
  empireById,
  fleetById,
  fleetCanReach,
  fleetFuel,
  fleetSpeed,
  logLine,
  outpostAtPlanet,
  planetById,
  starById,
} from './query'
import { pushSummary } from './summary'
import type { GameState, PendingColonize } from './types'

export function revealAround(state: GameState, empireId: string, starId: string, radius = 22) {
  const empire = empireById(state, empireId)
  const origin = starById(state, starId)
  for (const star of state.stars) {
    if (dist(origin, star) <= radius && !empire.knownStars.includes(star.id)) {
      empire.knownStars.push(star.id)
    }
  }
}

export function splitFleet(state: GameState, fleetId: string, shipIds: string[]): string | null {
  const fleet = fleetById(state, fleetId)
  if (fleet.empireId !== state.playerEmpireId) return null
  if (fleet.eta > 0 || !fleet.starId) return null
  const wanted = new Set(shipIds)
  const moving = fleet.ships.filter((ship) => wanted.has(ship.id))
  const remain = fleet.ships.filter((ship) => !wanted.has(ship.id))
  if (moving.length === 0) return null
  if (remain.length === 0) return fleet.id
  fleet.ships = remain
  fleet.splitHold = true
  const split = {
    ...fleet,
    id: `flt-${state.nextId++}`,
    name: `${fleet.name} Detachment`,
    ships: moving,
    admiralId: null,
    splitHold: true,
  }
  state.fleets.push(split)
  logLine(state, `${split.name} split from ${fleet.name} (${moving.length} ships).`)
  return split.id
}

export function moveShips(state: GameState, fleetId: string, shipIds: string[], starId: string) {
  const fleet = state.fleets.find((f) => f.id === fleetId)
  if (!fleet) return
  const ids = shipIds.length > 0 ? shipIds : fleet.ships.map((s) => s.id)
  const movingId = ids.length === fleet.ships.length ? fleet.id : splitFleet(state, fleetId, ids)
  if (!movingId) return
  moveFleet(state, movingId, starId)
  state.selectedFleetId = movingId
}

export function moveFleet(state: GameState, fleetId: string, starId: string) {
  const fleet = fleetById(state, fleetId)
  if (fleet.empireId !== state.playerEmpireId) return
  if (fleet.eta > 0 || !fleet.starId) return
  const from = starById(state, fleet.starId)
  const to = starById(state, starId)
  if (!fleetCanReach(state, fleet, starId)) {
    logLine(state, `${fleet.name} lacks fuel range for ${to.name}.`)
    return
  }
  const speed = fleetSpeed(state, fleet)
  const distance = dist(from, to)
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
      fleet.splitHold = false
      if (fleet.empireId === state.playerEmpireId) clearDismissedAssaultsAtStar(state, dest.id)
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

function fleetHasColonyShip(fleet: { ships: { hullId: string }[] }) {
  return fleet.ships.some((s) => s.hullId === 'colony')
}

function fleetHasOutpostShip(fleet: { ships: { hullId: string }[] }) {
  return fleet.ships.some((s) => s.hullId === 'outpost')
}

export function scanPlayerColonizePrompts(state: GameState) {
  if (state.phase !== 'galaxy') return
  for (const fleet of state.fleets) {
    if (fleet.empireId === state.playerEmpireId && fleet.starId && fleet.eta <= 0) {
      maybeQueueColonize(state, fleet.id)
    }
  }
}

export function maybeQueueColonize(state: GameState, fleetId: string) {
  const fleet = state.fleets.find((f) => f.id === fleetId)
  if (!fleet?.starId || fleet.empireId !== state.playerEmpireId) return
  if (hostilePresent(state, fleet.starId)) return
  if (vaultLocked(state, fleet.starId) || riftLocked(state, fleet.starId)) return
  if (!fleetHasColonyShip(fleet) && !fleetHasOutpostShip(fleet)) return
  const star = starById(state, fleet.starId)
  const canAct = star.planets.some((planet) => {
    if (planet.colonyId) return false
    const held = outpostAtPlanet(state, planet.id)
    if (held && held.empireId !== fleet.empireId) return false
    if (fleetHasOutpostShip(fleet) && !held) return true
    if (fleetHasColonyShip(fleet) && planet.kind === 'world') return true
    return false
  })
  if (!canAct) return
  enqueueColonize(state, { starId: fleet.starId, fleetId: fleet.id, source: 'ship' })
}

export function enqueueColonize(state: GameState, pending: PendingColonize) {
  state.pendingColonizeQueue ??= []
  if (state.pendingColonize?.starId === pending.starId && state.pendingColonize.source === pending.source) return
  if (state.pendingColonizeQueue.some((item) => item.starId === pending.starId && item.source === pending.source)) return
  if (!state.pendingColonize) {
    state.pendingColonize = pending
    state.pendingColonizeStarId = pending.starId
    return
  }
  state.pendingColonizeQueue.push(pending)
}

export function openColonize(state: GameState, starId: string) {
  const fleet = state.fleets.find(
    (f) => f.empireId === state.playerEmpireId && f.starId === starId && f.eta <= 0 && (fleetHasColonyShip(f) || fleetHasOutpostShip(f)),
  )
  const baseReady = state.pendingColonize?.starId === starId && state.pendingColonize.source === 'base'
  if (!fleet && !baseReady) {
    const colonyHere = state.colonies.some((c) => c.starId === starId && c.empireId === state.playerEmpireId)
    if (!colonyHere) return
  }
  enqueueColonize(state, {
    starId,
    fleetId: fleet?.id ?? null,
    source: baseReady ? 'base' : 'ship',
  })
  state.selectedStarId = starId
}

export function dismissColonize(state: GameState) {
  const next = (state.pendingColonizeQueue ?? []).shift() ?? null
  state.pendingColonize = next
  state.pendingColonizeStarId = next?.starId ?? null
}

function consumeHull(state: GameState, fleetId: string, hullId: 'colony' | 'outpost') {
  const fleet = fleetById(state, fleetId)
  const shipIndex = fleet.ships.findIndex((s) => s.hullId === hullId)
  if (shipIndex < 0) return false
  fleet.ships.splice(shipIndex, 1)
  if (fleet.ships.length === 0) {
    state.fleets = state.fleets.filter((f) => f.id !== fleet.id)
  }
  return true
}

function foundColonyOnPlanet(state: GameState, empireId: string, planetId: string, name?: string) {
  const planet = planetById(state, planetId)
  const empire = empireById(state, empireId)
  const colonyId = `col-${state.nextId++}`
  planet.colonyId = colonyId
  if (name?.trim()) planet.name = name.trim().slice(0, 28)
  state.outposts = (state.outposts ?? []).filter((o) => o.planetId !== planet.id)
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
    storedShipProd: 0,
    storedBuildProd: 0,
    storedDefProd: 0,
    food: 4,
    plagueTurns: 0,
    governorId: null,
    foodImport: 0,
    foodExport: 0,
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
  return colonyId
}

function canColonizePlanet(state: GameState, empireId: string, planetId: string, starId: string) {
  const planet = planetById(state, planetId)
  if (planet.starId !== starId) return false
  if (!BIOME_DEFS[planet.biome].colonizable || planet.colonyId) return false
  const empire = empireById(state, empireId)
  if (!biomeColonizable(planet.biome, empire.techs)) {
    logLine(state, `${planet.name} needs higher Planetology to colonize.`)
    return false
  }
  if (planet.kind !== 'world') {
    logLine(state, `${planet.name} cannot support a colony.`)
    return false
  }
  if (vaultLocked(state, planet.starId)) {
    logLine(state, 'The Orion Guardian still seals Aether Vault.')
    return false
  }
  if (riftLocked(state, planet.starId)) {
    logLine(state, 'The Invader Rift Portal must be collapsed before colonization.')
    return false
  }
  const held = outpostAtPlanet(state, planet.id)
  if (held && held.empireId !== empireId) return false
  return true
}

export function colonize(state: GameState, fleetId: string, planetId: string, name?: string) {
  const fleet = fleetById(state, fleetId)
  if (fleet.empireId !== state.playerEmpireId || !fleet.starId) return
  if (!canColonizePlanet(state, fleet.empireId, planetId, fleet.starId)) return
  if (!consumeHull(state, fleetId, 'colony')) return
  foundColonyOnPlanet(state, fleet.empireId, planetId, name)
  if (state.pendingColonize?.starId === planetById(state, planetId).starId) dismissColonize(state)
}

export function landColonyBase(state: GameState, starId: string, planetId: string, name?: string) {
  if (!canColonizePlanet(state, state.playerEmpireId, planetId, starId)) return
  const ready = state.pendingColonize?.source === 'base' && state.pendingColonize.starId === starId
  if (!ready) return
  foundColonyOnPlanet(state, state.playerEmpireId, planetId, name)
  dismissColonize(state)
}

export function establishOutpost(state: GameState, fleetId: string, planetId: string) {
  const fleet = fleetById(state, fleetId)
  if (fleet.empireId !== state.playerEmpireId || !fleet.starId) return
  const planet = planetById(state, planetId)
  if (planet.starId !== fleet.starId) return
  if (planet.colonyId) {
    logLine(state, `${planet.name} already has a colony.`)
    return
  }
  if (outpostAtPlanet(state, planet.id)) {
    logLine(state, `${planet.name} already has an orbital outpost.`)
    return
  }
  if (vaultLocked(state, planet.starId)) {
    logLine(state, 'The Orion Guardian still seals Aether Vault.')
    return
  }
  if (riftLocked(state, planet.starId)) {
    logLine(state, 'The Invader Rift Portal must be collapsed before an outpost can be planted.')
    return
  }
  if (!consumeHull(state, fleetId, 'outpost')) return
  const empire = empireById(state, fleet.empireId)
  state.outposts ??= []
  state.outposts.push({
    id: `out-${state.nextId++}`,
    planetId: planet.id,
    starId: planet.starId,
    empireId: empire.id,
  })
  revealAround(state, empire.id, planet.starId, 24)
  logLine(state, `${empire.name} established an orbital outpost at ${planet.name}.`)
  if (empire.id === state.playerEmpireId) {
    pushSummary(state, 'colony', `Outpost established at ${planet.name}`, {
      starId: planet.starId,
      planetId: planet.id,
      open: 'system',
    })
  }
}

export function mergeIdleFleets(state: GameState) {
  const groups = new Map<string, typeof state.fleets>()
  for (const fleet of state.fleets) {
    if (!fleet.starId || fleet.eta > 0) continue
    if (fleet.splitHold) continue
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

export { colonyAtStar, fleetFuel }
