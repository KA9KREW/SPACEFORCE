export type SpyMissionId = 'stealTech' | 'sabotage' | 'frameRival'

export type SpyMissionDef = {
  id: SpyMissionId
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

export const SPY_MISSION_BY_ID: Record<SpyMissionId, SpyMissionDef> = Object.fromEntries(
  SPY_MISSIONS.map((m) => [m.id, m]),
) as Record<SpyMissionId, SpyMissionDef>

export const COUNTERINTEL_MAX = 8
export const NETWORK_MAX = 8
