import { ASSETS } from '../data'
import { publicUrl } from './publicUrl'

const BIOME_BACKDROPS = ASSETS.biomes as Record<string, string>

export function biomeBackdropUrl(biome: string | undefined): string {
  const key = (biome ?? 'terran').toLowerCase()
  const path = BIOME_BACKDROPS[key] ?? BIOME_BACKDROPS.terran ?? 'assets/biomes/terran.webp'
  return publicUrl(path)
}

export function titleBackdropUrl(): string {
  return publicUrl(BIOME_BACKDROPS.title ?? 'assets/biomes/title-backdrop.webp')
}
