import type { TechField } from './races'
import { STARTING_TECH_IDS } from './techCatalog'

export const TECH_FIELDS: { id: TechField; name: string }[] = [
  { id: 'computers', name: 'Computers' },
  { id: 'construction', name: 'Construction' },
  { id: 'forceFields', name: 'Force Fields' },
  { id: 'planetology', name: 'Planetology' },
  { id: 'propulsion', name: 'Propulsion' },
  { id: 'weapons', name: 'Weapons' },
]

export const TECH_FIELD_IDS: TechField[] = TECH_FIELDS.map((field) => field.id)

export type TechNotice = {
  id: string
  name: string
  field: TechField
  moo1: string
}

export type TechState = {
  known: string[]
  tree: string[]
  invested: Record<TechField, number>
  sliders: Record<TechField, number>
  locks: Record<TechField, boolean>
  project: Record<TechField, string | null>
  /** Research points pooled this turn, before the six-field split. */
  pending: number
}

export function emptyFieldRecord<T>(value: T): Record<TechField, T> {
  return {
    computers: value,
    construction: value,
    forceFields: value,
    planetology: value,
    propulsion: value,
    weapons: value,
  }
}

export function startingTech(): TechState {
  return {
    known: [...STARTING_TECH_IDS],
    tree: [],
    invested: emptyFieldRecord(0),
    sliders: { computers: 16, construction: 16, forceFields: 16, planetology: 16, propulsion: 18, weapons: 18 },
    locks: emptyFieldRecord(false),
    project: emptyFieldRecord<string | null>(null),
    pending: 0,
  }
}

export const STARTING_RANGE = 3
export const STARTING_WARP = 1
export const ROBOTIC_CONTROLS_START = 2
export const WASTE_CLEANUP_COST = 0.5
export const POP_PURCHASE_COST = 20

export const MAX_DESIGNS = 6
