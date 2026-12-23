import {
  factionPortraitId,
  leaderPortraitPath,
  type SpeciesPortraitId,
} from '../data'
import type { Empire } from '../sim'

export function speciesPortraitUrl(portraitId: SpeciesPortraitId | string): string {
  const id = factionPortraitId(portraitId, portraitId)
  return `${import.meta.env.BASE_URL}assets/portraits/species/${id}.webp`
}

export function leaderPortraitUrl(leaderId: string, portraitPath?: string): string {
  const path = portraitPath ?? leaderPortraitPath(leaderId)
  return `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`
}

export function empirePortraitUrl(empire: Pick<Empire, 'factionId' | 'portraitId'>): string {
  return speciesPortraitUrl(factionPortraitId(empire.factionId, empire.portraitId))
}

export function empirePortraitId(empire: Pick<Empire, 'factionId' | 'portraitId'>): SpeciesPortraitId {
  return factionPortraitId(empire.factionId, empire.portraitId)
}

export type DiploMood = 'allied' | 'neutral' | 'war'

export function diploMood(rel: number, war: boolean): DiploMood {
  if (war) return 'war'
  if (rel >= 10) return 'allied'
  return 'neutral'
}
