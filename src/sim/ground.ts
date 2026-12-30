import { TECH_BY_ID, type ArmorId } from '../data'
import { colonyAt, colonyRebelling, empireById, raceOf, starById } from './query'
import { Rng } from './rng'
import { armorId, groundShieldBonus, handWeaponBonus } from './techEffects'
import type { Empire, GameState, InvasionReport } from './types'

/** MOO1 defender edge. Applied to the colony holder, never the invader. */
export const DEFENDER_GROUND_BONUS = 5
export const TECH_CAPTURE_CHANCE = 0.02
export const TECH_CAPTURE_CAP = 6

const ARMOR_COMBAT_NAME: Record<ArmorId, string> = {
  titanium: 'Titanium',
  duralloy: 'Duralloy',
  zortrium: 'Zortrium',
  andrium: 'Andrium',
  tritanium: 'Tritanium',
  adamantium: 'Adamantium',
  neutronium: 'Neutronium',
}

export type GroundForceParts = {
  race: number
  armor: number
  suit: number
  shield: number
  weapon: number
  defender: number
  total: number
}

function bestArmorGround(empire: Empire): number {
  let bonus = 0
  for (const id of empire.tech.known) {
    const tech = TECH_BY_ID[id]
    if (tech?.effect.k === 'armor') bonus = Math.max(bonus, tech.effect.ground)
  }
  return bonus
}

function bestSuit(empire: Empire): { bonus: number; name: string | null } {
  let bonus = 0
  let name: string | null = null
  for (const id of empire.tech.known) {
    const tech = TECH_BY_ID[id]
    if (tech?.effect.k !== 'ground') continue
    if (tech.effect.bonus >= bonus) {
      bonus = tech.effect.bonus
      name = tech.moo1
    }
  }
  return { bonus, name }
}

function bestNamed(
  empire: Empire,
  kind: 'gshield' | 'hand',
): { bonus: number; name: string | null } {
  let bonus = 0
  let name: string | null = null
  for (const id of empire.tech.known) {
    const tech = TECH_BY_ID[id]
    if (!tech) continue
    if (kind === 'gshield' && tech.effect.k === 'gshield' && tech.effect.bonus >= bonus) {
      bonus = tech.effect.bonus
      name = tech.moo1
    }
    if (kind === 'hand' && tech.effect.k === 'hand' && tech.effect.bonus >= bonus) {
      bonus = tech.effect.bonus
      name = tech.moo1
    }
  }
  return { bonus, name }
}

/** Best battle-suit bonus only. Later suits replace earlier ones; they do not stack. */
export function groundSuitBonus(empire: Empire): number {
  return bestSuit(empire).bonus
}

/**
 * MOO1 ground force:
 * armor tier×5 + best battle suit + personal shield tier×10 + hand weapon + race bonus
 * (+5 when this side is defending).
 */
export function groundForceParts(state: GameState, empireId: string, defending: boolean): GroundForceParts {
  const empire = empireById(state, empireId)
  if (!empire) {
    return { race: 0, armor: 0, suit: 0, shield: 0, weapon: 0, defender: defending ? DEFENDER_GROUND_BONUS : 0, total: defending ? DEFENDER_GROUND_BONUS : 0 }
  }
  const race = raceOf(empire).groundCombat
  const armor = bestArmorGround(empire)
  const suit = bestSuit(empire).bonus
  const shield = groundShieldBonus(empire)
  const weapon = handWeaponBonus(empire)
  const defender = defending ? DEFENDER_GROUND_BONUS : 0
  return {
    race,
    armor,
    suit,
    shield,
    weapon,
    defender,
    total: race + armor + suit + shield + weapon + defender,
  }
}

export function groundBonus(state: GameState, empireId: string, defending = false): number {
  return groundForceParts(state, empireId, defending).total
}

/** Up to three MOO1 equipment lines: armor/suit, personal shield, hand weapon. */
export function groundEquipmentLines(empire: Empire): string[] {
  const armor = ARMOR_COMBAT_NAME[armorId(empire)]
  const suit = bestSuit(empire)
  const shield = bestNamed(empire, 'gshield')
  const weapon = bestNamed(empire, 'hand')
  const lines = [suit.name ? `${armor} ${suit.name}` : `${armor} Combat Armor`]
  if (shield.name) lines.push(shield.name)
  if (weapon.name) lines.push(weapon.name)
  return lines.slice(0, 3)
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
  const limit = att + def + 2
  let guard = 0
  while (att > 0 && def > 0 && guard < limit) {
    guard += 1
    const a = rng.int(1, 100) + attackerBonus
    const d = rng.int(1, 100) + defenderBonus
    const attackerLost = a <= d
    if (attackerLost) att -= 1
    else def -= 1
    rounds.push({ attacker: a, defender: d, attackerLost })
  }
  return { attackerLeft: att, defenderLeft: def, rounds }
}

export function resolveInvasion(
  state: GameState,
  starId: string,
  attackerId: string,
  troops: number,
  sentTroops = troops,
): InvasionReport {
  const colony = colonyAt(state, starId)
  const rng = new Rng(state.rngState)
  const defenderId = colony?.ownerId ?? attackerId
  const attackerEmpire = empireById(state, attackerId)
  const defenderEmpire = empireById(state, defenderId)
  const sent = Math.max(0, Math.floor(sentTroops))
  const landed = Math.max(0, Math.min(sent, Math.floor(troops)))
  const report: InvasionReport = {
    starId,
    attackerId,
    defenderId,
    attackerTroops: landed,
    defenderTroops: colony?.pop ?? 0,
    attackerLeft: landed,
    defenderLeft: colony?.pop ?? 0,
    captured: false,
    salvage: [],
    rounds: [],
    transportsSent: sent,
    transportsLanded: landed,
    factories: colony?.factories ?? 0,
    attackerGear: attackerEmpire ? groundEquipmentLines(attackerEmpire) : ['Titanium Combat Armor'],
    defenderGear: defenderEmpire ? groundEquipmentLines(defenderEmpire) : ['Titanium Combat Armor'],
    attackerForce: groundBonus(state, attackerId, false),
    defenderForce: groundBonus(state, defenderId, true),
  }
  if (!colony || colony.ownerId === attackerId || sent <= 0) {
    state.rngState = rng.state
    return report
  }
  if (landed <= 0) {
    state.rngState = rng.state
    return report
  }
  const fought = fightGround(
    landed,
    colony.pop,
    report.attackerForce ?? 0,
    report.defenderForce ?? DEFENDER_GROUND_BONUS,
    rng,
  )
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
      for (let i = 0; i < colony.factories && stolen < TECH_CAPTURE_CAP; i += 1) {
        if (!rng.chance(TECH_CAPTURE_CHANCE)) continue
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

/**
 * 1oom rebellion ground combat: the colony owner's troops fight `rebels`,
 * who defend with the owner's race and tech bonuses. Planetary bases do not
 * join the fight. A win clears the revolt; a loss only reduces rebel numbers.
 */
export function resolveRebellion(
  state: GameState,
  starId: string,
  attackerId: string,
  troops: number,
  sentTroops = troops,
): InvasionReport {
  const colony = colonyAt(state, starId)
  const rng = new Rng(state.rngState)
  const ownerId = colony?.ownerId ?? attackerId
  const owner = empireById(state, ownerId)
  const sent = Math.max(0, Math.floor(sentTroops))
  const landed = Math.max(0, Math.min(sent, Math.floor(troops)))
  const rebels = Math.max(0, Math.floor(colony?.rebels ?? 0))
  const report: InvasionReport = {
    starId,
    attackerId,
    defenderId: ownerId,
    attackerTroops: landed,
    defenderTroops: rebels,
    attackerLeft: landed,
    defenderLeft: rebels,
    captured: false,
    salvage: [],
    rounds: [],
    transportsSent: sent,
    transportsLanded: landed,
    factories: colony?.factories ?? 0,
    rebellion: true,
    attackerGear: owner ? groundEquipmentLines(owner) : ['Titanium Combat Armor'],
    defenderGear: owner ? groundEquipmentLines(owner) : ['Titanium Combat Armor'],
    attackerForce: groundBonus(state, attackerId, false),
    defenderForce: groundBonus(state, ownerId, true),
  }
  if (!colony || colony.ownerId !== attackerId || !colonyRebelling(colony) || sent <= 0 || landed <= 0) {
    state.rngState = rng.state
    return report
  }
  const fought = fightGround(
    landed,
    rebels,
    report.attackerForce ?? 0,
    report.defenderForce ?? DEFENDER_GROUND_BONUS,
    rng,
  )
  report.attackerLeft = fought.attackerLeft
  report.defenderLeft = fought.defenderLeft
  report.rounds = fought.rounds
  if (fought.attackerLeft > 0 && fought.defenderLeft <= 0) {
    report.captured = true
    const loyal = Math.max(0, colony.pop - colony.rebels)
    colony.rebels = 0
    colony.pop = loyal + fought.attackerLeft
    const cap = starById(state, starId)?.planet?.maxPop
    if (cap != null) colony.pop = Math.min(cap, colony.pop)
    colony.pop = Math.max(1, colony.pop)
  } else {
    colony.rebels = Math.max(0, fought.defenderLeft)
  }
  state.rngState = rng.state
  return report
}
