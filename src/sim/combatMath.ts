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

export function collateralDamage(hits: number, basesPresent: boolean): { pop: number; factories: number } {
  const pop = hits * (basesPresent ? 0.0025 : 0.005)
  return { pop, factories: pop * 4 }
}

export function initiativeOf(maneuver: number, computer: number, scanner: boolean, raceBonus: number): number {
  return maneuver + computer + (scanner ? 3 : 0) + raceBonus
}

export function raceCombatBonus(raceId: string): { attack: number; defense: number; initiative: number } {
  if (raceId === 'aetheri') return { attack: 0, defense: 3, initiative: 3 }
  if (raceId === 'varkhul') return { attack: 4, defense: 0, initiative: 4 }
  return { attack: 0, defense: 0, initiative: 0 }
}
