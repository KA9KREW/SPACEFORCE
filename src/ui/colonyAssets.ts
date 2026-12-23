import { ASSETS } from '../data'
import { publicUrl } from './publicUrl'

const COLONY_BIOMES = ASSETS.colonyBiomes as Record<string, string>
const COLONY_SPRITES = ASSETS.colonySprites as Record<string, string>
const ARMIES = ASSETS.armies as Record<string, string>
const CUTSCENES = ASSETS.cutscenes as Record<string, string>

export function colonyBiomeUrl(biome: string | undefined): string {
  const key = (biome ?? 'terran').toLowerCase()
  return publicUrl(COLONY_BIOMES[key] ?? COLONY_BIOMES.terran ?? 'assets/colony/biomes/terran.webp')
}

export function colonySpriteUrl(id: string): string {
  return publicUrl(COLONY_SPRITES[id] ?? `assets/colony/sprites/${id}.webp`)
}

export function armySpriteUrl(id: string): string {
  const key = id === 'custom' ? 'terran' : id
  return publicUrl(ARMIES[key] ?? ARMIES.terran ?? 'assets/armies/terran-marine.webp')
}

export function cutsceneUrl(id: 'gnnStudio' | 'councilChamber' | 'endingVictory' | 'endingDefeat'): string {
  return publicUrl(CUTSCENES[id] ?? `assets/cutscenes/${id}.webp`)
}
