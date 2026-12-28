export const HULLS = ['small', 'medium', 'large', 'huge', 'colony'] as const
export type HullId = (typeof HULLS)[number]

export type HullDef = {
  id: HullId
  name: string
  space: number
  baseCost: number
  model: string
}

export const HULL_DEFS: Record<HullId, HullDef> = {
  small: { id: 'small', name: 'Small', space: 40, baseCost: 6, model: 'scout' },
  medium: { id: 'medium', name: 'Medium', space: 120, baseCost: 18, model: 'destroyer' },
  large: { id: 'large', name: 'Large', space: 350, baseCost: 50, model: 'cruiser' },
  huge: { id: 'huge', name: 'Huge', space: 1200, baseCost: 160, model: 'battleship' },
  colony: { id: 'colony', name: 'Colony Ship', space: 80, baseCost: 500, model: 'colony' },
}

export type ShipDesign = {
  id: string
  name: string
  hull: HullId
  computer: number
  shield: number
  ecm: number
  armor: number
  engine: number
  maneuver: number
  specials: string[]
  weapons: { name: string; count: number }[]
  cost: number
  rangeBonus: number
  warp: number
}

export function startingDesigns(warp: number): ShipDesign[] {
  return [
    {
      id: 'scout',
      name: 'Scout',
      hull: 'small',
      computer: 0,
      shield: 0,
      ecm: 0,
      armor: 1,
      engine: warp,
      maneuver: 1,
      specials: ['Reserve Fuel Tanks'],
      weapons: [],
      cost: 75,
      rangeBonus: 3,
      warp,
    },
    {
      id: 'colony',
      name: 'Colony Ship',
      hull: 'colony',
      computer: 0,
      shield: 0,
      ecm: 0,
      armor: 1,
      engine: warp,
      maneuver: 1,
      specials: ['Colony Base'],
      weapons: [],
      cost: 500,
      rangeBonus: 0,
      warp,
    },
  ]
}

export const STARTING_FLEET: Record<string, number> = {
  scout: 2,
  colony: 1,
}

export const MISSILE_BASE_COST = 100
export const SHIP_MAINTENANCE_RATE = 0.02
export const BASE_MAINTENANCE_RATE = 0.02
