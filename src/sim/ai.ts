import { ENVIRONMENT_DEFS } from '../data'
import { canColonize, colonyAt, dist, empireById, nearestColonyDistance, raceOf, starById } from './query'
import { orderFleet } from './fleet'
import { foundColony } from './colony'
import { colonyEnvOf } from './design'
import type { GameState } from './types'

export function runAi(state: GameState): void {
  for (const empire of state.empires) {
    if (empire.isPlayer) continue
    manageColonies(state, empire.id)
    moveShips(state, empire.id)
    tryColonize(state, empire.id)
  }
}

function manageColonies(state: GameState, empireId: string): void {
  for (const colony of state.colonies) {
    if (colony.ownerId !== empireId) continue
    const star = starById(state, colony.starId)
    if (!star?.planet) continue
    const developed = colony.factories >= colony.pop * 2 && colony.pop >= star.planet.maxPop * 0.8
    if (colony.justColonized || colony.pop < 20) {
      colony.sliders = { ship: 10, def: 0, ind: 55, eco: 25, tech: 10 }
      colony.buildDesignId = 'colony'
    } else if (!developed) {
      colony.sliders = { ship: 15, def: 5, ind: 50, eco: 15, tech: 15 }
      colony.buildDesignId = colony.pop > 30 ? 'colony' : 'scout'
    } else {
      colony.sliders = { ship: 35, def: 10, ind: 10, eco: 10, tech: 35 }
      colony.buildDesignId = 'scout'
    }
    colony.justColonized = false
  }
}

function moveShips(state: GameState, empireId: string): void {
  const empire = empireById(state, empireId)
  if (!empire) return
  for (const fleet of [...state.fleets]) {
    if (fleet.ownerId !== empireId || !fleet.starId || fleet.destStarId) continue
    const scouts = fleet.ships.scout ?? 0
    if (scouts > 0) {
      const target = pickScoutTarget(state, empireId, fleet.starId)
      if (target) orderFleet(state, fleet.id, target, { scout: 1, colony: 0 })
    }
    const colonies = fleet.ships.colony ?? 0
    if (colonies > 0) {
      const target = pickColonyTarget(state, empireId, fleet.starId)
      if (target) {
        const live = state.fleets.find((item) => item.ownerId === empireId && item.starId === fleet.starId && (item.ships.colony ?? 0) > 0)
        if (live) orderFleet(state, live.id, target, { colony: 1 })
      }
    }
  }
}

function pickScoutTarget(state: GameState, empireId: string, fromId: string): string | null {
  const from = starById(state, fromId)
  const empire = empireById(state, empireId)
  if (!from || !empire) return null
  const options = state.stars
    .filter((star) => !empire.explored.includes(star.id))
    .map((star) => ({ star, range: nearestColonyDistance(state, empireId, star), d: dist(from, star) }))
    .filter((item) => item.range <= 6.05)
    .sort((a, b) => a.d - b.d)
  return options[0]?.star.id ?? null
}

function pickColonyTarget(state: GameState, empireId: string, fromId: string): string | null {
  const from = starById(state, fromId)
  const empire = empireById(state, empireId)
  if (!from || !empire) return null
  const options = state.stars
    .filter((star) => empire.explored.includes(star.id) && !colonyAt(state, star.id) && canColonize(empire, star))
    .map((star) => ({ star, range: nearestColonyDistance(state, empireId, star), d: dist(from, star), score: star.planet?.maxPop ?? 0 }))
    .filter((item) => item.range <= 3.05)
    .sort((a, b) => b.score - a.score || a.d - b.d)
  return options[0]?.star.id ?? null
}

function tryColonize(state: GameState, empireId: string): void {
  const empire = empireById(state, empireId)
  if (!empire) return
  for (const fleet of state.fleets) {
    if (fleet.ownerId !== empireId || !fleet.starId) continue
    if ((fleet.ships.colony ?? 0) <= 0) continue
    const star = starById(state, fleet.starId)
    if (!star || colonyAt(state, star.id) || !canColonize(empire, star)) continue
    if (!fleetCanSettle(state, fleet, star.id)) continue
    foundColony(state, star.id, empireId, star.name)
    fleet.ships.colony = (fleet.ships.colony ?? 1) - 1
    state.events.push({
      id: `ai-col-${state.turn}-${star.id}`,
      turn: state.turn,
      text: `${empire.name} founded a colony on ${star.name}.`,
      starId: star.id,
    })
  }
}

function fleetCanSettle(state: GameState, fleet: { ownerId: string; ships: Record<string, number> }, starId: string): boolean {
  const empire = empireById(state, fleet.ownerId)
  const star = starById(state, starId)
  if (!empire || !star?.planet) return false
  if (raceOf(empire).ignoreEnvironment || !ENVIRONMENT_DEFS[star.planet.environment].hostile) return true
  const order = ['barren', 'tundra', 'dead', 'inferno', 'toxic', 'radiated']
  const need = order.indexOf(star.planet.environment)
  for (const [designId, count] of Object.entries(fleet.ships)) {
    if (count <= 0) continue
    const design = empire.designs.find((item) => item.id === designId)
    if (!design) continue
    const reach = colonyEnvOf(design.specials)
    if (reach === 'standard') continue
    if (order.indexOf(reach) >= need) return true
  }
  return false
}

export function playerColonizeReady(state: GameState): { starId: string; fleetId: string } | null {
  const player = state.playerId
  for (const fleet of state.fleets) {
    if (fleet.ownerId !== player || !fleet.starId) continue
    if ((fleet.ships.colony ?? 0) <= 0) continue
    const star = starById(state, fleet.starId)
    const empire = empireById(state, player)
    if (!star || !empire || colonyAt(state, star.id) || !canColonize(empire, star)) continue
    if (!fleetCanSettle(state, fleet, star.id)) continue
    return { starId: star.id, fleetId: fleet.id }
  }
  return null
}

