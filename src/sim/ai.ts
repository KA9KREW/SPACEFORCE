import { DIFFICULTY_INDEX, ENVIRONMENT_DEFS, type Objective } from '../data'
import { colonyShipCanSettle, moveAiShips } from './aiFleet'
import { colonyShipId, designAiShips, newestWarships } from './aiDesign'
import { foundColony } from './colony'
import { getLink } from './diplomacy'
import {
  canColonize,
  colonyAt,
  empireById,
  empireBoostedGross,
  empireShipMaintenance,
  fittedControls,
  raceOf,
  starById,
  starContested,
} from './query'
import { Rng } from './rng'
import { planetaryShieldClass } from './techEffects'
import type { Colony, Empire, GameState } from './types'

/** 1oom AI p3 slider weights: ship/def/ind/eco then computer/construction/force/planetology/propulsion. */
const OBJECTIVE_WEIGHTS: Record<Objective | 'war', readonly number[]> = {
  diplomat: [1, 2, 4, 1, 2, 2, 4, 2, 3],
  militarist: [4, 1, 2, 1, 3, 1, 4, 2, 1],
  expansionist: [2, 4, 1, 1, 1, 1, 3, 5, 2],
  technologist: [1, 2, 3, 1, 4, 2, 3, 2, 2],
  industrialist: [1, 2, 4, 1, 1, 5, 4, 1, 2],
  ecologist: [1, 1, 2, 4, 1, 2, 4, 1, 5],
  war: [4, 1, 1, 1, 2, 2, 4, 2, 1],
}

export function runAi(state: GameState): void {
  for (const empire of state.empires) {
    if (empire.isPlayer) continue
    designAiShips(state, empire)
    manageColonies(state, empire)
    moveAiShips(state, empire)
    tryColonize(state, empire.id)
    fundColonies(state, empire)
    setAiTax(state, empire)
  }
}

export function tryAiColonizeAll(state: GameState): void {
  for (const empire of state.empires) {
    if (empire.isPlayer) continue
    tryColonize(state, empire.id)
  }
}

function atWar(state: GameState, empireId: string): boolean {
  return state.empires.some((other) => other.id !== empireId && getLink(state, empireId, other.id).treaty === 'war')
}

function manageColonies(state: GameState, empire: Empire): void {
  const rng = new Rng(state.rngState)
  const warships = newestWarships(empire)
  const warship =
    warships.find((design) => design.weapons[0] && design.weapons[0].id !== 'nuclear-bomb' && !design.weapons.every((mount) => mount.id.includes('bomb'))) ??
    warships[0]
  const colonyId = colonyShipId(empire)
  const colonyShips = state.fleets
    .filter((fleet) => fleet.ownerId === empire.id)
    .reduce((sum, fleet) => sum + (fleet.ships[colonyId] ?? 0) + (colonyId === 'colony' ? 0 : fleet.ships.colony ?? 0), 0)
  const expandTarget = state.stars.some((star) => !colonyAt(state, star.id) && colonyShipCanSettle(empire, star))
  const needColonyShip = expandTarget && colonyShips < 2
  const war = atWar(state, empire.id)
  const weights = OBJECTIVE_WEIGHTS[war ? 'war' : empire.objective]
  const difficulty = DIFFICULTY_INDEX[state.difficulty]
  const maintRatio = empireShipMaintenance(state, empire.id) / Math.max(1, empireBoostedGross(state, empire.id))

  empire.aiSliderCountdown = (empire.aiSliderCountdown ?? rng.int(15, 20)) - 1
  const rebalance = (empire.aiSliderCountdown ?? 0) <= 0
  if (rebalance) empire.aiSliderCountdown = rng.int(2, 6)

  for (const colony of state.colonies) {
    if (colony.ownerId !== empire.id) continue
    const star = starById(state, colony.starId)
    if (!star?.planet) continue
    if (rebalance) rebalanceColony(colony, star, empire, weights, rng)
    applyColonySliderFixes(colony, empire, difficulty)
    if (maintRatio >= 0.15 && colony.sliders.ship > 8) {
      const cut = Math.min(colony.sliders.ship - 8, Math.ceil(colony.sliders.ship * 0.4))
      colony.sliders.ship -= cut
      colony.sliders.tech += cut
    }
    if (colony.justColonized || colony.pop < 20) {
      colony.buildDesignId = needColonyShip ? colonyId : warship?.id ?? 'fighter'
    } else if (needColonyShip && colony.factories >= colony.pop) {
      colony.buildDesignId = colonyId
    } else {
      colony.buildDesignId = warship?.id ?? 'fighter'
    }
    colony.justColonized = false
  }

  focusResearch(state, empire, war, rng)
  state.rngState = rng.state
}

function rebalanceColony(
  colony: Colony,
  star: { planet: { maxPop: number; special: string } | null },
  empire: Empire,
  weights: readonly number[],
  rng: Rng,
): void {
  const maxPop = star.planet?.maxPop ?? 1
  const sliders = { ship: 0, def: 0, ind: 0, eco: colony.sliders.eco, tech: 0 }
  if (sliders.eco < 96) sliders.ship = 5
  if (sliders.eco < 91) sliders.def = 5
  if (sliders.eco < 81) sliders.ind = 10
  if (sliders.eco < 71) sliders.tech = 25
  if (colony.pop < (maxPop * 3) / 4) sliders.ind = 50
  const race = raceOf(empire)
  if ((empire.raceId === 'ursari' || empire.raceId === 'saurian') && colony.pop < maxPop) sliders.eco += 10
  if (empire.raceId === 'kithari' && colony.pop < maxPop) sliders.eco += 15
  if (empire.raceId === 'ferrum') sliders.ind += 20
  if (empire.raceId === 'lumen') sliders.tech += 20
  if (empire.raceId === 'varkhul') sliders.ship += 15
  if (star.planet?.special === 'artifacts') sliders.tech += 20
  if (star.planet?.special === 'rich' || star.planet?.special === 'ultraRich') {
    sliders.ind += 20
    sliders.ship += 10
  }
  if (sliders.eco > 100) sliders.eco = 100
  let left = 100 - sliders.ship - sliders.def - sliders.ind - sliders.eco - sliders.tech
  const wShip = weights[0]!
  const wDef = wShip + weights[1]!
  const wInd = wDef + weights[2]!
  const wEco = wInd + weights[3]!
  while (left > 0) {
    const r1 = rng.int(1, 13)
    let r2 = rng.int(3, 10)
    r2 = Math.min(r2, left)
    left -= r2
    if (r1 <= wShip) sliders.ship += r2
    else if (r1 <= wDef) sliders.def += r2
    else if (r1 <= wInd) sliders.ind += r2
    else if (r1 <= wEco) sliders.eco += r2
    else sliders.tech += r2
  }
  if (race.ignoreWaste) sliders.eco = Math.min(sliders.eco, 8)
  colony.sliders = sliders
}

function applyColonySliderFixes(colony: Colony, empire: Empire, difficulty: number): void {
  if (colony.factories >= colony.pop * fittedControls(colony, empire) && colony.sliders.ind > 0) {
    const ind = colony.sliders.ind
    colony.sliders.def += Math.floor(ind / 2)
    colony.sliders.tech += Math.floor(ind / 2) + (ind % 2)
    colony.sliders.ind = 0
  }
  const shieldNeed = planetaryShieldClass(empire)
  if (colony.bases > 4 && colony.bases * 3 >= colony.pop / Math.max(1, 5 - difficulty) && colony.planetShield >= shieldNeed) {
    colony.sliders.ship += colony.sliders.def
    colony.sliders.def = 0
  }
  normalizeSliders(colony)
}

function normalizeSliders(colony: Colony): void {
  const ids = ['ship', 'def', 'ind', 'eco', 'tech'] as const
  let sum = ids.reduce((total, id) => total + colony.sliders[id], 0)
  if (sum === 100) return
  if (sum <= 0) {
    colony.sliders = { ship: 20, def: 10, ind: 30, eco: 15, tech: 25 }
    return
  }
  for (const id of ids) colony.sliders[id] = Math.max(0, Math.round((colony.sliders[id] / sum) * 100))
  sum = ids.reduce((total, id) => total + colony.sliders[id], 0)
  colony.sliders.tech += 100 - sum
  if (colony.sliders.tech < 0) {
    colony.sliders.ind = Math.max(0, colony.sliders.ind + colony.sliders.tech)
    colony.sliders.tech = 0
  }
}

function focusResearch(state: GameState, empire: Empire, war: boolean, rng: Rng): void {
  const year = state.turn
  const index = state.empires.findIndex((item) => item.id === empire.id)
  if (year % 10 !== index) return
  const sliders = { computers: 5, construction: 5, forceFields: 5, planetology: 5, propulsion: 5, weapons: 5 }
  if (year < 30 && rng.chance(0.5)) {
    sliders.propulsion = 75
    empire.tech.sliders = sliders
    return
  }
  const focusOwn = rng.int(0, 3) !== 0
  if ((empire.raceId === 'ursari' || empire.raceId === 'varkhul') && focusOwn) sliders.weapons = 75
  else if (empire.raceId === 'nyxari' && focusOwn) sliders.computers = 75
  else if (empire.raceId === 'ferrum' && focusOwn) sliders[rng.chance(0.5) ? 'construction' : 'planetology'] = 75
  else if (empire.raceId === 'aetheri' && focusOwn) sliders.propulsion = 75
  else if (empire.raceId === 'saurian' && focusOwn) sliders.planetology = 75
  else {
    const weights = OBJECTIVE_WEIGHTS[war ? 'war' : empire.objective]
    const wComp = weights[4]!
    const wCons = wComp + weights[5]!
    const wFf = wCons + weights[6]!
    const wProp = wFf + weights[8]!
    const wPlan = wProp + weights[7]!
    const r1 = rng.int(1, 16)
    if (r1 <= wComp) sliders.computers = 75
    else if (r1 <= wCons) sliders.construction = 75
    else if (r1 <= wFf) sliders.forceFields = 75
    else if (r1 <= wProp) sliders.propulsion = 75
    else if (r1 <= wPlan) sliders.planetology = 75
    else sliders.weapons = 75
  }
  empire.tech.sliders = sliders
}

function addReserve(empire: Empire, colony: Colony): void {
  const gift = Math.floor(empire.treasury / 5)
  if (gift <= 0) return
  empire.treasury -= gift
  colony.reserve += gift
}

/** 1oom: 20% of the reserve to threatened worlds, then to young colonies (pop < 20). */
function fundColonies(state: GameState, empire: Empire): void {
  const incoming = new Set<string>()
  for (const fleet of state.fleets) {
    if (fleet.ownerId === empire.id || !fleet.destStarId) continue
    if (colonyAt(state, fleet.destStarId)?.ownerId === empire.id) incoming.add(fleet.destStarId)
  }
  for (const colony of state.colonies) {
    if (colony.ownerId !== empire.id) continue
    if (!incoming.has(colony.starId)) continue
    colony.sliders.ship += colony.sliders.def + colony.sliders.ind + colony.sliders.tech
    colony.sliders.def = 0
    colony.sliders.ind = 0
    colony.sliders.tech = 0
    normalizeSliders(colony)
    addReserve(empire, colony)
  }
  for (const colony of state.colonies) {
    if (colony.ownerId === empire.id && colony.pop < 20) addReserve(empire, colony)
  }
}

/** 1oom tax is tenths of a percent: after year 20, rnd(1,10) + difficulty + 2. */
function setAiTax(state: GameState, empire: Empire): void {
  if (state.turn < 20) {
    empire.taxRate = 0
    return
  }
  const rng = new Rng(state.rngState)
  const tenths = rng.int(1, 10) + DIFFICULTY_INDEX[state.difficulty] + 2
  empire.taxRate = Math.max(0, Math.min(0.2, tenths / 1000))
  state.rngState = rng.state
}

function tryColonize(state: GameState, empireId: string): void {
  const empire = empireById(state, empireId)
  if (!empire) return
  const colonyId = colonyShipId(empire)
  for (const fleet of state.fleets) {
    if (fleet.ownerId !== empireId || !fleet.starId) continue
    const aboard = (fleet.ships[colonyId] ?? 0) + (colonyId === 'colony' ? 0 : fleet.ships.colony ?? 0)
    if (aboard <= 0) continue
    const star = starById(state, fleet.starId)
    if (!star || colonyAt(state, star.id) || !colonyShipCanSettle(empire, star)) continue
    if (starContested(state, star.id, empireId)) continue
    foundColony(state, star.id, empireId, star.name)
    if ((fleet.ships[colonyId] ?? 0) > 0) fleet.ships[colonyId] = (fleet.ships[colonyId] ?? 1) - 1
    else fleet.ships.colony = (fleet.ships.colony ?? 1) - 1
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
    const reach = design.specials.find((special) => special.startsWith('colony-'))?.replace('colony-', '') ?? 'standard'
    if (reach === 'standard') continue
    if (order.indexOf(reach) >= need) return true
  }
  return false
}

export function playerColonizeReady(state: GameState): { starId: string; fleetId: string } | null {
  const player = state.playerId
  for (const fleet of state.fleets) {
    if (fleet.ownerId !== player || !fleet.starId) continue
    const empire = empireById(state, player)
    if (!empire) continue
    const hasColony = Object.entries(fleet.ships).some(([designId, count]) => {
      if (count <= 0) return false
      const design = empire.designs.find((item) => item.id === designId)
      return designId === 'colony' || Boolean(design?.specials.some((special) => special.startsWith('colony-')))
    })
    if (!hasColony) continue
    const star = starById(state, fleet.starId)
    if (!star || colonyAt(state, star.id) || !canColonize(empire, star)) continue
    if (starContested(state, star.id, player)) continue
    if (!fleetCanSettle(state, fleet, star.id)) continue
    return { starId: star.id, fleetId: fleet.id }
  }
  return null
}
