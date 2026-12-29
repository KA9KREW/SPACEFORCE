/** Beam to-hit by attack minus defense, clamped to -10..+10. Equal levels hit 50%. */
export const BEAM_HIT = [1, 2, 3, 5, 8, 12, 17, 23, 30, 38, 50, 62, 70, 77, 83, 88, 92, 95, 97, 98, 99]

export function beamHitChance(attack: number, defense: number): number {
  const diff = Math.max(-10, Math.min(10, Math.round(attack - defense)))
  return BEAM_HIT[diff + 10] ?? 50
}

/** Table E-1. Missile tier 0 is Nuclear / Hyper-V. Each better tier adds +10 to the attack gap. */
export function missileHitChance(attack: number, defense: number, tier: number): number {
  const raw = 50 + (attack - defense + tier) * 10
  return Math.max(5, Math.min(100, raw))
}

/** Roll is 1..100. A hit needs roll <= chance. A low roll does more damage. */
export function scaledDamage(min: number, max: number, chance: number, roll: number): number {
  if (roll > chance) return 0
  if (max <= min || chance <= 1) return min
  return min + Math.floor(((max - min) * (chance - roll)) / (chance - 1))
}

export function chebyshev(ax: number, ay: number, bx: number, by: number): number {
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by))
}

/** MOO1 / 1oom: one colonist per 200 tactical planet damage, one factory per 50. */
export const POP_HP = 200
export const FACT_HP = 50

export type PlanetDamageAcc = { pop: number; factories: number }

/**
 * Convert tactical planet damage into colony losses.
 * Non-bomb weapons are halved against the planet; remaining bases halve again.
 */
export function applyTacticalPlanetDamage(
  damage: number,
  bomb: boolean,
  basesRemain: boolean,
  acc: PlanetDamageAcc,
): { popLost: number; factoriesLost: number } {
  let applied = Math.max(0, Math.floor(damage))
  if (!bomb) applied = Math.floor(applied / 2)
  if (basesRemain) applied = Math.floor(applied / 2)
  acc.pop += applied
  acc.factories += applied
  const popLost = Math.floor(acc.pop / POP_HP)
  const factoriesLost = Math.floor(acc.factories / FACT_HP)
  acc.pop %= POP_HP
  acc.factories %= FACT_HP
  return { popLost, factoriesLost }
}

/** 1oom `game_turn_bomb_damage`: pop HP 200, factory HP 50, with a ±20% roll. */
export function orbitalBombLosses(
  totalDmg: number,
  pop: number,
  factories: number,
  rng: { int: (min: number, max: number) => number },
): { popLost: number; factoriesLost: number } {
  const dmg = Math.max(0, Math.floor(totalDmg))
  const factH = FACT_HP / 5
  const popH = POP_HP / 5
  const factoriesLost = Math.min(Math.max(0, factories), Math.floor(dmg / (rng.int(1, factH * 2) + (FACT_HP - factH))))
  const popLost = Math.min(Math.max(0, pop), Math.floor(dmg / (rng.int(1, popH * 2) + (POP_HP - popH))))
  return { popLost, factoriesLost }
}

/** Kept for older call sites; uses the tactical 200/50 conversion. */
export function collateralDamage(hits: number, basesPresent: boolean): { pop: number; factories: number } {
  const acc = { pop: 0, factories: 0 }
  const lost = applyTacticalPlanetDamage(hits, true, basesPresent, acc)
  return { pop: lost.popLost, factories: lost.factoriesLost }
}

export function initiativeOf(maneuver: number, computer: number, scanner: boolean, raceBonus: number): number {
  return maneuver + computer + (scanner ? 3 : 0) + raceBonus
}

export function raceCombatBonus(raceId: string): { attack: number; defense: number; initiative: number } {
  if (raceId === 'aetheri') return { attack: 0, defense: 3, initiative: 3 }
  if (raceId === 'varkhul') return { attack: 4, defense: 0, initiative: 4 }
  return { attack: 0, defense: 0, initiative: 0 }
}
