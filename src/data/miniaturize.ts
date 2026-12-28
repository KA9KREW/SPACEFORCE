/** Table 10-2. Index is sector levels above the item's base level, capped at 50. */
export const SIZE_PCT: readonly number[] = [
  100, 97, 94, 92, 89, 87, 84, 82, 79, 77, 75, 73, 71, 69, 67, 65, 63, 61, 60, 58, 56, 55, 53, 52, 50, 49, 47, 46, 45,
  43, 42, 41, 40, 39, 38, 37, 36, 35, 34, 33, 32, 31, 30, 29, 28, 27, 27, 26, 25, 24, 24,
]

/** Cost, and weapon size, as a percent of the original. Levels 12–20 join the printed 47 (level 11) to 23 (level 21). */
export const COST_PCT: readonly number[] = [
  100, 93, 87, 81, 76, 71, 66, 62, 58, 54, 50, 47, 44, 42, 39, 37, 34, 32, 29, 27, 24, 23, 22, 20, 19, 18, 16, 15, 14,
  13, 13, 12, 11, 10, 9, 9, 8, 8, 7, 7, 6, 6, 5, 5, 5, 4, 4, 4, 4, 3, 3,
]

export function miniaturizationPercent(levelsAbove: number, weaponSize = false): number {
  const steps = Math.max(0, Math.min(50, Math.floor(levelsAbove)))
  const table = weaponSize ? COST_PCT : SIZE_PCT
  return table[steps] ?? 3
}

export function miniaturize(value: number, levelsAbove: number, weaponSize = false): number {
  if (value <= 0) return 0
  return Math.floor((value * miniaturizationPercent(levelsAbove, weaponSize)) / 100)
}
