import { BIOME_DEFS, COMPONENT_BY_ID, FACTION_BY_ID, HULL_BY_ID, MONSTER_BY_HULL, SPECIAL_DEFS, isMonsterHull } from '../data'
import { empireMods } from './bonuses'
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
  const damage = weapons.reduce((sum, w) => sum + (w.damage ?? 0), 0)
  const range = weapons.reduce((max, w) => Math.max(max, w.range ?? 0), 2)
  const mods = empire ? empireMods(empire) : null
  const speed = hull.speed * (drive.speed ?? 1) * (1 + (mods?.speed ?? 0))
  const fuel = (drive.fuel ?? 16) + (mods?.fuel ?? 0)
  const rawCost =
    hull.cost +
    (drive.cost ?? 0) +
    (shield?.cost ?? 0) +
    weapons.reduce((sum, w) => sum + w.cost, 0) +
    design.specials.reduce((sum, id) => sum + COMPONENT_BY_ID[id].cost, 0)
  const cost = Math.max(8, Math.round(rawCost * (1 - Math.min(0.35, mods?.shipCost ?? 0))))
  return {
    hp: Math.round((hull.hp + (shield?.shield ?? 0) * 0.25) * (1 + (mods?.armor ?? 0))),
    shields: shield?.shield ?? 0,
    damage: Math.max(2, damage),
    range: Math.max(2, range),
    speed,
    fuel,
    cost,
    spaceUsed:
      1 +
      (shield?.space ?? 0) +
      weapons.reduce((sum, w) => sum + w.space, 0) +
      design.specials.reduce((sum, id) => sum + COMPONENT_BY_ID[id].space, 0),
    space: hull.space,
  }
}

export function shipCombatStats(state: GameState, empireId: string, designId: string, hullId: ShipDesign['hullId'], hp: number, maxHp: number) {
  const monster = isMonsterHull(hullId) ? MONSTER_BY_HULL[hullId] ?? null : null
  if (monster) {
    return {
      hp,
      maxHp,
      shields: monster.shields,
      damage: monster.damage,
      range: monster.range,
      move: monster.move,
      weapon: 'disruptor' as const,
      name: monster.name,
    }
  }
  const empire = empireById(state, empireId)
  const design = empire.designs.find((d) => d.id === designId)
  const stats = design ? designStats(design, empire) : { hp: maxHp, shields: 4, damage: 4, range: 3, speed: 2 }
  return {
    hp,
    maxHp,
    shields: stats.shields,
    damage: stats.damage * (empire.factionId === 'varkhul' ? 1.25 : 1),
    range: stats.range,
    move: Math.max(2, Math.round(stats.speed)),
    weapon: design?.weapons[0] ?? 'laser',
    name: design?.name ?? hullId,
  }
}

export function fleetSpeed(state: GameState, fleet: Fleet): number {
  const empire = empireById(state, fleet.empireId)
  let slowest = 99
  for (const ship of fleet.ships) {
    const design = empire.designs.find((d) => d.id === ship.designId)
    const speed = design ? designStats(design, empire).speed : HULL_BY_ID[ship.hullId].speed
    slowest = Math.min(slowest, speed)
  }
  return slowest === 99 ? 2 : slowest
}

export function fleetFuel(state: GameState, fleet: Fleet): number {
  const empire = empireById(state, fleet.empireId)
  let range = 99
  for (const ship of fleet.ships) {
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
  if (empire.factionId === 'remnant' || empire.factionId === 'ancient' || empire.factionId === 'monster') {
    return { growth: 1, industry: 1, research: 1, combat: 1, diplomacy: 1, food: 1 }
  }
  return FACTION_BY_ID[empire.factionId].bonuses
}

export function planetYield(planet: Planet) {
  const biome = BIOME_DEFS[planet.biome]
  const special = SPECIAL_DEFS[planet.special]
  return { biome, special }
}

export function logLine(state: GameState, text: string) {
  state.log.unshift({ turn: state.turn, text })
  if (state.log.length > 80) state.log.length = 80
}
