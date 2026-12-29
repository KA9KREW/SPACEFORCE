import { TECH_BY_ID, techEffectLineFor, type TechDef } from '../data'
import { fieldDisplayName } from './eventCards'

export function knownLibraryTechs(knownIds: string[]): TechDef[] {
  return knownIds
    .map((id) => TECH_BY_ID[id])
    .filter((tech): tech is TechDef => Boolean(tech))
    .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name))
}

export function libraryMatches(tech: TechDef, query: string): boolean {
  const needle = query.trim().toLowerCase()
  if (!needle) return true
  const hay = [tech.name, fieldDisplayName(tech.field), tech.desc, tech.tip ?? '', techEffectLineFor(tech), String(tech.level)]
    .join(' ')
    .toLowerCase()
  return hay.includes(needle)
}
