import type { RaceId } from './races'

export const PERSONALITIES = ['xenophobic', 'ruthless', 'aggressive', 'erratic', 'honorable', 'pacifist'] as const
export type Personality = (typeof PERSONALITIES)[number]

export const OBJECTIVES = ['expansionist', 'militarist', 'technologist', 'diplomat', 'industrialist', 'ecologist'] as const
export type Objective = (typeof OBJECTIVES)[number]

export const TREATIES = ['none', 'nap', 'alliance', 'peace', 'war'] as const
export type TreatyKind = (typeof TREATIES)[number]

export const SPY_MISSIONS = ['hide', 'espionage', 'sabotage'] as const
export type SpyMission = (typeof SPY_MISSIONS)[number]

export const PERSONALITY_MOD: Record<Personality, number> = {
  pacifist: 20,
  honorable: 10,
  erratic: 0,
  aggressive: -10,
  ruthless: -30,
  xenophobic: -50,
}

export const PERSONALITY_LABEL: Record<Personality, string> = {
  xenophobic: 'Xenophobic',
  ruthless: 'Ruthless',
  aggressive: 'Aggressive',
  erratic: 'Erratic',
  honorable: 'Honorable',
  pacifist: 'Pacifist',
}

export const OBJECTIVE_LABEL: Record<Objective, string> = {
  expansionist: 'Expansionist',
  militarist: 'Militarist',
  technologist: 'Technologist',
  diplomat: 'Diplomat',
  industrialist: 'Industrialist',
  ecologist: 'Ecologist',
}

export const TREATY_LABEL: Record<TreatyKind, string> = {
  none: 'No Treaty',
  nap: 'Non-Aggression',
  alliance: 'Alliance',
  peace: 'Peace Treaty',
  war: 'War',
}

export const RELATIONS_LEVELS: { name: string; min: number; max: number }[] = [
  { name: 'Harmony', min: 91, max: 100 },
  { name: 'Unity', min: 79, max: 90 },
  { name: 'Friendly', min: 67, max: 78 },
  { name: 'Peaceful', min: 55, max: 66 },
  { name: 'Affable', min: 43, max: 54 },
  { name: 'Calm', min: 31, max: 42 },
  { name: 'Amiable', min: 19, max: 30 },
  { name: 'Relaxed', min: 7, max: 18 },
  { name: 'Neutral', min: -6, max: 6 },
  { name: 'Unease', min: -18, max: -7 },
  { name: 'Wary', min: -30, max: -19 },
  { name: 'Restless', min: -42, max: -31 },
  { name: 'Tense', min: -54, max: -43 },
  { name: 'Troubled', min: -66, max: -55 },
  { name: 'Discord', min: -78, max: -67 },
  { name: 'Hate', min: -90, max: -79 },
  { name: 'Feud', min: -100, max: -91 },
]

/** Table 11-3 starting Diplomacy Points, mapped onto SpaceForce races. */
export const STARTING_DP: Record<RaceId, Record<RaceId, number>> = {
  aetheri: { aetheri: 0, ursari: 0, nyxari: -7, terran: 7, kithari: -7, ferrum: 0, varkhul: -31, lumen: 0, saurian: -7, lithari: 0 },
  ursari: { aetheri: 0, ursari: 0, nyxari: -7, terran: 7, kithari: -7, ferrum: 0, varkhul: -7, lumen: 0, saurian: -7, lithari: 7 },
  nyxari: { aetheri: -7, ursari: -7, nyxari: 0, terran: -7, kithari: -7, ferrum: -7, varkhul: -7, lumen: -7, saurian: -7, lithari: -7 },
  terran: { aetheri: 7, ursari: 7, nyxari: -7, terran: 0, kithari: 7, ferrum: 7, varkhul: 7, lumen: 7, saurian: 7, lithari: 7 },
  kithari: { aetheri: -7, ursari: -7, nyxari: -7, terran: 7, kithari: 0, ferrum: 0, varkhul: -7, lumen: 0, saurian: 0, lithari: 0 },
  ferrum: { aetheri: 0, ursari: 0, nyxari: -7, terran: 7, kithari: 0, ferrum: 0, varkhul: -7, lumen: 0, saurian: -7, lithari: 0 },
  varkhul: { aetheri: -31, ursari: -7, nyxari: -7, terran: 7, kithari: -7, ferrum: -7, varkhul: 0, lumen: 0, saurian: -7, lithari: 0 },
  lumen: { aetheri: 0, ursari: 0, nyxari: -7, terran: 7, kithari: 0, ferrum: 0, varkhul: 0, lumen: 0, saurian: 0, lithari: 0 },
  saurian: { aetheri: -7, ursari: -7, nyxari: -7, terran: 7, kithari: 0, ferrum: -7, varkhul: -7, lumen: 0, saurian: 0, lithari: 0 },
  lithari: { aetheri: 0, ursari: 7, nyxari: -7, terran: 7, kithari: 0, ferrum: 0, varkhul: 0, lumen: 0, saurian: 0, lithari: 0 },
}

/**
 * 1oom `game_num_tbl_trait1` / `trait2`, mapped onto SpaceForce races.
 * Each leader rolls one of 10 personality slots and 12 objective slots.
 */
export const RACE_PERSONALITY_TABLE: Record<RaceId, readonly Personality[]> = {
  terran: ['honorable', 'honorable', 'honorable', 'honorable', 'honorable', 'honorable', 'honorable', 'pacifist', 'pacifist', 'erratic'],
  varkhul: ['ruthless', 'ruthless', 'ruthless', 'ruthless', 'ruthless', 'ruthless', 'ruthless', 'aggressive', 'aggressive', 'xenophobic'],
  lithari: ['xenophobic', 'xenophobic', 'xenophobic', 'xenophobic', 'xenophobic', 'xenophobic', 'xenophobic', 'aggressive', 'aggressive', 'erratic'],
  saurian: ['aggressive', 'aggressive', 'aggressive', 'aggressive', 'aggressive', 'aggressive', 'aggressive', 'erratic', 'erratic', 'ruthless'],
  lumen: ['pacifist', 'pacifist', 'pacifist', 'pacifist', 'pacifist', 'pacifist', 'pacifist', 'honorable', 'erratic', 'erratic'],
  aetheri: ['honorable', 'honorable', 'honorable', 'honorable', 'honorable', 'honorable', 'honorable', 'pacifist', 'pacifist', 'erratic'],
  kithari: ['xenophobic', 'xenophobic', 'xenophobic', 'xenophobic', 'xenophobic', 'xenophobic', 'xenophobic', 'aggressive', 'aggressive', 'ruthless'],
  ursari: ['aggressive', 'aggressive', 'aggressive', 'aggressive', 'aggressive', 'aggressive', 'aggressive', 'erratic', 'erratic', 'ruthless'],
  ferrum: ['erratic', 'erratic', 'erratic', 'erratic', 'erratic', 'erratic', 'erratic', 'aggressive', 'aggressive', 'xenophobic'],
  nyxari: ['aggressive', 'aggressive', 'aggressive', 'aggressive', 'aggressive', 'aggressive', 'aggressive', 'ruthless', 'ruthless', 'xenophobic'],
}

export const RACE_OBJECTIVE_TABLE: Record<RaceId, readonly Objective[]> = {
  terran: ['diplomat', 'diplomat', 'diplomat', 'diplomat', 'militarist', 'expansionist', 'technologist', 'industrialist', 'industrialist', 'diplomat', 'technologist', 'ecologist'],
  varkhul: ['diplomat', 'militarist', 'militarist', 'militarist', 'militarist', 'technologist', 'expansionist', 'expansionist', 'technologist', 'technologist', 'industrialist', 'ecologist'],
  lithari: ['diplomat', 'militarist', 'expansionist', 'expansionist', 'expansionist', 'expansionist', 'technologist', 'technologist', 'technologist', 'industrialist', 'industrialist', 'ecologist'],
  saurian: ['diplomat', 'technologist', 'militarist', 'ecologist', 'ecologist', 'technologist', 'industrialist', 'expansionist', 'expansionist', 'expansionist', 'expansionist', 'expansionist'],
  lumen: ['diplomat', 'diplomat', 'technologist', 'militarist', 'expansionist', 'technologist', 'technologist', 'technologist', 'technologist', 'industrialist', 'industrialist', 'ecologist'],
  aetheri: ['diplomat', 'militarist', 'militarist', 'militarist', 'expansionist', 'expansionist', 'expansionist', 'technologist', 'industrialist', 'expansionist', 'technologist', 'ecologist'],
  kithari: ['diplomat', 'militarist', 'militarist', 'expansionist', 'expansionist', 'technologist', 'technologist', 'industrialist', 'ecologist', 'ecologist', 'ecologist', 'ecologist'],
  ursari: ['diplomat', 'ecologist', 'ecologist', 'ecologist', 'ecologist', 'expansionist', 'expansionist', 'technologist', 'technologist', 'technologist', 'industrialist', 'ecologist'],
  ferrum: ['diplomat', 'militarist', 'expansionist', 'expansionist', 'technologist', 'technologist', 'technologist', 'industrialist', 'industrialist', 'industrialist', 'industrialist', 'ecologist'],
  nyxari: ['diplomat', 'diplomat', 'technologist', 'technologist', 'militarist', 'expansionist', 'diplomat', 'technologist', 'technologist', 'industrialist', 'industrialist', 'ecologist'],
}

export const RACE_PERSONALITY_WEIGHTS: Record<RaceId, Partial<Record<Personality, number>>> = {
  aetheri: { honorable: 3, pacifist: 3, erratic: 1, aggressive: 1 },
  ursari: { honorable: 3, aggressive: 3, pacifist: 1, ruthless: 1 },
  nyxari: { xenophobic: 3, ruthless: 3, erratic: 2, aggressive: 1 },
  terran: { honorable: 3, pacifist: 2, erratic: 2, aggressive: 1 },
  kithari: { xenophobic: 3, ruthless: 2, aggressive: 2, honorable: 1 },
  ferrum: { ruthless: 3, aggressive: 2, honorable: 1, erratic: 1 },
  varkhul: { aggressive: 4, ruthless: 3, xenophobic: 1, erratic: 1 },
  lumen: { pacifist: 3, honorable: 3, erratic: 1 },
  saurian: { aggressive: 3, honorable: 2, ruthless: 1, erratic: 1 },
  lithari: { xenophobic: 3, erratic: 3, ruthless: 2, pacifist: 1 },
}

export const ANCIENT_HOME_NAME = 'Aethelgard'
export const GUARDIAN_ID = 'guardian'

export const GUARDIAN_HP: Record<string, number> = {
  simple: 6000,
  easy: 7000,
  average: 8000,
  hard: 9000,
  impossible: 10000,
}

export const GUARDIAN_DEFENSE: Record<string, number> = {
  simple: 5,
  easy: 6,
  average: 7,
  hard: 8,
  impossible: 9,
}

export const GNN_EVENT_CHANCE: Record<string, number> = {
  simple: 0.01,
  easy: 0.0125,
  average: 0.015,
  hard: 0.0175,
  impossible: 0.02,
}

export const GNN_EVENTS = [
  'plague',
  'mineralRich',
  'mineralPoor',
  'comet',
  'monster',
  'rebellion',
  'boom',
  'councilWarn',
] as const
export type GnnEventKind = (typeof GNN_EVENTS)[number]

export function relationsName(dp: number): string {
  const clamped = Math.max(-100, Math.min(100, Math.round(dp)))
  return RELATIONS_LEVELS.find((level) => clamped >= level.min && clamped <= level.max)?.name ?? 'Neutral'
}

export function startingDp(a: RaceId, b: RaceId): number {
  return STARTING_DP[a]?.[b] ?? 0
}
