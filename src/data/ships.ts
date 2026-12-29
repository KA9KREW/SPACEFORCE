export const HULLS = ['small', 'medium', 'large', 'huge', 'colony'] as const
export type HullId = (typeof HULLS)[number]

export type HullDef = {
  id: HullId
  name: string
  space: number
  baseCost: number
  defense: number
  model: string
}

/** Table 9-1 at construction tech level 0. Colony uses the medium hull and the colony-ship mesh. */
export const HULL_DEFS: Record<HullId, HullDef> = {
  small: { id: 'small', name: 'Small', space: 40, baseCost: 6, defense: 2, model: 'scout' },
  medium: { id: 'medium', name: 'Medium', space: 200, baseCost: 36, defense: 1, model: 'destroyer' },
  large: { id: 'large', name: 'Large', space: 1000, baseCost: 200, defense: 0, model: 'cruiser' },
  huge: { id: 'huge', name: 'Huge', space: 5000, baseCost: 1200, defense: -1, model: 'battleship' },
  colony: { id: 'colony', name: 'Colony', space: 200, baseCost: 36, defense: 1, model: 'colony' },
}

export type WeaponMount = {
  id: string
  count: number
  heavy: boolean
}

export type ShipDesign = {
  id: string
  name: string
  hull: HullId
  computer: number
  shield: number
  ecm: number
  armor: string
  engine: number
  maneuver: number
  specials: string[]
  weapons: WeaponMount[]
  cost: number
  spaceUsed: number
  spaceTotal: number
  hp: number
  attack: number
  beamDef: number
  missileDef: number
  rangeBonus: number
  warp: number
  speed: number
  power: number
  powerMax: number
  legal: boolean
  /** Campaign turn the design was created. Used by classic AI scrap (1oom srd->year). */
  designedYear?: number
}

export const STARTING_FLEET: Record<string, number> = {
  scout: 2,
  colony: 1,
  fighter: 1,
}

export const MISSILE_BASE_COST = 100
export const SHIP_MAINTENANCE_RATE = 0.02
export const BASE_MAINTENANCE = 2

export const ARMOR_HITS: Record<string, Record<HullId, number>> = {
  titanium: { small: 3, medium: 18, large: 100, huge: 600, colony: 18 },
  duralloy: { small: 4, medium: 27, large: 150, huge: 900, colony: 27 },
  zortrium: { small: 6, medium: 36, large: 200, huge: 1200, colony: 36 },
  andrium: { small: 7, medium: 45, large: 250, huge: 1500, colony: 45 },
  tritanium: { small: 9, medium: 54, large: 300, huge: 1800, colony: 54 },
  adamantium: { small: 10, medium: 63, large: 350, huge: 2100, colony: 63 },
  neutronium: { small: 12, medium: 72, large: 400, huge: 2400, colony: 72 },
}

export const ARMOR_TABLE: Record<string, Record<HullId, { cost: number; size: number }>> = {
  titanium: {
    small: { cost: 0, size: 0 },
    medium: { cost: 0, size: 0 },
    large: { cost: 0, size: 0 },
    huge: { cost: 0, size: 0 },
    colony: { cost: 0, size: 0 },
  },
  duralloy: {
    small: { cost: 2, size: 2 },
    medium: { cost: 10, size: 10 },
    large: { cost: 60, size: 60 },
    huge: { cost: 300, size: 300 },
    colony: { cost: 10, size: 10 },
  },
  zortrium: {
    small: { cost: 4, size: 4 },
    medium: { cost: 20, size: 20 },
    large: { cost: 100, size: 100 },
    huge: { cost: 500, size: 500 },
    colony: { cost: 20, size: 20 },
  },
  andrium: {
    small: { cost: 6, size: 6 },
    medium: { cost: 30, size: 30 },
    large: { cost: 150, size: 150 },
    huge: { cost: 750, size: 750 },
    colony: { cost: 30, size: 30 },
  },
  tritanium: {
    small: { cost: 8, size: 8 },
    medium: { cost: 40, size: 40 },
    large: { cost: 200, size: 200 },
    huge: { cost: 1000, size: 1000 },
    colony: { cost: 40, size: 40 },
  },
  adamantium: {
    small: { cost: 10, size: 10 },
    medium: { cost: 50, size: 50 },
    large: { cost: 250, size: 250 },
    huge: { cost: 1250, size: 1250 },
    colony: { cost: 50, size: 50 },
  },
  neutronium: {
    small: { cost: 12, size: 12 },
    medium: { cost: 60, size: 60 },
    large: { cost: 300, size: 300 },
    huge: { cost: 1500, size: 1500 },
    colony: { cost: 60, size: 60 },
  },
}

/** Table 9-6. One engine; count is chosen to cover power draw. */
export const ENGINES: { warp: number; level: number; cost: number; size: number; power: number }[] = [
  { warp: 1, level: 1, cost: 2, size: 10, power: 10 },
  { warp: 2, level: 6, cost: 4, size: 18, power: 20 },
  { warp: 3, level: 12, cost: 6, size: 26, power: 30 },
  { warp: 4, level: 18, cost: 8, size: 33, power: 40 },
  { warp: 5, level: 24, cost: 10, size: 36, power: 50 },
  { warp: 6, level: 30, cost: 12, size: 40, power: 60 },
  { warp: 7, level: 36, cost: 14, size: 44, power: 70 },
  { warp: 8, level: 42, cost: 16, size: 47, power: 80 },
  { warp: 9, level: 48, cost: 18, size: 50, power: 90 },
]

/** Table 9-7. Power required for a maneuver class on each hull. */
export const MANEUVER_POWER: Record<HullId, number[]> = {
  small: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18],
  medium: [0, 15, 30, 45, 60, 75, 90, 105, 120, 135],
  large: [0, 100, 200, 300, 400, 500, 600, 700, 800, 900],
  huge: [0, 700, 1400, 2100, 2800, 3500, 4200, 4900, 5600, 6300],
  colony: [0, 15, 30, 45, 60, 75, 90, 105, 120, 135],
}

export const SPECIAL_STATS: Record<string, { cost: number; size: number; power: number; field: 'computers' | 'construction' | 'forceFields' | 'planetology' | 'propulsion' | 'weapons' }> = {
  'reserve-tanks': { cost: 20, size: 12, power: 0, field: 'construction' },
  'colony-standard': { cost: 460, size: 80, power: 0, field: 'planetology' },
  'colony-barren': { cost: 480, size: 84, power: 0, field: 'planetology' },
  'colony-tundra': { cost: 500, size: 88, power: 0, field: 'planetology' },
  'colony-dead': { cost: 520, size: 92, power: 0, field: 'planetology' },
  'colony-inferno': { cost: 540, size: 96, power: 0, field: 'planetology' },
  'colony-toxic': { cost: 560, size: 100, power: 0, field: 'planetology' },
  'colony-radiated': { cost: 580, size: 104, power: 0, field: 'planetology' },
  'battle-scanner': { cost: 20, size: 10, power: 4, field: 'computers' },
  repair: { cost: 30, size: 20, power: 6, field: 'construction' },
  'damage-control': { cost: 50, size: 30, power: 8, field: 'construction' },
  stabilizer: { cost: 24, size: 16, power: 8, field: 'propulsion' },
  nullifier: { cost: 40, size: 24, power: 12, field: 'propulsion' },
  'beam-focus': { cost: 28, size: 14, power: 8, field: 'propulsion' },
  repulsor: { cost: 22, size: 12, power: 6, field: 'forceFields' },
  cloak: { cost: 36, size: 18, power: 10, field: 'forceFields' },
  zyro: { cost: 30, size: 16, power: 8, field: 'forceFields' },
  lightning: { cost: 40, size: 20, power: 10, field: 'forceFields' },
  stasis: { cost: 34, size: 18, power: 10, field: 'forceFields' },
  'black-hole': { cost: 80, size: 40, power: 20, field: 'forceFields' },
  pulsar: { cost: 26, size: 14, power: 8, field: 'propulsion' },
  'ion-pulsar': { cost: 40, size: 20, power: 12, field: 'propulsion' },
  dissipator: { cost: 28, size: 14, power: 8, field: 'propulsion' },
  teleport: { cost: 50, size: 24, power: 14, field: 'propulsion' },
  interdictor: { cost: 20, size: 8, power: 4, field: 'propulsion' },
  'drop-beams': { cost: 24, size: 12, power: 6, field: 'propulsion' },
  displace: { cost: 44, size: 22, power: 12, field: 'propulsion' },
  interceptor: { cost: 18, size: 12, power: 4, field: 'weapons' },
  'ion-stream': { cost: 30, size: 16, power: 8, field: 'weapons' },
  'neutron-stream': { cost: 46, size: 22, power: 12, field: 'weapons' },
  atmosphere: { cost: 10, size: 0, power: 0, field: 'planetology' },
}

export const BASE_HP: Record<string, number> = {
  titanium: 50,
  duralloy: 75,
  zortrium: 100,
  andrium: 125,
  tritanium: 150,
  adamantium: 175,
  neutronium: 200,
}

export const TRANSPORT_HP: Record<string, number> = {
  titanium: 15,
  duralloy: 22,
  zortrium: 30,
  andrium: 37,
  tritanium: 45,
  adamantium: 52,
  neutronium: 60,
}
