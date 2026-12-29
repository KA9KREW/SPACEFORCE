const KEY = 'spaceforce-combat-auto-speed'

export type CombatAutoSpeed = 1 | 2 | 4

export function readCombatAutoSpeed(): CombatAutoSpeed {
  try {
    const raw = Number(localStorage.getItem(KEY))
    if (raw === 2 || raw === 4) return raw
    return 1
  } catch {
    return 1
  }
}

export function writeCombatAutoSpeed(speed: CombatAutoSpeed): void {
  try {
    localStorage.setItem(KEY, String(speed))
  } catch {
    // Ignore quota / private-mode failures; playback stays at 1x.
  }
}

export function combatAutoDelayMs(speed: CombatAutoSpeed): number {
  return Math.round(500 / speed)
}
