import {
  TECH_BY_ID,
  TECH_FIELDS,
  techEffectLine,
  type RaceId,
  type TechEffect,
  type TechField,
  type TechNotice,
} from '../data'

export type EventCardKind = 'scientist' | 'spy' | 'conquered-tech'

export const GNN_ANCHOR_CARD = 'assets/portraits/cards/gnn-anchor.webp'

export function raceEventCard(raceId: RaceId, kind: EventCardKind): string {
  return `assets/portraits/cards/${raceId}-${kind}.webp`
}

export function fieldDisplayName(field: TechField): string {
  return TECH_FIELDS.find((item) => item.id === field)?.name ?? field
}

export function techEffectBlurb(effect: TechEffect): string {
  return techEffectLine(effect)
}

export function techNoticeBlurb(note: TechNotice): string {
  const tech = TECH_BY_ID[note.id]
  if (tech) {
    const effect = techEffectBlurb(tech.effect)
    if (effect) return effect
    if (tech.moo1 && tech.moo1 !== tech.name) return tech.moo1
    return `${fieldDisplayName(tech.field)} discovery.`
  }
  if (note.id.startsWith('advanced:')) {
    return `Advances ${fieldDisplayName(note.field)} research beyond the known tree.`
  }
  if (note.moo1 && note.moo1 !== note.name) return note.moo1
  return `${fieldDisplayName(note.field)} discovery.`
}
