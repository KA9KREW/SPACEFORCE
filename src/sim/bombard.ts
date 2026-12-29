import { WEAPON_BY_ID } from '../data'
import { beamHitChance, orbitalBombLosses, scaledDamage } from './combatMath'
import { noteBombardment } from './diplomacy'
import { colonyAt, empireById } from './query'
import { Rng } from './rng'
import { battleComputer, ecmLevel } from './techEffects'
import type { BombardReport, GameState } from './types'

export type { BombardReport }

function combatShipsInOrbit(ships: Record<string, number>): number {
  return Object.entries(ships).reduce((sum, [id, n]) => sum + (id === 'transport' ? 0 : n), 0)
}

/**
 * 1oom runs tactical battle before `game_turn_bomb`. Missile bases count as a
 * defending force, so the orbital bombard prompt is offered only after bases
 * and defending warships are gone and the attacker still holds orbit.
 */
export function canOfferOrbitalBombardment(state: GameState, starId: string, attackerId: string): boolean {
  const colony = colonyAt(state, starId)
  if (!colony || colony.ownerId === attackerId) return false
  if (colony.bases > 0) return false
  const fleets = state.fleets.filter((fleet) => fleet.starId === starId)
  if (fleets.some((fleet) => fleet.ownerId === colony.ownerId && combatShipsInOrbit(fleet.ships) > 0)) return false
  return fleets.some((fleet) => fleet.ownerId === attackerId && combatShipsInOrbit(fleet.ships) > 0)
}

export function resolveBombardment(state: GameState, starId: string, attackerId: string): BombardReport {
  const colony = colonyAt(state, starId)
  const attacker = empireById(state, attackerId)
  const report: BombardReport = {
    hits: 0,
    popLost: 0,
    factoriesLost: 0,
    basesLost: 0,
    destroyed: false,
    popBefore: colony?.pop ?? 0,
    popAfter: colony?.pop ?? 0,
    factoriesBefore: colony?.factories ?? 0,
    factoriesAfter: colony?.factories ?? 0,
    basesBefore: colony?.bases ?? 0,
    basesAfter: colony?.bases ?? 0,
    payloads: [],
  }
  if (!colony || !attacker || colony.ownerId === attackerId) return report
  if (!canOfferOrbitalBombardment(state, starId, attackerId)) return report
  const defenderId = colony.ownerId
  const defender = empireById(state, defenderId)
  const rng = new Rng(state.rngState)
  const payloadSet = new Set<string>()
  const planetShield = colony.planetShield
  const baseDef = defender ? battleComputer(defender) + ecmLevel(defender) : 1
  const attack = battleComputer(attacker)
  for (const fleet of state.fleets) {
    if (fleet.ownerId !== attackerId || fleet.starId !== starId) continue
    for (const [designId, count] of Object.entries(fleet.ships)) {
      if (count <= 0 || designId === 'transport') continue
      const design = attacker.designs.find((item) => item.id === designId)
      if (!design) continue
      for (const mount of design.weapons) {
        const weapon = WEAPON_BY_ID[mount.id]
        if (!weapon) continue
        payloadSet.add(weapon.id)
        const volleys = weapon.kind === 'beam' ? 10 : weapon.ammo
        const shots = volleys * mount.count * weapon.volley * count
        for (let i = 0; i < shots; i += 1) {
          const chance = beamHitChance(attack + weapon.tracking, baseDef)
          const roll = rng.int(1, 100)
          const max = mount.heavy && weapon.allowHeavy ? weapon.heavyMax : weapon.max
          let dmg = scaledDamage(weapon.min, max, chance, roll)
          if (dmg <= 0) continue
          dmg = Math.max(0, dmg - planetShield)
          if (dmg <= 0) continue
          report.hits += dmg
        }
      }
    }
  }
  const lost = orbitalBombLosses(report.hits, colony.pop, colony.factories, rng)
  report.popLost = lost.popLost
  report.factoriesLost = lost.factoriesLost
  colony.pop = Math.max(0, colony.pop - report.popLost)
  colony.factories = Math.max(0, colony.factories - report.factoriesLost)
  report.payloads = [...payloadSet]
  report.basesAfter = colony.bases
  report.basesLost = 0
  if (colony.pop <= 0) {
    state.colonies = state.colonies.filter((item) => item.starId !== starId)
    report.destroyed = true
    report.popAfter = 0
    report.factoriesAfter = 0
    report.basesAfter = 0
    report.basesLost = report.basesBefore
  } else {
    report.popAfter = colony.pop
    report.factoriesAfter = colony.factories
  }
  state.rngState = rng.state
  noteBombardment(state, attackerId, defenderId)
  return report
}
