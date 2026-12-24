import {
  ARMOR_BY_ID,
  BIOME_DEFS,
  COMPONENT_BY_ID,
  COMPUTER_BY_ID,
  FACTION_BY_ID,
  GRAVITY_LABEL,
  HULL_BY_ID,
  LEADER_BY_ID,
  SPECIAL_DEFS,
  hasTrait,
  type GravityId,
} from '../data'
import { battlePodSpace, bankCombatStats, bankSpaceCost, designBanks, normalizeDesign } from './design'
import { techEffects } from './techEffects'
import type { Colony, Empire, Fleet, GameState, Outpost, Planet, ShipDesign, Star } from './types'

export function empireById(state: GameState, id: string): Empire {
  const empire = state.empires.find((e) => e.id === id)
  if (!empire) throw new Error(`Missing empire ${id}`)
  return empire
}

export function starById(state: GameState, id: string): Star {
  const star = state.stars.find((s) => s.id === id)
  if (!star) throw new Error(`Missing star ${id}`)
  return star
}

export function planetById(state: GameState, id: string): Planet {
  for (const star of state.stars) {
    const planet = star.planets.find((p) => p.id === id)
    if (planet) return planet
  }
  throw new Error(`Missing planet ${id}`)
}

export function colonyById(state: GameState, id: string): Colony {
  const colony = state.colonies.find((c) => c.id === id)
  if (!colony) throw new Error(`Missing colony ${id}`)
  return colony
}

export function fleetById(state: GameState, id: string): Fleet {
  const fleet = state.fleets.find((f) => f.id === id)
  if (!fleet) throw new Error(`Missing fleet ${id}`)
  return fleet
}

export function colonyAtStar(state: GameState, starId: string, empireId?: string): Colony | undefined {
  return state.colonies.find((c) => c.starId === starId && (empireId ? c.empireId === empireId : true))
}

export function fleetsAtStar(state: GameState, starId: string): Fleet[] {
  return state.fleets.filter((f) => f.starId === starId && f.eta <= 0)
}

export function dist(a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = a.x - b.x
  const dy = a.y - b.y
  return Math.hypot(dx, dy)
}

export function designStats(design: ShipDesign, empire?: Empire) {
  const next = normalizeDesign(design)
  const hull = HULL_BY_ID[next.hullId]
  const drive = COMPONENT_BY_ID[next.drive]
  const shield = next.shield ? COMPONENT_BY_ID[next.shield] : null
  const armorDef = ARMOR_BY_ID[next.armor ?? 'titanium']
  const computer = COMPUTER_BY_ID[next.computer ?? 'none']
  const banks = designBanks(next)
  const fx = empire ? techEffects(empire) : null
  const combatBonus = empire?.bonuses.combat ?? 1
  const beamFocus = next.specials.includes('highEnergyFocus')
  const bankStats = banks.map((bank) => bankCombatStats(bank, beamFocus, combatBonus))
  const damage = bankStats.reduce((sum, bank, i) => sum + bank.damage * banks[i]!.count, 0)
  const range = bankStats.reduce((max, bank) => Math.max(max, bank.range), 2)
  const bombard = bankStats.reduce((sum, bank, i) => sum + bank.bombard * banks[i]!.count, 0)
  const speed = hull.speed * (drive.speed ?? 1) * (fx?.speed ?? 1)
  const fuel = (drive.fuel ?? 16) * (fx?.fuel ?? 1)
  const armorSpace = Math.max(armorDef.space, Math.round(armorDef.space * (hull.space / 60)))
  const rawCost =
    hull.cost +
    (drive.cost ?? 0) +
    (shield?.cost ?? 0) +
    armorDef.cost +
    computer.cost +
    banks.reduce((sum, bank) => sum + bankSpaceCost(bank).cost, 0) +
    next.specials.reduce((sum, id) => sum + COMPONENT_BY_ID[id].cost, 0)
  const armor = hull.armor + armorDef.armor + (fx?.armor ?? 0)
  const pods = next.specials.includes('battlePods') ? battlePodSpace(next.hullId) : 0
  return {
    hp: hull.hp + armorDef.hp + armor + (shield?.shield ?? 0) * 0.25,
    shields: Math.round((shield?.shield ?? 0) * (fx?.shield ?? 1)),
    damage: Math.max(2, damage),
    range: Math.max(2, range),
    speed,
    fuel,
    cost: Math.round(rawCost * (fx?.shipCost ?? 1)),
    armor,
    hit: computer.hit,
    bombard: Math.max(2, bombard) * (fx?.bombard ?? 1),
    spaceUsed: Math.round((
      (drive.space ?? 0) +
      (shield?.space ?? 0) +
      armorSpace +
      computer.space +
      banks.reduce((sum, bank) => sum + bankSpaceCost(bank).space, 0) +
      next.specials.reduce((sum, id) => sum + COMPONENT_BY_ID[id].space, 0)
    ) * 10) / 10,
    space: hull.space + pods,
    cloak: next.specials.includes('cloak'),
    repair: next.specials.includes('repairUnit') ? 4 : 0,
    tractor: next.specials.includes('tractorBeam'),
    chassisStyle: next.chassisStyle ?? 0,
  }
}

export function admiralBonus(state: GameState, fleet: Fleet) {
  if (!fleet.admiralId) return { attack: 0, defense: 0, speed: 0 }
  const hired = state.leaders?.find((l) => l.defId === fleet.admiralId)
  const def = hired?.hired ? LEADER_BY_ID[fleet.admiralId] : undefined
  if (!def || def.kind !== 'admiral') return { attack: 0, defense: 0, speed: 0 }
  return { attack: def.attack, defense: def.defense, speed: def.speed }
}

export function governorBonus(_state: GameState, colony: Colony) {
  if (!colony.governorId) return { industry: 0, research: 0, growth: 0 }
  const def = LEADER_BY_ID[colony.governorId]
  if (!def || def.kind !== 'governor') return { industry: 0, research: 0, growth: 0 }
  return { industry: def.industry, research: def.research, growth: def.growth }
}

export function fleetSpeed(state: GameState, fleet: Fleet): number {
  const empire = empireById(state, fleet.empireId)
  let slowest = 99
  for (const ship of fleet.ships) {
    if (ship.unitKind !== 'ship') {
      slowest = Math.min(slowest, 2.2)
      continue
    }
    const design = empire.designs.find((d) => d.id === ship.designId)
    const speed = design ? designStats(design, empire).speed : HULL_BY_ID[ship.hullId].speed
    slowest = Math.min(slowest, speed)
  }
  const base = slowest === 99 ? 2 : slowest
  return base * (1 + admiralBonus(state, fleet).speed)
}

export function supplyStars(state: GameState, empireId: string): Star[] {
  const ids = new Set<string>()
  for (const colony of state.colonies) {
    if (colony.empireId === empireId) ids.add(colony.starId)
  }
  for (const outpost of state.outposts ?? []) {
    if (outpost.empireId === empireId) ids.add(outpost.starId)
  }
  return state.stars.filter((star) => ids.has(star.id))
}

export function fleetEtaTurns(state: GameState, fleet: Fleet, destStarId: string): number {
  if (!fleet.starId) return 99
  const from = starById(state, fleet.starId)
  const to = starById(state, destStarId)
  const speed = fleetSpeed(state, fleet)
  return Math.max(1, Math.ceil(dist(from, to) / (speed * 6)))
}

export function fleetCanReach(state: GameState, fleet: Fleet, destStarId: string): boolean {
  if (!fleet.starId) return false
  const from = starById(state, fleet.starId)
  const to = starById(state, destStarId)
  const range = fleetFuel(state, fleet)
  if (dist(from, to) <= range + 0.01) return true
  return supplyStars(state, fleet.empireId).some((star) => dist(star, to) <= range + 0.01)
}

export function outpostAtPlanet(state: GameState, planetId: string): Outpost | undefined {
  return (state.outposts ?? []).find((o) => o.planetId === planetId)
}

export function outpostsAtStar(state: GameState, starId: string, empireId?: string): Outpost[] {
  return (state.outposts ?? []).filter((o) => o.starId === starId && (empireId ? o.empireId === empireId : true))
}

export function raceGravity(empire: Empire): GravityId {
  return hasTrait(empire.traitIds, 'lowG') ? 'low' : 'normal'
}

export function gravityLabel(gravity: GravityId | undefined): string {
  return GRAVITY_LABEL[gravity ?? 'normal']
}

export function fleetFuel(state: GameState, fleet: Fleet): number {
  const empire = empireById(state, fleet.empireId)
  let range = 99
  for (const ship of fleet.ships) {
    if (ship.unitKind !== 'ship') {
      range = Math.min(range, 80)
      continue
    }
    const design = empire.designs.find((d) => d.id === ship.designId)
    const fuel = design ? designStats(design, empire).fuel : 16
    range = Math.min(range, fuel)
  }
  return range === 99 ? 16 : range
}

export function colonyOwner(state: GameState, starId: string): Empire | undefined {
  const colony = state.colonies.find((c) => c.starId === starId)
  return colony ? empireById(state, colony.empireId) : undefined
}

export function factionBonuses(empire: Empire) {
  if (empire.bonuses) return empire.bonuses
  if (
    empire.factionId === 'remnant' ||
    empire.factionId === 'guardian' ||
    empire.factionId === 'monster' ||
    empire.factionId === 'invader'
  ) {
    return { growth: 1, industry: 1, research: 1, combat: 1, diplomacy: 1, food: 1 }
  }
  if (empire.factionId === 'custom') return { growth: 1, industry: 1, research: 1, combat: 1, diplomacy: 1, food: 1 }
  return FACTION_BY_ID[empire.factionId].bonuses
}

export function colonyPlanet(state: GameState, colony: Colony): Planet {
  return planetById(state, colony.planetId)
}

export function selectedPlanet(state: GameState) {
  if (state.selectedPlanetId) {
    try {
      return planetById(state, state.selectedPlanetId)
    } catch {
      return undefined
    }
  }
  const star = state.stars.find((s) => s.id === state.selectedStarId)
  return star?.planets[0]
}

export function coloniesAtStar(state: GameState, starId: string, empireId?: string) {
  return state.colonies.filter((c) => c.starId === starId && (empireId ? c.empireId === empireId : true))
}

export function planetYield(planet: Planet) {
  const biome = BIOME_DEFS[planet.biome]
  const special = SPECIAL_DEFS[planet.special]
  return { biome, special }
}

export function gravityPenalty(empire: Empire, planet: Planet, colony?: Colony) {
  const world = planet.gravity ?? 'normal'
  const race = raceGravity(empire)
  if (world === race) return 1
  if (colony?.buildings.includes('gravityGenerator')) return 1
  if (world === 'heavy' || race === 'heavy') return 0.5
  return 0.75
}

export function lowGPenalty(empire: Empire, planet: Planet, colony?: Colony) {
  return gravityPenalty(empire, planet, colony)
}

export function colonyFoodNeed(colony: Colony) {
  return colony.pop
}

export function defaultFreighters() {
  return { total: 5, inUse: 0 }
}

export function logLine(state: GameState, text: string) {
  state.log.unshift({ turn: state.turn, text })
  if (state.log.length > 80) state.log.length = 80
}
