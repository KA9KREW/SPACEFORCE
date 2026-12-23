export type TraitId =
  | 'researchBoost'
  | 'industryBoost'
  | 'richHome'
  | 'creative'
  | 'growthBoost'
  | 'warlord'
  | 'charismatic'
  | 'subterranean'
  | 'spyMasters'
  | 'repulsive'
  | 'lowG'
  | 'poorHome'
  | 'uncreative'
  | 'slowBreed'
  | 'fragileIndustry'

export type TraitDef = {
  id: TraitId
  name: string
  cost: number
  desc: string
}

export const TRAIT_BUDGET = 10

export const TRAITS: TraitDef[] = [
  { id: 'researchBoost', name: '+25% Research', cost: 4, desc: 'Labs and the Tech slider yield a quarter more science.' },
  { id: 'industryBoost', name: '+1 Industry', cost: 3, desc: 'Every colonist works a heavier industrial shift.' },
  { id: 'richHome', name: 'Rich Homeworld', cost: 3, desc: 'The capital world starts with Rich mineral deposits.' },
  { id: 'creative', name: 'Creative', cost: 8, desc: 'Finishing a tech also grants the other techs of that field tier.' },
  { id: 'growthBoost', name: '+50% Growth', cost: 4, desc: 'Colonies fill habitable worlds faster.' },
  { id: 'warlord', name: 'Warlord Crews', cost: 3, desc: 'Ship weapons hit 20% harder in tactical combat.' },
  { id: 'charismatic', name: 'Charismatic', cost: 3, desc: 'Diplomacy starts warmer and treaties land easier.' },
  { id: 'subterranean', name: 'Subterranean', cost: 4, desc: 'Worlds hold more population under the crust.' },
  { id: 'spyMasters', name: 'Spy Masters', cost: 3, desc: 'Espionage networks start stronger and missions succeed more often.' },
  { id: 'repulsive', name: 'Repulsive', cost: -4, desc: 'Rival empires start colder and pacts are harder to sign.' },
  { id: 'lowG', name: 'Low-G', cost: -3, desc: 'Homeworld is Low-G. Normal-G and Heavy-G worlds suffer gravity penalties unless a Gravity Generator is built.' },
  { id: 'poorHome', name: 'Poor Homeworld', cost: -3, desc: 'The capital world starts with Poor mineral deposits.' },
  { id: 'uncreative', name: 'Uncreative', cost: -6, desc: 'Research costs more because the labs chase fewer breakthroughs.' },
  { id: 'slowBreed', name: 'Slow Breeders', cost: -3, desc: 'Population growth lags behind standard colonies.' },
  { id: 'fragileIndustry', name: 'Fragile Industry', cost: -3, desc: 'Factories produce less until later construction techs land.' },
]

export const TRAIT_BY_ID: Record<TraitId, TraitDef> = Object.fromEntries(
  TRAITS.map((t) => [t.id, t]),
) as Record<TraitId, TraitDef>

export const CUSTOM_COLORS = [
  '#3aa0ff',
  '#b388ff',
  '#ff9a3c',
  '#5dff8a',
  '#ff4d5a',
  '#7ef0ff',
  '#f4c56a',
  '#ff7ad9',
  '#9dffb0',
  '#c0c8ff',
]

export type RaceBonuses = {
  growth: number
  industry: number
  research: number
  combat: number
  diplomacy: number
  food: number
}

export function traitCost(ids: TraitId[]): number {
  return ids.reduce((sum, id) => sum + (TRAIT_BY_ID[id]?.cost ?? 0), 0)
}

export function bonusesFromTraits(ids: TraitId[]): RaceBonuses {
  const set = new Set(ids)
  return {
    growth: (set.has('growthBoost') ? 1.5 : 1) * (set.has('slowBreed') ? 0.7 : 1) * (set.has('lowG') ? 1.08 : 1),
    industry: (set.has('industryBoost') ? 1.25 : 1) * (set.has('fragileIndustry') ? 0.75 : 1),
    research: (set.has('researchBoost') ? 1.25 : 1) * (set.has('uncreative') ? 0.8 : 1),
    combat: set.has('warlord') ? 1.2 : 1,
    diplomacy: (set.has('charismatic') ? 1.25 : 1) * (set.has('repulsive') ? 0.7 : 1),
    food: 1,
  }
}

export function hasTrait(ids: readonly string[] | undefined, id: TraitId): boolean {
  return Boolean(ids?.includes(id))
}
