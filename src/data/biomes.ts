export const BIOMES = [
  'terran',
  'ocean',
  'arid',
  'tundra',
  'barren',
  'toxic',
  'radiated',
  'inferno',
  'gas',
  'asteroid',
] as const

export type BiomeId = (typeof BIOMES)[number]

export type PlanetKind = 'world' | 'gas' | 'belt'

export type BiomeDef = {
  id: BiomeId
  name: string
  color: string
  atmosphere: string
  habitability: number
  food: number
  colonizable: boolean
  colonizeTech: string | null
  terraformTo: BiomeId | null
}

export const GRAVITIES = ['low', 'normal', 'heavy'] as const
export type GravityId = (typeof GRAVITIES)[number]

export const GRAVITY_LABEL: Record<GravityId, string> = {
  low: 'Low-G',
  normal: 'Normal-G',
  heavy: 'Heavy-G',
}

export const BIOME_DEFS: Record<BiomeId, BiomeDef> = {
  terran: { id: 'terran', name: 'Terran', color: '#3d8f5a', atmosphere: '#7ec8ff', habitability: 1, food: 1.35, colonizable: true, colonizeTech: null, terraformTo: null },
  ocean: { id: 'ocean', name: 'Ocean', color: '#1d6fa8', atmosphere: '#8ad4ff', habitability: 0.9, food: 1.25, colonizable: true, colonizeTech: null, terraformTo: 'terran' },
  arid: { id: 'arid', name: 'Arid', color: '#c4924a', atmosphere: '#e8c48a', habitability: 0.75, food: 0.85, colonizable: true, colonizeTech: null, terraformTo: 'ocean' },
  tundra: { id: 'tundra', name: 'Tundra', color: '#8fb4c9', atmosphere: '#d7eef8', habitability: 0.7, food: 0.8, colonizable: true, colonizeTech: null, terraformTo: 'arid' },
  barren: { id: 'barren', name: 'Barren', color: '#8a8178', atmosphere: '#b0aaa4', habitability: 0.45, food: 0, colonizable: true, colonizeTech: 'controlledBiosphere', terraformTo: 'tundra' },
  toxic: { id: 'toxic', name: 'Toxic', color: '#7aa03a', atmosphere: '#c6e36a', habitability: 0.35, food: 0, colonizable: true, colonizeTech: 'controlledBiosphere', terraformTo: 'barren' },
  radiated: { id: 'radiated', name: 'Radiated', color: '#b85cff', atmosphere: '#e0a0ff', habitability: 0.3, food: 0, colonizable: true, colonizeTech: 'ecoRestoration', terraformTo: 'toxic' },
  inferno: { id: 'inferno', name: 'Inferno', color: '#c43b1d', atmosphere: '#ff8a4a', habitability: 0.2, food: 0.2, colonizable: true, colonizeTech: 'gaiaMandate', terraformTo: 'radiated' },
  gas: { id: 'gas', name: 'Gas Giant', color: '#d2a15a', atmosphere: '#f0d2a0', habitability: 0, food: 0, colonizable: false, colonizeTech: null, terraformTo: null },
  asteroid: { id: 'asteroid', name: 'Asteroid Belt', color: '#9a8b78', atmosphere: '#c8b8a0', habitability: 0, food: 0, colonizable: false, colonizeTech: null, terraformTo: null },
}

export const SPECIALS = [
  'none',
  'rich',
  'ultraRich',
  'poor',
  'ultraPoor',
  'artifacts',
  'gold',
  'gems',
] as const

export type SpecialId = (typeof SPECIALS)[number]

export type SpecialDef = {
  id: SpecialId
  name: string
  industry: number
  research: number
  credits: number
}

export const SPECIAL_DEFS: Record<SpecialId, SpecialDef> = {
  none: { id: 'none', name: 'None', industry: 1, research: 1, credits: 0 },
  rich: { id: 'rich', name: 'Rich', industry: 1.5, research: 1, credits: 0 },
  ultraRich: { id: 'ultraRich', name: 'Ultra Rich', industry: 2, research: 1, credits: 0 },
  poor: { id: 'poor', name: 'Poor', industry: 0.7, research: 1, credits: 0 },
  ultraPoor: { id: 'ultraPoor', name: 'Ultra Poor', industry: 0.45, research: 1, credits: 0 },
  artifacts: { id: 'artifacts', name: 'Ancient Artifacts', industry: 1, research: 1.6, credits: 0 },
  gold: { id: 'gold', name: 'Gold Deposits', industry: 1, research: 1, credits: 4 },
  gems: { id: 'gems', name: 'Gem Deposits', industry: 1, research: 1, credits: 6 },
}

export const PLANET_SIZES = ['tiny', 'small', 'medium', 'large', 'huge'] as const
export type PlanetSize = (typeof PLANET_SIZES)[number]

export const SIZE_MAX_POP: Record<PlanetSize, number> = {
  tiny: 4,
  small: 7,
  medium: 10,
  large: 14,
  huge: 18,
}

export const WORLD_BIOMES = BIOMES.filter((b) => b !== 'gas' && b !== 'asteroid')
