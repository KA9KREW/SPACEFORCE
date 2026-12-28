import {
  DIFFICULTY_AI_BONUS,
  ENVIRONMENT_DEFS,
  RACE_BY_ID,
  STARTING_RANGE,
  industryMultiplier,
  researchMultiplier,
  type RaceDef,
} from '../data'
import type { Colony, Empire, Fleet, GameState, SliderId, Star } from './types'
import { cloneCost, ecoPerBc, factoryCostOf, fieldLevel, fuelOf, hostileEnv, roboticControlsOf, warpOf, wasteRateOf } from './techEffects'

export function dist(a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = a.x - b.x
  const dy = a.y - b.y
  return Math.sqrt(dx * dx + dy * dy)
}

export function starById(state: GameState, id: string | null | undefined): Star | undefined {
  if (!id) return undefined
  return state.stars.find((star) => star.id === id)
}

export function empireById(state: GameState, id: string): Empire | undefined {
  return state.empires.find((empire) => empire.id === id)
}

export function colonyAt(state: GameState, starId: string): Colony | undefined {
  return state.colonies.find((colony) => colony.starId === starId)
}

export function playerEmpire(state: GameState): Empire {
  return empireById(state, state.playerId)!
}

export function raceOf(empire: Empire): RaceDef {
  return RACE_BY_ID[empire.raceId]
}

export function roboticControls(empire: Empire): number {
  return roboticControlsOf(empire)
}

export function workerProductivity(empire: Empire): number {
  const raw = (fieldLevel(empire, 'planetology') * 3 + 50) / 100
  return raw * raceOf(empire).industry
}

export function factoryCost(empire: Empire): number {
  return Math.max(2, factoryCostOf(empire))
}

export function warpSpeed(empire: Empire): number {
  return Math.max(1, warpOf(empire))
}

export function fuelRange(empire: Empire, rangeBonus = 0): number {
  return fuelOf(empire) + rangeBonus
}

export function designRange(empire: Empire, designId: string): number {
  if (designId === 'transport') return fuelOf(empire)
  const design = empire.designs.find((item) => item.id === designId)
  return fuelOf(empire) + (design?.rangeBonus ?? 0)
}

export function designWarp(empire: Empire, designId: string): number {
  if (designId === 'transport') return Math.max(1, warpOf(empire) - 1)
  return empire.designs.find((item) => item.id === designId)?.warp ?? warpOf(empire)
}

export function fleetRange(state: GameState, fleet: Fleet): number {
  const empire = empireById(state, fleet.ownerId)
  if (!empire) return STARTING_RANGE
  let range = Infinity
  for (const [designId, count] of Object.entries(fleet.ships)) {
    if (count <= 0) continue
    range = Math.min(range, designRange(empire, designId))
  }
  return range === Infinity ? fuelOf(empire) : range
}

export function fleetWarp(state: GameState, fleet: Fleet): number {
  const empire = empireById(state, fleet.ownerId)
  if (!empire) return 1
  let warp = Infinity
  for (const [designId, count] of Object.entries(fleet.ships)) {
    if (count <= 0) continue
    warp = Math.min(warp, designWarp(empire, designId))
  }
  return warp === Infinity ? 1 : warp
}

export function nearestColonyDistance(state: GameState, empireId: string, star: Star): number {
  let best = Infinity
  for (const colony of state.colonies) {
    if (colony.ownerId !== empireId) continue
    const home = starById(state, colony.starId)
    if (!home) continue
    best = Math.min(best, dist(home, star))
  }
  return best
}

export function canReach(state: GameState, fleet: Fleet, dest: Star): boolean {
  const range = fleetRange(state, fleet)
  return nearestColonyDistance(state, fleet.ownerId, dest) <= range + 0.05
}

export function travelEta(state: GameState, fleet: Fleet, dest: Star): number {
  const from = fleet.starId ? starById(state, fleet.starId) : { x: fleet.x, y: fleet.y }
  if (!from) return 99
  const speed = Math.max(1, fleetWarp(state, fleet))
  return Math.max(1, Math.ceil(dist(from, dest) / speed))
}

export function operatedFactories(colony: Colony, empire: Empire): number {
  return Math.min(colony.factories, colony.pop * roboticControls(empire))
}

export function maxFactories(_colony: Colony, star: Star, empire: Empire): number {
  const maxPop = star.planet?.maxPop ?? 0
  return maxPop * roboticControls(empire)
}

export function colonyGross(state: GameState, colony: Colony): number {
  const empire = empireById(state, colony.ownerId)
  const star = starById(state, colony.starId)
  if (!empire || !star) return 0
  const workers = Math.floor(colony.pop * workerProductivity(empire))
  return workers + operatedFactories(colony, empire)
}

export function empireGross(state: GameState, empireId: string): number {
  return state.colonies.filter((colony) => colony.ownerId === empireId).reduce((sum, colony) => sum + colonyGross(state, colony), 0)
}

export function shipCount(fleet: Fleet): number {
  return Object.values(fleet.ships).reduce((sum, n) => sum + n, 0)
}

export function empireShipMaintenance(state: GameState, empireId: string): number {
  const empire = empireById(state, empireId)
  if (!empire) return 0
  let cost = 0
  for (const fleet of state.fleets) {
    if (fleet.ownerId !== empireId) continue
    for (const [designId, count] of Object.entries(fleet.ships)) {
      const design = empire.designs.find((item) => item.id === designId)
      if (design) cost += design.cost * 0.02 * count
    }
  }
  for (const colony of state.colonies) {
    if (colony.ownerId === empireId) cost += colony.bases * 2
  }
  return cost
}

export function colonyRebelling(colony: Colony): boolean {
  return colony.rebels > 0 && colony.rebels >= Math.ceil(colony.pop * 0.5)
}

export function colonyNet(state: GameState, colony: Colony): number {
  if (colonyRebelling(colony)) return 0
  const grossEmpire = empireGross(state, colony.ownerId)
  if (grossEmpire <= 0) return 0
  const share = colonyGross(state, colony) / grossEmpire
  const maintenance = empireShipMaintenance(state, colony.ownerId) * share
  const empire = empireById(state, colony.ownerId)
  const tax = empire ? empire.taxRate * colonyGross(state, colony) : 0
  return Math.max(0, colonyGross(state, colony) - maintenance - tax)
}

export function starContested(state: GameState, starId: string, ownerId: string): boolean {
  return state.fleets.some((fleet) => fleet.starId === starId && fleet.ownerId !== ownerId && shipCount(fleet) > 0)
}

export function wasteGenerated(colony: Colony, empire: Empire): number {
  return operatedFactories(colony, empire) * wasteRateOf(empire)
}

export function cleanupCost(empire: Empire): number {
  const per = ecoPerBc(empire)
  return per <= 0 ? 0 : 1 / per
}

export function ecoNeeded(colony: Colony, empire: Empire): number {
  return Math.ceil(wasteGenerated(colony, empire) * cleanupCost(empire))
}

export function growthRate(colony: Colony, star: Star, empire: Empire): number {
  const planet = star.planet
  if (!planet || planet.maxPop <= 0) return 0
  const fill = colony.pop / planet.maxPop
  let rate = 0.1 * (1 - fill)
  const race = raceOf(empire)
  if (race.hostileGrowthAlways || ENVIRONMENT_DEFS[planet.environment].hostile) rate *= 0.5
  if (planet.fertile && !race.hostileGrowthAlways) rate *= 1.5
  rate *= race.growth
  return Math.max(0, rate)
}

export function sliderSpend(colony: Colony, slider: SliderId, production: number): number {
  return (colony.sliders[slider] / 100) * production
}

export function productionBudget(state: GameState, colony: Colony): number {
  const net = colonyNet(state, colony)
  const extra = Math.min(colony.reserve, net)
  return net + extra
}

const HOSTILE_ORDER = ['barren', 'tundra', 'dead', 'inferno', 'toxic', 'radiated']

export function canColonize(empire: Empire, star: Star): boolean {
  if (!star.planet || star.orion) return false
  if (raceOf(empire).ignoreEnvironment) return true
  if (!ENVIRONMENT_DEFS[star.planet.environment].hostile) return true
  const need = HOSTILE_ORDER.indexOf(star.planet.environment)
  if (need < 0) return false
  const open = hostileEnv(empire)
  return HOSTILE_ORDER.slice(need).some((env) => open.has(env))
}

export function difficultyBonus(state: GameState, empire: Empire): number {
  return empire.isPlayer ? 1 : DIFFICULTY_AI_BONUS[state.difficulty]
}

export function researchOutput(state: GameState, colony: Colony, production: number): number {
  const empire = empireById(state, colony.ownerId)
  const star = starById(state, colony.starId)
  if (!empire || !star?.planet) return 0
  const spend = sliderSpend(colony, 'tech', production)
  const ancient = star.name === 'Aethelgard' ? 4 : 1
  return spend * raceOf(empire).research * researchMultiplier(star.planet.special) * ancient
}

export function industryOutput(state: GameState, colony: Colony, production: number): number {
  const star = starById(state, colony.starId)
  if (!star?.planet) return 0
  return sliderSpend(colony, 'ind', production) * industryMultiplier(star.planet.special)
}

export function shipOutput(state: GameState, colony: Colony, production: number): number {
  const star = starById(state, colony.starId)
  if (!star?.planet) return 0
  return sliderSpend(colony, 'ship', production) * industryMultiplier(star.planet.special)
}

export function defOutput(state: GameState, colony: Colony, production: number): number {
  const star = starById(state, colony.starId)
  if (!star?.planet) return 0
  return sliderSpend(colony, 'def', production) * industryMultiplier(star.planet.special)
}

export function popPurchaseCost(empire?: Empire): number {
  return empire ? cloneCost(empire) : 20
}

export function fleetsAt(state: GameState, starId: string, ownerId?: string): Fleet[] {
  return state.fleets.filter((fleet) => fleet.starId === starId && (!ownerId || fleet.ownerId === ownerId) && shipCount(fleet) > 0)
}

export function explored(empire: Empire, starId: string): boolean {
  return empire.explored.includes(starId)
}

export function scannerRange(empire: Empire): number {
  if (empire.tech.known.includes('scan-far')) return 9
  if (empire.tech.known.includes('scan-wide')) return 7
  if (empire.tech.known.includes('scan-deep')) return 5
  return 3.2
}

export function refreshExplored(state: GameState): void {
  for (const empire of state.empires) {
    const range = scannerRange(empire)
    for (const colony of state.colonies) {
      if (colony.ownerId !== empire.id) continue
      const home = starById(state, colony.starId)
      if (!home) continue
      if (!empire.explored.includes(home.id)) empire.explored.push(home.id)
      for (const star of state.stars) {
        if (dist(home, star) <= range + 0.05 && !empire.explored.includes(star.id)) empire.explored.push(star.id)
      }
    }
  }
}
