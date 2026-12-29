import { ASSETS, type EnvironmentId } from '../data'

const COLONY_BIOMES = (ASSETS as { colonyBiomes?: Record<string, string> }).colonyBiomes ?? {}
const BIOMES = (ASSETS as { biomes?: Record<string, string> }).biomes ?? {}

/** Ground-invasion biome art, with every MOO1 environment mapped to the closest plate. */
export const LANDING_BACKDROP: Record<EnvironmentId, string> = {
  terran: COLONY_BIOMES.terran ?? 'assets/colony/biomes/terran.webp',
  jungle: COLONY_BIOMES.jungle ?? COLONY_BIOMES.terran ?? 'assets/colony/biomes/terran.webp',
  ocean: COLONY_BIOMES.ocean ?? 'assets/colony/biomes/ocean.webp',
  tundra: COLONY_BIOMES.tundra ?? 'assets/colony/biomes/tundra.webp',
  barren: COLONY_BIOMES.barren ?? 'assets/colony/biomes/barren.webp',
  dead: COLONY_BIOMES.dead ?? COLONY_BIOMES.barren ?? 'assets/colony/biomes/barren.webp',
  arid: COLONY_BIOMES.arid ?? 'assets/colony/biomes/arid.webp',
  steppe: COLONY_BIOMES.steppe ?? COLONY_BIOMES.arid ?? 'assets/colony/biomes/arid.webp',
  desert: COLONY_BIOMES.desert ?? 'assets/colony/biomes/desert.webp',
  minimal: COLONY_BIOMES.minimal ?? COLONY_BIOMES.desert ?? 'assets/colony/biomes/desert.webp',
  toxic: COLONY_BIOMES.toxic ?? 'assets/colony/biomes/toxic.webp',
  inferno: COLONY_BIOMES.inferno ?? 'assets/colony/biomes/volcanic.webp',
  radiated: COLONY_BIOMES.radiated ?? COLONY_BIOMES.barren ?? BIOMES.radiated ?? 'assets/colony/biomes/barren.webp',
}

export function landingBackdropPath(environment: EnvironmentId | string | undefined): string {
  if (environment && environment in LANDING_BACKDROP) return LANDING_BACKDROP[environment as EnvironmentId]
  return LANDING_BACKDROP.terran
}

export const MARINE_BY_RACE: Record<string, string> = {
  aetheri: 'assets/armies/aetheri-marine.webp',
  terran: 'assets/armies/terran-marine.webp',
  ferrum: 'assets/armies/ferrum-marine.webp',
  kithari: 'assets/armies/kith-marine.webp',
  kith: 'assets/armies/kith-marine.webp',
  lumen: 'assets/armies/lumen-marine.webp',
  varkhul: 'assets/armies/varkhul-marine.webp',
  ursari: 'assets/armies/ursari-marine.webp',
  nyxari: 'assets/armies/nyxari-marine.webp',
  saurian: 'assets/armies/saurian-marine.webp',
  lithari: 'assets/armies/lithari-marine.webp',
}

export function marineSpritePath(raceId: string | undefined): string {
  return MARINE_BY_RACE[raceId ?? ''] ?? 'assets/armies/terran-marine.webp'
}

export function racePlural(shortName: string): string {
  if (!shortName) return 'Colonists'
  if (/[si]$/i.test(shortName)) return shortName
  return `${shortName}s`
}
