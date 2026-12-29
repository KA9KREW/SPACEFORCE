import { WEAPON_BY_ID } from '../data'
import { beamHitChance, collateralDamage, scaledDamage } from './combatMath'
import { noteBombardment } from './diplomacy'
import { colonyAt, empireById } from './query'
import { Rng } from './rng'
import { baseHits, battleComputer, ecmLevel, shieldClass } from './techEffects'
import type { GameState } from './types'

export type BombardReport = {
  hits: number
  popLost: number
  factoriesLost: number
  basesLost: number
  destroyed: boolean
  popBefore: number
  popAfter: number
  factoriesBefore: number
  factoriesAfter: number
  basesBefore: number
  basesAfter: number
  payloads: string[]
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
  const defenderId = colony.ownerId
  const defender = empireById(state, defenderId)
  const rng = new Rng(state.rngState)
  const basesBefore = colony.bases
  let basePool = colony.bases * (defender ? baseHits(defender) : 50)
  const payloadSet = new Set<string>()
  const baseShield = defender ? shieldClass(defender) + colony.planetShield : colony.planetShield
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
          const chance = beamHitChance(attack + weapon.tracking, weapon.kind === 'beam' ? baseDef : baseDef)
          const roll = rng.int(1, 100)
          const max = mount.heavy && weapon.allowHeavy ? weapon.heavyMax : weapon.max
          let dmg = scaledDamage(weapon.min, max, chance, roll)
          if (dmg <= 0) continue
          dmg = Math.max(0, dmg - baseShield)
          if (dmg <= 0) continue
          report.hits += dmg
          if (basePool > 0) basePool = Math.max(0, basePool - dmg)
        }
      }
    }
  }
  const hp = defender ? baseHits(defender) : 50
  colony.bases = basePool <= 0 ? 0 : Math.ceil(basePool / hp)
  report.basesLost = Math.max(0, basesBefore - colony.bases)
  const collateral = collateralDamage(report.hits, basesBefore > 0)
  report.popLost = Math.min(colony.pop, Math.floor(collateral.pop))
  report.factoriesLost = Math.min(colony.factories, Math.floor(collateral.factories))
  colony.pop -= report.popLost
  colony.factories -= report.factoriesLost
  report.payloads = [...payloadSet]
  report.basesAfter = colony.bases
  if (colony.pop <= 0) {
    state.colonies = state.colonies.filter((item) => item.starId !== starId)
    report.destroyed = true
    report.popAfter = 0
    report.factoriesAfter = 0
    report.basesAfter = 0
  } else {
    report.popAfter = colony.pop
    report.factoriesAfter = colony.factories
  }
  state.rngState = rng.state
  noteBombardment(state, attackerId, defenderId)
  return report
}
