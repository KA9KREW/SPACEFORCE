export type SpyMissionId = 'stealTech' | 'sabotage' | 'frameRival'
export type SpyMode = 'hide' | 'espionage' | 'sabotage'

export type SpyMissionDef = {
  id: SpyMissionId
  name: string
  desc: string
  baseChance: number
}

export type SpyModeDef = {
  id: SpyMode
  name: string
  desc: string
  baseChance: number
}

export const SPY_MISSIONS: SpyMissionDef[] = [
  {
    id: 'stealTech',
    name: 'Steal Tech',
    desc: 'Lift a rival blueprint your labs have not finished.',
    baseChance: 0.42,
  },
  {
    id: 'sabotage',
    name: 'Sabotage Industry/Defenses',
    desc: 'Wreck factories, missile racks, or a star base on a rival world.',
    baseChance: 0.48,
  },
  {
    id: 'frameRival',
    name: 'Frame Rival',
    desc: 'Plant evidence that turns two rival empires against each other.',
    baseChance: 0.38,
  },
]

export const SPY_MODES: SpyModeDef[] = [
  {
    id: 'hide',
    name: 'Hide',
    desc: 'Keep agents quiet. Low chance of exposure, no theft or sabotage.',
    baseChance: 0.08,
  },
  {
    id: 'espionage',
    name: 'Espionage',
    desc: 'Steal a technology your labs do not yet know.',
    baseChance: 0.42,
  },
  {
    id: 'sabotage',
    name: 'Sabotage',
    desc: 'Destroy a colony building or orbital defense.',
    baseChance: 0.48,
  },
]

export const SPY_MISSION_BY_ID: Record<SpyMissionId, SpyMissionDef> = Object.fromEntries(
  SPY_MISSIONS.map((m) => [m.id, m]),
) as Record<SpyMissionId, SpyMissionDef>

export const SPY_MODE_BY_ID: Record<SpyMode, SpyModeDef> = Object.fromEntries(
  SPY_MODES.map((m) => [m.id, m]),
) as Record<SpyMode, SpyModeDef>

export const COUNTERINTEL_MAX = 8
export const NETWORK_MAX = 8
export const SPY_HIRE_COST = 50
export const SPY_UPKEEP = 2
export const SPY_POOL_MAX = 24
export const SPY_DEFENSE_MAX = 12
export const SPY_ASSIGN_MAX = 8
export const GIFT_BC = 25
export const TRIBUTE_BC = 30

export function missionToMode(mission: string | undefined): SpyMode {
  if (mission === 'sabotage') return 'sabotage'
  if (mission === 'hide' || mission === 'frameRival') return 'hide'
  return 'espionage'
}

export function modeToMission(mode: SpyMode): SpyMissionId {
  if (mode === 'sabotage') return 'sabotage'
  if (mode === 'hide') return 'frameRival'
  return 'stealTech'
}
