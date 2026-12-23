export type TechField =
  | 'computers'
  | 'construction'
  | 'force'
  | 'planetology'
  | 'propulsion'
  | 'weapons'

export type TechDef = {
  id: string
  name: string
  field: TechField
  tier: number
  cost: number
  requires: string[]
  desc: string
}

export const TECH_FIELDS: { id: TechField; name: string; blurb: string }[] = [
  { id: 'computers', name: 'Computers', blurb: 'Targeting, ECM, and research networks.' },
  { id: 'construction', name: 'Construction', blurb: 'Hulls, armor, factories, and cheaper yards.' },
  { id: 'force', name: 'Force Fields', blurb: 'Ship shields and planetary defense screens.' },
  { id: 'planetology', name: 'Planetology', blurb: 'Colonization, terraforming, growth, and plague care.' },
  { id: 'propulsion', name: 'Propulsion', blurb: 'Fuel range and warp cruise speed.' },
  { id: 'weapons', name: 'Weapons', blurb: 'Beams, missiles, and orbital bombardment.' },
]

export const TECHS: TechDef[] = [
  { id: 'battleScanner', name: 'Battle Scanner', field: 'computers', tier: 1, cost: 40, requires: [], desc: '+8% beam and missile accuracy.' },
  { id: 'researchNet', name: 'Research Network', field: 'computers', tier: 2, cost: 70, requires: ['battleScanner'], desc: 'Unlocks Research Labs and +10% research.' },
  { id: 'ecmSuite', name: 'ECM Suite', field: 'computers', tier: 3, cost: 110, requires: ['researchNet'], desc: 'Enemy shots suffer electronic countermeasures.' },
  { id: 'tacticalCore', name: 'Tactical Core', field: 'computers', tier: 4, cost: 160, requires: ['ecmSuite'], desc: '+12% accuracy and longer weapon lock.' },
  { id: 'cloakField', name: 'Cloaking Field', field: 'computers', tier: 3, cost: 110, requires: ['researchNet'], desc: 'Unlocks Cloaking Devices for first-strike stealth.' },
  { id: 'oracleArray', name: 'Oracle Array', field: 'computers', tier: 5, cost: 220, requires: ['tacticalCore'], desc: 'Deep ECM, +accuracy, and a research spike.' },

  { id: 'engineering', name: 'Engineering', field: 'construction', tier: 1, cost: 40, requires: [], desc: 'Unlocks Automated Factories.' },
  { id: 'battlePods', name: 'Battle Pods', field: 'construction', tier: 2, cost: 85, requires: ['engineering'], desc: 'Unlocks Battle Pods that add weapon space.' },
  { id: 'reinforcedHull', name: 'Reinforced Hull', field: 'construction', tier: 2, cost: 85, requires: ['engineering'], desc: 'Unlocks Cruisers, Star Bases, and +armor.' },
  { id: 'autoRepair', name: 'Automated Repair', field: 'construction', tier: 3, cost: 125, requires: ['reinforcedHull'], desc: 'Unlocks Automated Repair Units for combat hull regen.' },
  { id: 'roboticWorks', name: 'Robotic Works', field: 'construction', tier: 3, cost: 125, requires: ['reinforcedHull'], desc: 'Unlocks Robotic Factories and +industry.' },
  { id: 'capitalHull', name: 'Capital Hull', field: 'construction', tier: 4, cost: 175, requires: ['roboticWorks'], desc: 'Unlocks Battleships, Neutronium armor, and cheaper hulls.' },
  { id: 'adamantAlloys', name: 'Adamant Alloys', field: 'construction', tier: 5, cost: 230, requires: ['capitalHull'], desc: 'Unlocks Adamantium armor and a further ship-cost cut.' },
  { id: 'titanHull', name: 'Titan Hull', field: 'construction', tier: 5, cost: 240, requires: ['capitalHull'], desc: 'Unlocks Titan hulls with massive internal space.' },
  { id: 'doomStar', name: 'Doom Star', field: 'construction', tier: 6, cost: 320, requires: ['titanHull', 'adamantAlloys'], desc: 'Unlocks the colossal Doom Star battle-station hull.' },

  { id: 'deflectorField', name: 'Deflector Field', field: 'force', tier: 1, cost: 45, requires: [], desc: 'Improves shield recharge and unlocks focused deflector doctrine.' },
  { id: 'tractorBeam', name: 'Tractor Beam', field: 'force', tier: 2, cost: 90, requires: ['deflectorField'], desc: 'Unlocks Tractor Beams that slow enemy hulls.' },
  { id: 'shields2', name: 'Deflector II', field: 'force', tier: 2, cost: 90, requires: ['deflectorField'], desc: 'Unlocks heavier Deflector II shields.' },
  { id: 'planetaryBarrier', name: 'Planetary Barrier', field: 'force', tier: 3, cost: 130, requires: ['shields2'], desc: 'Unlocks planetary defense shields.' },
  { id: 'shields3', name: 'Deflector III', field: 'force', tier: 4, cost: 180, requires: ['planetaryBarrier'], desc: 'Unlocks capital-grade Deflector III shields.' },
  { id: 'citadelField', name: 'Citadel Field', field: 'force', tier: 5, cost: 240, requires: ['shields3'], desc: 'Fortress screens for ships and colonies.' },

  { id: 'hydroponics', name: 'Hydroponics', field: 'planetology', tier: 1, cost: 40, requires: [], desc: 'Unlocks Hydroponic Farms and faster growth.' },
  { id: 'controlledBiosphere', name: 'Controlled Biosphere', field: 'planetology', tier: 2, cost: 80, requires: ['hydroponics'], desc: 'Colonize Barren and Toxic worlds.' },
  { id: 'terraforming', name: 'Terraforming', field: 'planetology', tier: 3, cost: 120, requires: ['controlledBiosphere'], desc: 'Improve a colony biome one habitability step.' },
  { id: 'gravityControl', name: 'Gravity Control', field: 'planetology', tier: 3, cost: 120, requires: ['controlledBiosphere'], desc: 'Unlocks Gravity Generators that negate Low-G and Heavy-G penalties.' },
  { id: 'ecoRestoration', name: 'Eco Restoration', field: 'planetology', tier: 4, cost: 170, requires: ['terraforming'], desc: 'Colonize Radiated worlds, cure plagues, +growth.' },
  { id: 'gaiaMandate', name: 'Gaia Mandate', field: 'planetology', tier: 5, cost: 230, requires: ['ecoRestoration'], desc: 'Colonize Inferno worlds and raise max population.' },

  { id: 'ionDrive', name: 'Ion Drive', field: 'propulsion', tier: 1, cost: 50, requires: [], desc: 'Unlocks Ion Drive: longer range and faster cruise.' },
  { id: 'warpSails', name: 'Warp Sails', field: 'propulsion', tier: 2, cost: 90, requires: ['ionDrive'], desc: 'Unlocks Warp Drive with deeper fuel tanks.' },
  { id: 'hyperlaneDrive', name: 'Hyperlane Drive', field: 'propulsion', tier: 3, cost: 135, requires: ['warpSails'], desc: 'Faster strategic movement across the map.' },
  { id: 'subspaceDrive', name: 'Subspace Drive', field: 'propulsion', tier: 4, cost: 185, requires: ['hyperlaneDrive'], desc: 'Long-range jump cruise and high fleet speed.' },
  { id: 'jumpCorridor', name: 'Jump Corridor', field: 'propulsion', tier: 5, cost: 240, requires: ['subspaceDrive'], desc: 'Maximum fuel range and warp velocity.' },

  { id: 'missiles', name: 'Missile Rack', field: 'weapons', tier: 1, cost: 45, requires: [], desc: 'Unlocks missile weapons and Missile Bases.' },
  { id: 'plasma', name: 'Plasma Cannon', field: 'weapons', tier: 2, cost: 90, requires: ['missiles'], desc: 'Unlocks plasma batteries.' },
  { id: 'fusionLance', name: 'Fusion Lance', field: 'weapons', tier: 3, cost: 135, requires: ['plasma'], desc: 'Unlocks fusion beam lances and stronger bombardment.' },
  { id: 'antimatterTorp', name: 'Antimatter Torpedo', field: 'weapons', tier: 4, cost: 185, requires: ['fusionLance'], desc: 'Unlocks antimatter torpedoes.' },
  { id: 'stellarBombard', name: 'Stellar Bombard', field: 'weapons', tier: 5, cost: 240, requires: ['antimatterTorp'], desc: 'Unlocks nova batteries and heavy orbital strikes.' },
  { id: 'massDriver', name: 'Mass Driver', field: 'weapons', tier: 2, cost: 90, requires: ['missiles'], desc: 'Unlocks kinetic gauss batteries.' },
  { id: 'fighterBay', name: 'Fighter Bay', field: 'weapons', tier: 3, cost: 135, requires: ['plasma'], desc: 'Unlocks carrier fighter wings and planetary interceptors.' },
  { id: 'phasor', name: 'Phasor', field: 'weapons', tier: 4, cost: 185, requires: ['fusionLance'], desc: 'Unlocks graviton-disruptor phasor beams.' },
  { id: 'stellarConverter', name: 'Stellar Converter', field: 'weapons', tier: 6, cost: 340, requires: ['stellarBombard', 'doomStar'], desc: 'Unlocks the Stellar Converter. Doom Stars and Titans can reduce a world to an asteroid belt.' },
]

export const TECH_BY_ID: Record<string, TechDef> = Object.fromEntries(TECHS.map((t) => [t.id, t]))

export const STARTING_TECHS = ['engineering', 'hydroponics', 'battleScanner', 'missiles']

export const ANCIENT_RELIC_TECH = 'ancientRelic'

export const ANCIENT_RELIC: TechDef = {
  id: ANCIENT_RELIC_TECH,
  name: 'Aether Reliquary',
  field: 'computers',
  tier: 5,
  cost: 0,
  requires: [],
  desc: 'Ancient vault science: +25% research and a combat computer bonus.',
}

export function techsInField(field: TechField): TechDef[] {
  return TECHS.filter((tech) => tech.field === field).sort((a, b) => a.tier - b.tier)
}
