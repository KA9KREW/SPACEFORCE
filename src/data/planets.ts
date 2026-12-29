export const ENVIRONMENTS = [
  'radiated',
  'toxic',
  'inferno',
  'dead',
  'tundra',
  'barren',
  'minimal',
  'desert',
  'steppe',
  'arid',
  'ocean',
  'jungle',
  'terran',
] as const

export type EnvironmentId = (typeof ENVIRONMENTS)[number]

export type EnvironmentDef = {
  id: EnvironmentId
  name: string
  letter: string
  hostile: boolean
  color: string
  atmosphere: string
  map: string
  minPop: number
  maxPop: number
}

export const ENVIRONMENT_DEFS: Record<EnvironmentId, EnvironmentDef> = {
  radiated: { id: 'radiated', name: 'Radiated', letter: 'R', hostile: true, color: '#b85cff', atmosphere: '#e0a0ff', map: 'desert', minPop: 10, maxPop: 40 },
  toxic: { id: 'toxic', name: 'Toxic', letter: 'X', hostile: true, color: '#7aa03a', atmosphere: '#c6e36a', map: 'toxic', minPop: 10, maxPop: 40 },
  inferno: { id: 'inferno', name: 'Inferno', letter: 'I', hostile: true, color: '#c43b1d', atmosphere: '#ff8a4a', map: 'volcanic', minPop: 10, maxPop: 40 },
  dead: { id: 'dead', name: 'Dead', letter: 'D', hostile: true, color: '#8a8178', atmosphere: '#b0aaa4', map: 'barren', minPop: 20, maxPop: 50 },
  tundra: { id: 'tundra', name: 'Tundra', letter: 'U', hostile: true, color: '#8fb4c9', atmosphere: '#d7eef8', map: 'tundra', minPop: 20, maxPop: 50 },
  barren: { id: 'barren', name: 'Barren', letter: 'B', hostile: true, color: '#8a8178', atmosphere: '#b0aaa4', map: 'barren', minPop: 30, maxPop: 50 },
  minimal: { id: 'minimal', name: 'Minimal', letter: 'M', hostile: false, color: '#a09070', atmosphere: '#d0c4a8', map: 'desert', minPop: 30, maxPop: 50 },
  desert: { id: 'desert', name: 'Desert', letter: 'E', hostile: false, color: '#c4924a', atmosphere: '#e8c48a', map: 'desert', minPop: 35, maxPop: 50 },
  steppe: { id: 'steppe', name: 'Steppe', letter: 'S', hostile: false, color: '#b8a05a', atmosphere: '#e0d090', map: 'arid', minPop: 45, maxPop: 60 },
  arid: { id: 'arid', name: 'Arid', letter: 'A', hostile: false, color: '#c4924a', atmosphere: '#e8c48a', map: 'arid', minPop: 55, maxPop: 70 },
  ocean: { id: 'ocean', name: 'Ocean', letter: 'O', hostile: false, color: '#1d6fa8', atmosphere: '#8ad4ff', map: 'ocean', minPop: 65, maxPop: 80 },
  jungle: { id: 'jungle', name: 'Jungle', letter: 'J', hostile: false, color: '#2f8f4a', atmosphere: '#8ad4a0', map: 'terran', minPop: 75, maxPop: 90 },
  terran: { id: 'terran', name: 'Terran', letter: 'T', hostile: false, color: '#3d8f5a', atmosphere: '#7ec8ff', map: 'terran', minPop: 85, maxPop: 100 },
}

export const SPECIALS = ['none', 'ultraPoor', 'poor', 'rich', 'ultraRich', 'artifacts'] as const
export type SpecialId = (typeof SPECIALS)[number]

export const SPECIAL_LABEL: Record<SpecialId, string> = {
  none: '',
  ultraPoor: 'Ultra Poor',
  poor: 'Poor',
  rich: 'Rich',
  ultraRich: 'Ultra Rich',
  artifacts: 'Artifacts',
}

export function industryMultiplier(special: SpecialId): number {
  if (special === 'ultraRich') return 3
  if (special === 'rich') return 2
  if (special === 'poor') return 0.5
  if (special === 'ultraPoor') return 1 / 3
  return 1
}

export function researchMultiplier(special: SpecialId): number {
  return special === 'artifacts' ? 2 : 1
}

export const STAR_COLORS = ['red', 'green', 'yellow', 'blue', 'white', 'neutron'] as const
export type StarColor = (typeof STAR_COLORS)[number]

export const STAR_COLOR_HEX: Record<StarColor, string> = {
  red: '#ff6a4a',
  green: '#7dff8a',
  yellow: '#ffe08a',
  blue: '#9bbcff',
  white: '#f4f7ff',
  neutron: '#d0b0ff',
}

export const GALAXY_SIZES = {
  small: { stars: 24, width: 36, height: 28, label: 'Small' },
  medium: { stars: 48, width: 48, height: 36, label: 'Medium' },
  large: { stars: 70, width: 60, height: 44, label: 'Large' },
  huge: { stars: 108, width: 74, height: 54, label: 'Huge' },
} as const

export type GalaxySize = keyof typeof GALAXY_SIZES

/** Max AI opponents by galaxy size. Huge can field all 10 races (player + 9 AI). */
export const MAX_OPPONENTS: Record<GalaxySize, number> = {
  small: 5,
  medium: 7,
  large: 8,
  huge: 9,
}

export function maxOpponentsFor(size: GalaxySize): number {
  return MAX_OPPONENTS[size]
}

export function clampOpponents(size: GalaxySize, opponents: number): number {
  const n = Number.isFinite(opponents) ? Math.floor(opponents) : 1
  return Math.max(1, Math.min(maxOpponentsFor(size), n))
}

export const DIFFICULTIES = ['simple', 'easy', 'average', 'hard', 'impossible'] as const
export type Difficulty = (typeof DIFFICULTIES)[number]

/** 1oom `game_update_production`: Simple 1.0, Easy 0.8, Average 1.25, Hard 1.5, Impossible 2.0. */
export const DIFFICULTY_AI_BONUS: Record<Difficulty, number> = {
  simple: 1,
  easy: 0.8,
  average: 1.25,
  hard: 1.5,
  impossible: 2,
}

export const DIFFICULTY_INDEX: Record<Difficulty, number> = {
  simple: 0,
  easy: 1,
  average: 2,
  hard: 3,
  impossible: 4,
}
