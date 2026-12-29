import {
  ARMOR_TABLE,
  BASE_MAINTENANCE,
  DIFFICULTY_AI_BONUS,
  ENVIRONMENT_DEFS,
  SHIP_MAINTENANCE_RATE,
  RACE_BY_ID,
  STARTING_RANGE,
  WEAPON_BY_ID,
  industryMultiplier,
  miniaturize,
  researchMultiplier,
  type RaceDef,
} from '../data'
import type { Colony, Empire, Fleet, GameState, SliderId, Star } from './types'
import { computerStats, shieldStats } from './design'
import { armorId, battleComputer, bestMissileId, cloneCost, ecoPerBc, ecmLevel, factoryCostOf, fieldLevel, fuelOf, hostileEnv, roboticControlsOf, shieldClass, warpOf, wasteRateOf } from './techEffects'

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

export function factoryCost(empire: Empire, controls = roboticControls(empire)): number {
  const base = Math.max(2, factoryCostOf(empire))
  const extra = Math.max(0, controls - 2)
  return Math.max(2, Math.round(base * (1 + 0.5 * extra)))
}

export function fittedControls(colony: Colony, empire: Empire): number {
  return colony.factoryControls > 0 ? colony.factoryControls : roboticControls(empire)
}

export function factoryRefitDue(colony: Colony, empire: Empire): number {
  const fitted = fittedControls(colony, empire)
  const target = roboticControls(empire)
  if (target <= fitted || colony.factories <= 0) return 0
  const delta = factoryCost(empire, target) - factoryCost(empire, fitted)
  return Math.max(0, delta) * colony.factories - (colony.refitPaid ?? 0)
}

/** MOO1 missile bases carry the best missile, armor, shield, computer, and ECM. */
export function missileBasePackageCost(empire: Empire): number {
  const computers = fieldLevel(empire, 'computers')
  const construction = fieldLevel(empire, 'construction')
  const force = fieldLevel(empire, 'forceFields')
  const weapons = fieldLevel(empire, 'weapons')
  const missile = WEAPON_BY_ID[bestMissileId(empire)]
  const missileCost = missile ? miniaturize(missile.cost, Math.max(0, weapons - missile.level)) * 3 : 18
  const armor = ARMOR_TABLE[armorId(empire)]?.medium.cost ?? 0
  const armorCost = miniaturize(armor, Math.max(0, construction - 1))
  const shield = shieldClass(empire)
  const shieldCost = miniaturize(shieldStats(shield, 'medium').cost, Math.max(0, force - 1))
  const computer = battleComputer(empire)
  const computerCost = miniaturize(computerStats(computer, 'medium').cost, Math.max(0, computers - 1))
  const ecm = ecmLevel(empire)
  const ecmCost = miniaturize(computerStats(ecm, 'medium').cost, Math.max(0, computers - 1))
  return Math.max(1, missileCost + armorCost + shieldCost + computerCost + ecmCost)
}

export function baseUpgradeDue(colony: Colony, empire: Empire): number {
  if (colony.bases <= 0) return 0
  const fitted = colony.baseFit > 0 ? colony.baseFit : missileBasePackageCost(empire)
  const delta = missileBasePackageCost(empire) - fitted
  if (delta <= 0) return 0
  return delta * colony.bases - (colony.upgradePaid ?? 0)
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
  return Math.min(colony.factories, colony.pop * fittedControls(colony, empire))
}

export function maxFactories(colony: Colony, star: Star, empire: Empire): number {
  const maxPop = star.planet?.maxPop ?? 0
  return maxPop * fittedControls(colony, empire)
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

export function troopCount(fleet: Fleet): number {
  return Math.max(0, fleet.ships.transport ?? 0)
}

export function isTroopTransport(fleet: Fleet): boolean {
  if (troopCount(fleet) <= 0) return false
  return Object.entries(fleet.ships).every(([designId, count]) => designId === 'transport' || count <= 0)
}

/** 1oom transport hulls cost 50 BC; maintenance is 2% of that. */
export const TRANSPORT_COST = 50

export function empireShipMaintenance(state: GameState, empireId: string): number {
  const empire = empireById(state, empireId)
  if (!empire) return 0
  let cost = 0
  for (const fleet of state.fleets) {
    if (fleet.ownerId !== empireId) continue
    for (const [designId, count] of Object.entries(fleet.ships)) {
      if (count <= 0) continue
      if (designId === 'transport') {
        cost += TRANSPORT_COST * SHIP_MAINTENANCE_RATE * count
        continue
      }
      const design = empire.designs.find((item) => item.id === designId)
      if (design) cost += design.cost * SHIP_MAINTENANCE_RATE * count
    }
  }
  for (const colony of state.colonies) {
    if (colony.ownerId !== empireId) continue
    const packageCost = colony.baseFit > 0 ? colony.baseFit : missileBasePackageCost(empire)
    cost += colony.bases * Math.max(BASE_MAINTENANCE, packageCost * SHIP_MAINTENANCE_RATE)
  }
  return cost
}

export function empireBoostedGross(state: GameState, empireId: string): number {
  const empire = empireById(state, empireId)
  if (!empire) return 0
  return empireGross(state, empireId) * difficultyBonus(state, empire)
}

export function colonyRebelling(colony: Colony): boolean {
  return colony.rebels > 0 && colony.rebels >= Math.ceil(colony.pop * 0.5)
}

/**
 * 1oom production: difficulty bonus first, then empire-wide maintenance and tax
 * as a percent of boosted gross. Bankrupt empires keep a 1 BC floor.
 */
export function colonyNet(state: GameState, colony: Colony): number {
  if (colonyRebelling(colony)) return 0
  const empire = empireById(state, colony.ownerId)
  if (!empire) return 0
  const bonus = difficultyBonus(state, empire)
  const boosted = colonyGross(state, colony) * bonus
  const empireBoosted = empireBoostedGross(state, colony.ownerId)
  if (empireBoosted <= 0) return 0
  const maintenance = empireShipMaintenance(state, colony.ownerId)
  const tax = empire.taxRate * empireBoosted
  const actual = Math.max(1, empireBoosted - maintenance - tax)
  return boosted * (actual / empireBoosted)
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
  return Math.ceil((wasteGenerated(colony, empire) + Math.max(0, colony.waste)) * cleanupCost(empire))
}

/** Waste reduces how many colonists the world can support until it is cleaned. */
export function habitableMaxPop(colony: Colony, star: Star, empire: Empire): number {
  const planet = star.planet
  if (!planet) return 0
  if (raceOf(empire).ignoreWaste) return planet.maxPop
  return Math.max(1, planet.maxPop - Math.max(0, Math.floor(colony.waste)))
}

export function growthRate(colony: Colony, star: Star, empire: Empire): number {
  const planet = star.planet
  if (!planet || planet.maxPop <= 0) return 0
  const cap = habitableMaxPop(colony, star, empire)
  if (cap <= 0) return 0
  const fill = colony.pop / cap
  let rate = 0.1 * (1 - fill)
  const race = raceOf(empire)
  if (race.hostileGrowthAlways || ENVIRONMENT_DEFS[planet.environment].hostile) rate *= 0.5
  if (planet.gaia && !race.hostileGrowthAlways) rate *= 2
  else if (planet.fertile && !race.hostileGrowthAlways) rate *= 1.5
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

export function hasHyperspaceComms(empire: Empire): boolean {
  return empire.tech.known.includes('relay')
}

export function fleetWorldPos(fleet: Fleet): { x: number; y: number } {
  return { x: fleet.x, y: fleet.y }
}

const HULL_RANK: Record<string, number> = { huge: 5, large: 4, medium: 3, colony: 3, small: 1 }

export function flagshipDesignId(empire: Empire, fleet: Fleet): string {
  let bestId = 'scout'
  let bestRank = -1
  let bestCost = -1
  for (const [designId, count] of Object.entries(fleet.ships)) {
    if (count <= 0) continue
    if (designId === 'guardian') return 'guardian'
    const design = empire.designs.find((item) => item.id === designId)
    const hull = designId === 'transport' ? 'medium' : (design?.hull ?? 'small')
    const rank = HULL_RANK[hull] ?? 1
    const cost = design?.cost ?? (designId === 'transport' ? 50 : 0)
    if (rank > bestRank || (rank === bestRank && cost > bestCost)) {
      bestRank = rank
      bestCost = cost
      bestId = designId
    }
  }
  return bestId
}

export function flagshipHull(empire: Empire, fleet: Fleet): string {
  const id = flagshipDesignId(empire, fleet)
  if (id === 'guardian') return 'guardian'
  if (id === 'transport') return 'medium'
  return empire.designs.find((item) => item.id === id)?.hull ?? 'small'
}

function scannerOrigins(state: GameState, empire: Empire): { x: number; y: number }[] {
  const origins: { x: number; y: number }[] = []
  for (const colony of state.colonies) {
    if (colony.ownerId !== empire.id) continue
    const star = starById(state, colony.starId)
    if (star) origins.push(star)
  }
  for (const fleet of state.fleets) {
    if (fleet.ownerId !== empire.id || shipCount(fleet) <= 0) continue
    origins.push(fleetWorldPos(fleet))
  }
  return origins
}

export function inScannerRange(state: GameState, empire: Empire, point: { x: number; y: number }): boolean {
  const range = scannerRange(empire)
  return scannerOrigins(state, empire).some((origin) => dist(origin, point) <= range + 0.05)
}

export function starInLiveScan(state: GameState, empire: Empire, starId: string): boolean {
  const star = starById(state, starId)
  if (!star) return false
  if (state.fleets.some((fleet) => fleet.ownerId === empire.id && fleet.starId === starId && shipCount(fleet) > 0)) return true
  return inScannerRange(state, empire, star)
}

export function snapshotStarIntel(state: GameState, empire: Empire, starId: string): void {
  empire.intel ??= {}
  const colony = colonyAt(state, starId)
  empire.intel[starId] = { ownerId: colony?.ownerId ?? null, seenTurn: state.turn }
}

export function refreshStarIntel(state: GameState, empire: Empire): void {
  empire.intel ??= {}
  for (const star of state.stars) {
    const visited = state.fleets.some((fleet) => fleet.ownerId === empire.id && fleet.starId === star.id && shipCount(fleet) > 0)
    if (visited && !empire.explored.includes(star.id)) empire.explored.push(star.id)
    if (!empire.explored.includes(star.id)) continue
    if (starInLiveScan(state, empire, star.id) || visited) snapshotStarIntel(state, empire, star.id)
  }
}

export function visibleColonyOwner(state: GameState, viewer: Empire, starId: string): string | null {
  const colony = colonyAt(state, starId)
  if (colony?.ownerId === viewer.id) return viewer.id
  if (!viewer.explored.includes(starId)) return null
  if (starInLiveScan(state, viewer, starId)) return colony?.ownerId ?? null
  return viewer.intel?.[starId]?.ownerId ?? null
}

export function fleetVisibleTo(state: GameState, viewer: Empire, fleet: Fleet): boolean {
  if (shipCount(fleet) <= 0) return false
  if (fleet.ownerId === viewer.id) return true
  if (fleet.starId && state.fleets.some((item) => item.ownerId === viewer.id && item.starId === fleet.starId && shipCount(item) > 0)) {
    return true
  }
  return inScannerRange(state, viewer, fleetWorldPos(fleet))
}

export function visibleFleets(state: GameState, viewer: Empire): Fleet[] {
  return state.fleets.filter((fleet) => fleetVisibleTo(state, viewer, fleet))
}

export function fleetDestIntel(
  state: GameState,
  viewer: Empire,
  fleet: Fleet,
): { destStarId: string; remaining: number } | null {
  if (!fleet.destStarId) return null
  if (fleet.ownerId === viewer.id) return { destStarId: fleet.destStarId, remaining: fleet.remaining }
  if (!fleetVisibleTo(state, viewer, fleet)) return null
  if (hasHyperspaceComms(viewer)) return { destStarId: fleet.destStarId, remaining: fleet.remaining }
  const destColony = colonyAt(state, fleet.destStarId)
  if (destColony?.ownerId === viewer.id && inScannerRange(state, viewer, fleetWorldPos(fleet))) {
    return { destStarId: fleet.destStarId, remaining: fleet.remaining }
  }
  return null
}

export function knownColonies(state: GameState, viewer: Empire): Colony[] {
  return state.colonies.filter((colony) => visibleColonyOwner(state, viewer, colony.starId) === colony.ownerId)
}

export function refreshExplored(state: GameState): void {
  for (const empire of state.empires) {
    empire.intel ??= {}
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
    refreshStarIntel(state, empire)
  }
}
