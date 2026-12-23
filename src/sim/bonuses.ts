import { BIOME_DEFS, TECH_BY_ID, type BiomeId, type TechEffects } from '../data'
import type { Empire } from './types'

export type EmpireMods = Required<TechEffects>

const ZERO: EmpireMods = {
  accuracy: 0,
  ecm: 0,
  armor: 0,
  shipCost: 0,
  industry: 0,
  popGrowth: 0,
  fuel: 0,
  speed: 0,
  bombard: 0,
  research: 0,
  plagueResist: 0,
  terraform: 0,
}

export function empireMods(empire: Empire): EmpireMods {
  const mods = { ...ZERO }
  for (const id of empire.techs) {
    const effects = TECH_BY_ID[id]?.effects
    if (!effects) continue
    mods.accuracy += effects.accuracy ?? 0
    mods.ecm += effects.ecm ?? 0
    mods.armor += effects.armor ?? 0
    mods.shipCost += effects.shipCost ?? 0
    mods.industry += effects.industry ?? 0
    mods.popGrowth += effects.popGrowth ?? 0
    mods.fuel += effects.fuel ?? 0
    mods.speed += effects.speed ?? 0
    mods.bombard += effects.bombard ?? 0
    mods.research += effects.research ?? 0
    mods.plagueResist += effects.plagueResist ?? 0
    mods.terraform += effects.terraform ?? 0
  }
  return mods
}

export function colonizeEnvTier(empire: Empire): number {
  if (empire.techs.includes('hostileEnv')) return 2
  if (empire.techs.includes('controlledEnv')) return 1
  return 0
}

export function canColonizeBiome(empire: Empire, biome: BiomeId): boolean {
  const def = BIOME_DEFS[biome]
  if (!def.colonizable) return false
  return def.envTier <= colonizeEnvTier(empire)
}

export function biomeLockReason(empire: Empire, biome: BiomeId): string | null {
  const def = BIOME_DEFS[biome]
  if (!def.colonizable) return 'Gas giants cannot be colonized'
  if (def.envTier <= colonizeEnvTier(empire)) return null
  if (def.envTier === 1) return 'Requires Controlled Environment'
  return 'Requires Hostile Environment'
}
