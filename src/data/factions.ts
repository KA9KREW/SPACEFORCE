export type FactionId =
  | 'terran'
  | 'aetheri'
  | 'ferrum'
  | 'kith'
  | 'varkhul'
  | 'lumen'
  | 'custom'

export type SpeciesPortraitId = FactionId

export type FactionDef = {
  id: FactionId
  name: string
  shortName: string
  archetype: string
  color: string
  accent: string
  lore: string
  traits: string[]
  portraitId: SpeciesPortraitId
  bonuses: {
    growth: number
    industry: number
    research: number
    combat: number
    diplomacy: number
    food: number
  }
}

export const SPECIES_PORTRAIT_IDS: SpeciesPortraitId[] = [
  'terran',
  'aetheri',
  'ferrum',
  'kith',
  'varkhul',
  'lumen',
  'custom',
]

export const FACTIONS: FactionDef[] = [
  {
    id: 'terran',
    name: 'Terran Coalition',
    shortName: 'Terran',
    archetype: 'Diplomatic / Adaptable',
    color: '#3aa0ff',
    accent: '#9ad4ff',
    lore: 'A coalition of Earth nations that reached the stars through treaties, modular fleets, and stubborn optimism. They field no single genius, only the habit of surviving everyone else.',
    traits: ['Flexible sliders', 'Balanced economy', 'Reliable diplomacy'],
    portraitId: 'terran',
    bonuses: { growth: 1.05, industry: 1.0, research: 1.05, combat: 1.0, diplomacy: 1.2, food: 1.05 },
  },
  {
    id: 'aetheri',
    name: 'Aetheri Synod',
    shortName: 'Aetheri',
    archetype: 'Tech Savants',
    color: '#b388ff',
    accent: '#e0c8ff',
    lore: 'Quiet observatory-cities orbit pale stars. The Synod treats physics as liturgy and considers a finished theorem more valuable than a conquered world.',
    traits: ['+Research', 'Fragile hulls', 'Early labs'],
    portraitId: 'aetheri',
    bonuses: { growth: 0.95, industry: 0.9, research: 1.35, combat: 0.9, diplomacy: 1.0, food: 1.0 },
  },
  {
    id: 'ferrum',
    name: 'Ferrum Combine',
    shortName: 'Ferrum',
    archetype: 'Cybernetic Industrialists',
    color: '#ff9a3c',
    accent: '#ffd0a0',
    lore: 'Half foundry, half senate. Combine minds are grafted into factory-cathedrals that never sleep, and their fleets smell of hot slag and machine oil.',
    traits: ['+Industry', 'Heavy hulls', 'Slow growth'],
    portraitId: 'ferrum',
    bonuses: { growth: 0.9, industry: 1.35, research: 0.95, combat: 1.05, diplomacy: 0.85, food: 0.95 },
  },
  {
    id: 'kith',
    name: 'Kith Brood',
    shortName: 'Kith',
    archetype: 'Swarm Breeders',
    color: '#5dff8a',
    accent: '#c8ffd8',
    lore: 'A chorus of nested hives. The Brood measures victory in living tonnage: worlds become nurseries, and empty systems become invitations.',
    traits: ['+Growth', 'Cheap hulls', 'Weak research'],
    portraitId: 'kith',
    bonuses: { growth: 1.4, industry: 1.05, research: 0.8, combat: 0.95, diplomacy: 0.8, food: 1.25 },
  },
  {
    id: 'varkhul',
    name: 'Varkhul Dominion',
    shortName: 'Varkhul',
    archetype: 'Apex Warriors',
    color: '#ff4d5a',
    accent: '#ffb0b6',
    lore: 'Honor is a targeting solution. The Dominion raises captains the way other empires raise grain, and their war chants travel farther than their treaties.',
    traits: ['+Combat', 'Boarding zeal', 'Poor eco'],
    portraitId: 'varkhul',
    bonuses: { growth: 1.0, industry: 1.0, research: 0.9, combat: 1.35, diplomacy: 0.7, food: 0.95 },
  },
  {
    id: 'lumen',
    name: 'Lumen Lattice',
    shortName: 'Lumen',
    archetype: 'Crystalline Silicon',
    color: '#7ef0ff',
    accent: '#d8fbff',
    lore: 'Living mineral choirs that grow rather than manufacture. Their ships ring like struck glass, and their colonies glitter in hard vacuum.',
    traits: ['Hardy worlds', 'Slow breed', 'Crystal armor'],
    portraitId: 'lumen',
    bonuses: { growth: 0.85, industry: 1.1, research: 1.15, combat: 1.1, diplomacy: 0.9, food: 0.8 },
  },
]

export const CUSTOM_FACTION: FactionDef = {
  id: 'custom',
  name: 'Custom Compact',
  shortName: 'Custom',
  archetype: 'Point-Buy Compact',
  color: '#f4c56a',
  accent: '#ffe2a8',
  lore: 'A player-forged compact. Traits, colors, and a chosen name decide how this empire meets the stars.',
  traits: ['Custom traits', 'Named empire', 'Chosen colors'],
  portraitId: 'custom',
  bonuses: { growth: 1, industry: 1, research: 1, combat: 1, diplomacy: 1, food: 1 },
}

export const FACTION_BY_ID: Record<FactionId, FactionDef> = {
  ...(Object.fromEntries(FACTIONS.map((f) => [f.id, f])) as Record<Exclude<FactionId, 'custom'>, FactionDef>),
  custom: CUSTOM_FACTION,
}

export const REMNANT_EMPIRE_ID = 'remnant'
export const REMNANT_COLOR = '#c9a227'

export function isSpeciesPortraitId(value: string | undefined | null): value is SpeciesPortraitId {
  return Boolean(value && (SPECIES_PORTRAIT_IDS as string[]).includes(value))
}

export function speciesPortraitPath(portraitId: SpeciesPortraitId): string {
  return `assets/portraits/species/${portraitId}.webp`
}

export function factionPortraitId(factionId: string | undefined, chosen?: string | null): SpeciesPortraitId {
  if (isSpeciesPortraitId(chosen)) return chosen
  if (isSpeciesPortraitId(factionId)) return factionId
  return 'custom'
}

export function factionPortraitPath(factionId: string | undefined, chosen?: string | null): string {
  return speciesPortraitPath(factionPortraitId(factionId, chosen))
}
