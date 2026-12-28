import { TECH_BY_ID } from '../data'
import { colonyAt, empireById, raceOf } from './query'
import { Rng } from './rng'
import { groundArmorBonus, groundShieldBonus, handWeaponBonus } from './techEffects'
import type { GameState, InvasionReport } from './types'

export function groundBonus(state: GameState, empireId: string): number {
  const empire = empireById(state, empireId)
  if (!empire) return 0
  return raceOf(empire).groundCombat + groundArmorBonus(empire) + handWeaponBonus(empire) + groundShieldBonus(empire)
}

export function fightGround(
  attackerTroops: number,
  defenderTroops: number,
  attackerBonus: number,
  defenderBonus: number,
  rng: Rng,
): { attackerLeft: number; defenderLeft: number; rounds: InvasionReport['rounds'] } {
  let att = Math.max(0, Math.floor(attackerTroops))
  let def = Math.max(0, Math.floor(defenderTroops))
  const rounds: InvasionReport['rounds'] = []
  let guard = 0
  while (att > 0 && def > 0 && guard < 80) {
    guard += 1
    const a = rng.int(1, 100) + attackerBonus
    const d = rng.int(1, 100) + defenderBonus + 15
    const attackerLost = a <= d
    if (attackerLost) att -= 1
    else def -= 1
    rounds.push({ attacker: a, defender: d, attackerLost })
  }
  return { attackerLeft: att, defenderLeft: def, rounds }
}

export function resolveInvasion(state: GameState, starId: string, attackerId: string, troops: number): InvasionReport {
  const colony = colonyAt(state, starId)
  const rng = new Rng(state.rngState)
  const defenderId = colony?.ownerId ?? attackerId
  const report: InvasionReport = {
    starId,
    attackerId,
    defenderId,
    attackerTroops: troops,
    defenderTroops: colony?.pop ?? 0,
    attackerLeft: troops,
    defenderLeft: colony?.pop ?? 0,
    captured: false,
    salvage: [],
    rounds: [],
  }
  if (!colony || colony.ownerId === attackerId || troops <= 0) {
    state.rngState = rng.state
    return report
  }
  const fought = fightGround(troops, colony.pop, groundBonus(state, attackerId), groundBonus(state, defenderId), rng)
  report.attackerLeft = fought.attackerLeft
  report.defenderLeft = fought.defenderLeft
  report.rounds = fought.rounds
  colony.pop = fought.defenderLeft
  if (fought.attackerLeft > 0 && fought.defenderLeft <= 0) {
    report.captured = true
    const attacker = empireById(state, attackerId)
    const defender = empireById(state, defenderId)
    if (attacker && defender) {
      let stolen = 0
      for (let i = 0; i < colony.factories && stolen < 6; i += 1) {
        if (!rng.chance(0.02)) continue
        const pool = defender.tech.known.filter((id) => !attacker.tech.known.includes(id) && TECH_BY_ID[id])
        if (pool.length === 0) break
        const pick = pool[rng.int(0, pool.length - 1)]!
        attacker.tech.known.push(pick)
        report.salvage.push(TECH_BY_ID[pick]!.name)
        stolen += 1
      }
    }
    colony.ownerId = attackerId
    colony.pop = Math.max(1, fought.attackerLeft)
    colony.buildDesignId = attacker?.designs[0]?.id ?? colony.buildDesignId
    colony.justColonized = false
  } else if (colony.pop <= 0) {
    state.colonies = state.colonies.filter((item) => item.starId !== starId)
  }
  state.rngState = rng.state
  return report
}
