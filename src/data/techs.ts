export type TechField = 'computers' | 'construction' | 'force' | 'planetology' | 'propulsion' | 'weapons'

export type TechEffects = {
  accuracy?: number
  ecm?: number
  armor?: number
  shipCost?: number
  industry?: number
  popGrowth?: number
  fuel?: number
  speed?: number
  bombard?: number
  research?: number
  plagueResist?: number
  terraform?: number
}

export type TechDef = {
  id: string
  name: string
  field: TechField
  tier: number
  cost: number
  requires: string[]
  desc: string
  effects?: TechEffects
}

export const TECH_FIELDS: { id: TechField; name: string; blurb: string }[] = [
  { id: 'computers', name: 'Computers', blurb: 'Targeting, ECM, and research lattices.' },
  { id: 'construction', name: 'Construction', blurb: 'Hulls, armor, factories, and ship cost.' },
  { id: 'force', name: 'Force Fields', blurb: 'Ship shields and planetary barriers.' },
  { id: 'planetology', name: 'Planetology', blurb: 'Biomes, terraforming, growth, and plague cure.' },
  { id: 'propulsion', name: 'Propulsion', blurb: 'Warp speed and fuel range.' },
  { id: 'weapons', name: 'Weapons', blurb: 'Beams, missiles, and orbital fire.' },
]

export const TECHS: TechDef[] = [
  { id: 'researchNet', name: 'Research Network', field: 'computers', tier: 1, cost: 40, requires: [], desc: 'Unlocks Research Labs.', effects: { research: 0.08 } },
  { id: 'battleComp', name: 'Battle Computers', field: 'computers', tier: 2, cost: 70, requires: ['researchNet'], desc: 'Fire-control suites raise hit chance.', effects: { accuracy: 0.1 } },
  { id: 'ecm1', name: 'ECM Suite', field: 'computers', tier: 3, cost: 100, requires: ['battleComp'], desc: 'Jammers spoil incoming targeting.', effects: { ecm: 0.1 } },
  { id: 'targeting2', name: 'Neural Targeting', field: 'computers', tier: 4, cost: 140, requires: ['ecm1'], desc: 'Predictive locks tighten every volley.', effects: { accuracy: 0.12 } },
  { id: 'ecm2', name: 'Wideband ECM', field: 'computers', tier: 5, cost: 180, requires: ['targeting2'], desc: 'Fleet-wide noise floors collapse enemy accuracy.', effects: { ecm: 0.12 } },

  { id: 'engineering', name: 'Engineering', field: 'construction', tier: 1, cost: 35, requires: [], desc: 'Unlocks Automated Factories.', effects: { industry: 0.05 } },
  { id: 'reinforcedHull', name: 'Reinforced Hull', field: 'construction', tier: 2, cost: 80, requires: ['engineering'], desc: 'Unlocks Cruisers and thicker armor.', effects: { armor: 0.12 } },
  { id: 'roboticFactory', name: 'Robotic Controls', field: 'construction', tier: 3, cost: 110, requires: ['reinforcedHull'], desc: 'Unlocks Robotic Factories and cheaper hulls.', effects: { industry: 0.12, shipCost: 0.08 } },
  { id: 'capitalHull', name: 'Capital Hull', field: 'construction', tier: 4, cost: 155, requires: ['roboticFactory'], desc: 'Unlocks Battleship hulls.', effects: { armor: 0.1 } },
  { id: 'duralloy', name: 'Duralloy Armor', field: 'construction', tier: 5, cost: 200, requires: ['capitalHull'], desc: 'Layered plate raises HP and cuts yard cost.', effects: { armor: 0.18, shipCost: 0.1 } },

  { id: 'deflectors', name: 'Deflector Fields', field: 'force', tier: 1, cost: 40, requires: [], desc: 'Unlocks Deflector I ship shields.' },
  { id: 'shields2', name: 'Deflector II', field: 'force', tier: 2, cost: 80, requires: ['deflectors'], desc: 'Unlocks heavier ship shields.' },
  { id: 'planetaryShield', name: 'Planetary Barrier', field: 'force', tier: 3, cost: 115, requires: ['shields2'], desc: 'Unlocks Planetary Defense Shields.' },
  { id: 'shields3', name: 'Deflector III', field: 'force', tier: 4, cost: 155, requires: ['planetaryShield'], desc: 'Unlocks capital-grade shield bubbles.' },
  { id: 'classXShield', name: 'Class X Barrier', field: 'force', tier: 5, cost: 205, requires: ['shields3'], desc: 'Unlocks the strongest fleet shields.' },

  { id: 'hydroponics', name: 'Hydroponics', field: 'planetology', tier: 1, cost: 35, requires: [], desc: 'Unlocks Hydroponic Farms.', effects: { popGrowth: 0.08 } },
  { id: 'controlledEnv', name: 'Controlled Environment', field: 'planetology', tier: 2, cost: 75, requires: ['hydroponics'], desc: 'Colonize Barren and Toxic worlds.', effects: { popGrowth: 0.06 } },
  { id: 'terraforming', name: 'Terraforming', field: 'planetology', tier: 3, cost: 110, requires: ['controlledEnv'], desc: 'Raise a colony world toward Terran norms.', effects: { terraform: 1 } },
  { id: 'soilEnrich', name: 'Ecological Restoration', field: 'planetology', tier: 4, cost: 145, requires: ['terraforming'], desc: 'Faster growth and stronger plague resistance.', effects: { popGrowth: 0.14, plagueResist: 0.5 } },
  { id: 'hostileEnv', name: 'Hostile Environment', field: 'planetology', tier: 5, cost: 190, requires: ['soilEnrich'], desc: 'Colonize Radiated and Inferno worlds.', effects: { terraform: 1, popGrowth: 0.08 } },

  { id: 'ionDrive', name: 'Ion Drive', field: 'propulsion', tier: 1, cost: 50, requires: [], desc: 'Unlocks Ion Drive: faster fleets, longer range.', effects: { fuel: 4, speed: 0.1 } },
  { id: 'warpCoil', name: 'Warp Coils', field: 'propulsion', tier: 2, cost: 85, requires: ['ionDrive'], desc: 'Unlocks Warp Coil drives.', effects: { fuel: 6, speed: 0.12 } },
  { id: 'hyperdrive', name: 'Hyperdrive', field: 'propulsion', tier: 3, cost: 125, requires: ['warpCoil'], desc: 'Unlocks Hyperdrive cruise.', effects: { fuel: 8, speed: 0.14 } },
  { id: 'deepRange', name: 'Deep Range Drive', field: 'propulsion', tier: 4, cost: 165, requires: ['hyperdrive'], desc: 'Unlocks Deep Range tanks and coils.', effects: { fuel: 10, speed: 0.12 } },
  { id: 'interphase', name: 'Interphased Drive', field: 'propulsion', tier: 5, cost: 210, requires: ['deepRange'], desc: 'Unlocks the fastest strategic drive.', effects: { fuel: 12, speed: 0.16 } },

  { id: 'missiles', name: 'Missile Rack', field: 'weapons', tier: 1, cost: 40, requires: [], desc: 'Unlocks missile weapons and Missile Bases.', effects: { bombard: 0.1 } },
  { id: 'plasma', name: 'Plasma Cannon', field: 'weapons', tier: 2, cost: 80, requires: ['missiles'], desc: 'Unlocks plasma batteries.', effects: { bombard: 0.12 } },
  { id: 'gauss', name: 'Gauss Cannon', field: 'weapons', tier: 3, cost: 115, requires: ['plasma'], desc: 'Unlocks kinetic Gauss batteries.', effects: { bombard: 0.1 } },
  { id: 'neutron', name: 'Neutron Blaster', field: 'weapons', tier: 4, cost: 155, requires: ['gauss'], desc: 'Unlocks neutron beams and heavier bombardment.', effects: { bombard: 0.16 } },
  { id: 'disruptor', name: 'Disruptor Beam', field: 'weapons', tier: 5, cost: 205, requires: ['neutron'], desc: 'Unlocks disruptor beams that chew hulls.', effects: { bombard: 0.2 } },

  { id: 'ancientRelic', name: 'Ancient Relic Codex', field: 'computers', tier: 6, cost: 0, requires: [], desc: 'Vault relic: targeting, research, and armor surge.', effects: { accuracy: 0.1, research: 0.2, armor: 0.1 } },
]

export const TECH_BY_ID: Record<string, TechDef> = Object.fromEntries(TECHS.map((t) => [t.id, t]))

export const STARTING_TECHS = ['engineering', 'hydroponics', 'researchNet', 'missiles', 'deflectors']

export const RELIC_TECH_ID = 'ancientRelic'
