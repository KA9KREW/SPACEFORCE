import type { TechField } from './races'

export const TECH_FIELDS: { id: TechField; name: string }[] = [
  { id: 'computers', name: 'Computers' },
  { id: 'construction', name: 'Construction' },
  { id: 'forceFields', name: 'Force Fields' },
  { id: 'planetology', name: 'Planetology' },
  { id: 'propulsion', name: 'Propulsion' },
  { id: 'weapons', name: 'Weapons' },
]

export type TechState = {
  computers: number
  construction: number
  forceFields: number
  planetology: number
  propulsion: number
  weapons: number
  research: Record<TechField, number>
  known: string[]
}

export function startingTech(): TechState {
  return {
    computers: 1,
    construction: 10,
    forceFields: 1,
    planetology: 1,
    propulsion: 1,
    weapons: 1,
    research: {
      computers: 0,
      construction: 0,
      forceFields: 0,
      planetology: 0,
      propulsion: 0,
      weapons: 0,
    },
    known: ['Nuclear Engine', 'Titanium Armor', 'Mark I Computer'],
  }
}

export function researchCost(level: number): number {
  return Math.round(40 + level * level * 8)
}

export const STARTING_RANGE = 3
export const STARTING_WARP = 1
export const ROBOTIC_CONTROLS_START = 2
export const WASTE_CLEANUP_COST = 0.5
export const POP_PURCHASE_COST = 20
