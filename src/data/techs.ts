export type TechField = 'construction' | 'power' | 'propulsion' | 'weapons' | 'force' | 'computers' | 'biology'

export type TechDef = {
  id: string
  name: string
  field: TechField
  cost: number
  requires: string[]
  desc: string
}

export const TECHS: TechDef[] = [
  { id: 'engineering', name: 'Engineering', field: 'construction', cost: 40, requires: [], desc: 'Unlocks Automated Factories.' },
  { id: 'reinforcedHull', name: 'Reinforced Hull', field: 'construction', cost: 90, requires: ['engineering'], desc: 'Unlocks Cruiser hulls.' },
  { id: 'capitalHull', name: 'Capital Hull', field: 'construction', cost: 160, requires: ['reinforcedHull'], desc: 'Unlocks Battleship hulls.' },
  { id: 'fusion', name: 'Fusion Power', field: 'power', cost: 50, requires: [], desc: 'Stabilizes colony industry.' },
  { id: 'missiles', name: 'Missile Rack', field: 'weapons', cost: 45, requires: [], desc: 'Unlocks missile weapons and Missile Bases.' },
  { id: 'plasma', name: 'Plasma Cannon', field: 'weapons', cost: 120, requires: ['missiles'], desc: 'Unlocks plasma batteries.' },
  { id: 'shields2', name: 'Deflector II', field: 'force', cost: 80, requires: [], desc: 'Unlocks heavier shields.' },
  { id: 'ionDrive', name: 'Ion Drive', field: 'propulsion', cost: 70, requires: [], desc: 'Faster fleets and longer range.' },
  { id: 'researchNet', name: 'Research Network', field: 'computers', cost: 55, requires: [], desc: 'Unlocks Research Labs.' },
  { id: 'hydroponics', name: 'Hydroponics', field: 'biology', cost: 40, requires: [], desc: 'Unlocks Hydroponic Farms.' },
  { id: 'starbaseTech', name: 'Orbital Bastion', field: 'construction', cost: 100, requires: ['engineering'], desc: 'Unlocks Star Bases.' },
]

export const TECH_BY_ID: Record<string, TechDef> = Object.fromEntries(TECHS.map((t) => [t.id, t]))

export const STARTING_TECHS = ['engineering']
