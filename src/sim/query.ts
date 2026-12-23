import { BIOME_DEFS, COMPONENT_BY_ID, FACTION_BY_ID, HULL_BY_ID, LEADER_BY_ID, SPECIAL_DEFS, hasTrait } from '../data'
import { techEffects } from './techEffects'
import type { Colony, Empire, Fleet, GameState, Planet, ShipDesign, Star } from './types'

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
  const hull = HULL_BY_ID[design.hullId]
  const drive = COMPONENT_BY_ID[design.drive]
  const shield = design.shield ? COMPONENT_BY_ID[design.shield] : null
  const weapons = design.weapons.map((id) => COMPONENT_BY_ID[id])
  const fx = empire ? techEffects(empire) : null
  const combatBonus = empire?.bonuses.combat ?? 1
  const damage = weapons.reduce((sum, w) => sum + (w.damage ?? 0), 0) * combatBonus
  const range = weapons.reduce((max, w) => Math.max(max, w.range ?? 0), 2)
  const bombard = weapons.reduce((sum, w) => sum + (w.bombard ?? 0), 0)
  const speed = hull.speed * (drive.speed ?? 1) * (fx?.speed ?? 1)
  const fuel = (drive.fuel ?? 16) * (fx?.fuel ?? 1)
  const rawCost =
    hull.cost +
    (drive.cost ?? 0) +
    (shield?.cost ?? 0) +
    weapons.reduce((sum, w) => sum + w.cost, 0) +
    design.specials.reduce((sum, id) => sum + COMPONENT_BY_ID[id].cost, 0)
  const armor = hull.armor + (fx?.armor ?? 0)
  const pods = design.specials.includes('battlePods') ? 2 : 0
  return {
    hp: hull.hp + armor + (shield?.shield ?? 0) * 0.25,
    shields: Math.round((shield?.shield ?? 0) * (fx?.shield ?? 1)),
    damage: Math.max(2, damage),
    range: Math.max(2, range),
    speed,
    fuel,
    cost: Math.round(rawCost * (fx?.shipCost ?? 1)),
    armor,
    bombard: Math.max(2, bombard) * (fx?.bombard ?? 1),
    spaceUsed:
      1 +
      (shield?.space ?? 0) +
      weapons.reduce((sum, w) => sum + w.space, 0) +
      design.specials.reduce((sum, id) => sum + COMPONENT_BY_ID[id].space, 0),
    space: hull.space + pods,
    cloak: design.specials.includes('cloak'),
    repair: design.specials.includes('repairUnit') ? 4 : 0,
    tractor: design.specials.includes('tractorBeam'),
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

export function lowGPenalty(empire: Empire, planet: Planet) {
  if (!hasTrait(empire.traitIds, 'lowG')) return 1
  return planet.size === 'large' || planet.size === 'huge' ? 0.82 : 1
}

export function logLine(state: GameState, text: string) {
  state.log.unshift({ turn: state.turn, text })
  if (state.log.length > 80) state.log.length = 80
}
