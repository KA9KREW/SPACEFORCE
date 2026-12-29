import type { TechField } from './races'
import { TECH_COPY } from './techCopy'
import { WEAPONS } from './weapons'

export type ArmorId = 'titanium' | 'duralloy' | 'zortrium' | 'andrium' | 'tritanium' | 'adamantium' | 'neutronium'

export type TechEffect =
  | { k: 'computer'; mark: number }
  | { k: 'ecm'; mark: number }
  | { k: 'robotic'; n: number }
  | { k: 'scanner'; range: number }
  | { k: 'comms' }
  | { k: 'oracle' }
  | { k: 'nullifier' }
  | { k: 'factory'; cost: number }
  | { k: 'waste'; rate: number }
  | { k: 'armor'; id: ArmorId; ground: number }
  | { k: 'ground'; bonus: number }
  | { k: 'repair'; pct: number }
  | { k: 'shield'; cls: number }
  | { k: 'pshield'; cls: number; cost: number }
  | { k: 'gshield'; bonus: number }
  | { k: 'eco'; per: number }
  | { k: 'terraform'; plus: number; cost: number }
  | { k: 'env'; env: 'barren' | 'tundra' | 'dead' | 'inferno' | 'toxic' | 'radiated' }
  | { k: 'enrich'; size: number; growth: number; cost: number }
  | { k: 'clone'; cost: number }
  | { k: 'bio'; pop: number }
  | { k: 'antidote'; pop: number }
  | { k: 'fuel'; range: number }
  | { k: 'engine'; warp: number }
  | { k: 'special'; id: string }
  | { k: 'weapon'; id: string }
  | { k: 'hand'; bonus: number }
  | { k: 'gate' }
  | { k: 'none' }

export type TechDef = {
  id: string
  field: TechField
  level: number
  name: string
  moo1: string
  /** Original in-universe description shown on discovery and in the Tech Library. */
  desc: string
  /** Optional strategic hint, written in original wording. */
  tip?: string
  effect: TechEffect
  /** Always offered at the start and excluded from the tech-level discovery count. */
  starter?: boolean
  /** Must appear on every empire's list (category is guaranteed, not this exact id). */
  guarantee?: 'planetShield' | 'robotic' | 'missile' | 'fuel'
}

const T = (
  id: string,
  field: TechField,
  level: number,
  name: string,
  moo1: string,
  effect: TechEffect,
  extra: Partial<TechDef> = {},
): TechDef => ({ id, field, level, name, moo1, desc: '', effect, ...extra })

export const TECH_CATALOG: TechDef[] = [
  T('scanner', 'computers', 1, 'Contact Array', 'Battle Scanner', { k: 'special', id: 'battle-scanner' }, { starter: true }),
  T('computer-1', 'computers', 1, 'Fire Control I', 'Battle Computer Mark I', { k: 'computer', mark: 1 }, { starter: true }),
  T('ecm-1', 'computers', 2, 'Decoy Net I', 'ECM Jammer Mark I', { k: 'ecm', mark: 1 }),
  T('scan-deep', 'computers', 4, 'Deep Array', 'Deep Space Scanner', { k: 'scanner', range: 5 }),
  T('computer-2', 'computers', 5, 'Fire Control II', 'Battle Computer Mark II', { k: 'computer', mark: 2 }),
  T('ecm-2', 'computers', 7, 'Decoy Net II', 'ECM Jammer Mark II', { k: 'ecm', mark: 2 }),
  T('robot-3', 'computers', 8, 'Robotic Lines III', 'Improved Robotic Controls III', { k: 'robotic', n: 3 }, { guarantee: 'robotic' }),
  T('computer-3', 'computers', 10, 'Fire Control III', 'Battle Computer Mark III', { k: 'computer', mark: 3 }),
  T('ecm-3', 'computers', 12, 'Decoy Net III', 'ECM Jammer Mark III', { k: 'ecm', mark: 3 }),
  T('scan-wide', 'computers', 13, 'Wide Array', 'Improved Space Scanner', { k: 'scanner', range: 7 }),
  T('computer-4', 'computers', 15, 'Fire Control IV', 'Battle Computer Mark IV', { k: 'computer', mark: 4 }),
  T('ecm-4', 'computers', 17, 'Decoy Net IV', 'ECM Jammer Mark IV', { k: 'ecm', mark: 4 }),
  T('robot-4', 'computers', 18, 'Robotic Lines IV', 'Improved Robotic Controls IV', { k: 'robotic', n: 4 }, { guarantee: 'robotic' }),
  T('computer-5', 'computers', 20, 'Fire Control V', 'Battle Computer Mark V', { k: 'computer', mark: 5 }),
  T('ecm-5', 'computers', 22, 'Decoy Net V', 'ECM Jammer Mark V', { k: 'ecm', mark: 5 }),
  T('scan-far', 'computers', 23, 'Far Array', 'Advanced Space Scanner', { k: 'scanner', range: 9 }),
  T('computer-6', 'computers', 25, 'Fire Control VI', 'Battle Computer Mark VI', { k: 'computer', mark: 6 }),
  T('ecm-6', 'computers', 27, 'Decoy Net VI', 'ECM Jammer Mark VI', { k: 'ecm', mark: 6 }),
  T('robot-5', 'computers', 28, 'Robotic Lines V', 'Improved Robotic Controls V', { k: 'robotic', n: 5 }, { guarantee: 'robotic' }),
  T('computer-7', 'computers', 30, 'Fire Control VII', 'Battle Computer Mark VII', { k: 'computer', mark: 7 }),
  T('ecm-7', 'computers', 32, 'Decoy Net VII', 'ECM Jammer Mark VII', { k: 'ecm', mark: 7 }),
  T('relay', 'computers', 34, 'Relay Link', 'Hyperspace Communications', { k: 'comms' }),
  T('computer-8', 'computers', 35, 'Fire Control VIII', 'Battle Computer Mark VIII', { k: 'computer', mark: 8 }),
  T('ecm-8', 'computers', 37, 'Decoy Net VIII', 'ECM Jammer Mark VIII', { k: 'ecm', mark: 8 }),
  T('robot-6', 'computers', 38, 'Robotic Lines VI', 'Improved Robotic Controls VI', { k: 'robotic', n: 6 }, { guarantee: 'robotic' }),
  T('computer-9', 'computers', 40, 'Fire Control IX', 'Battle Computer Mark IX', { k: 'computer', mark: 9 }),
  T('ecm-9', 'computers', 42, 'Decoy Net IX', 'ECM Jammer Mark IX', { k: 'ecm', mark: 9 }),
  T('computer-10', 'computers', 45, 'Fire Control X', 'Battle Computer Mark X', { k: 'computer', mark: 10 }),
  T('oracle', 'computers', 46, 'Oracle Lattice', 'Oracle Interface', { k: 'oracle' }),
  T('ecm-10', 'computers', 47, 'Decoy Net X', 'ECM Jammer Mark X', { k: 'ecm', mark: 10 }),
  T('robot-7', 'computers', 48, 'Robotic Lines VII', 'Improved Robotic Controls VII', { k: 'robotic', n: 7 }, { guarantee: 'robotic' }),
  T('nullifier', 'computers', 49, 'Logic Scrambler', 'Technology Nullifier', { k: 'nullifier' }),
  T('computer-11', 'computers', 50, 'Fire Control XI', 'Battle Computer Mark XI', { k: 'computer', mark: 11 }),

  T('reserve', 'construction', 1, 'Reserve Tanks', 'Reserve Fuel Tanks', { k: 'special', id: 'reserve-tanks' }, { starter: true }),
  T('factory-9', 'construction', 3, 'Foundry 9', 'Improved Industrial Tech 9', { k: 'factory', cost: 9 }),
  T('waste-80', 'construction', 5, 'Waste Cut 80', 'Reduced Industrial Waste 80%', { k: 'waste', rate: 0.8 }),
  T('factory-8', 'construction', 8, 'Foundry 8', 'Improved Industrial Tech 8', { k: 'factory', cost: 8 }),
  T('armor-duralloy', 'construction', 10, 'Plate II', 'Duralloy Armor', { k: 'armor', id: 'duralloy', ground: 5 }),
  T('suits', 'construction', 11, 'Combat Suits', 'Battle Suits', { k: 'ground', bonus: 10 }),
  T('factory-7', 'construction', 13, 'Foundry 7', 'Improved Industrial Tech 7', { k: 'factory', cost: 7 }),
  T('repair', 'construction', 14, 'Field Repair', 'Automated Repair System', { k: 'repair', pct: 0.15 }),
  T('waste-60', 'construction', 15, 'Waste Cut 60', 'Reduced Industrial Waste 60%', { k: 'waste', rate: 0.6 }),
  T('armor-zortrium', 'construction', 17, 'Plate III', 'Zortrium Armor', { k: 'armor', id: 'zortrium', ground: 10 }),
  T('factory-6', 'construction', 18, 'Foundry 6', 'Improved Industrial Tech 6', { k: 'factory', cost: 6 }),
  T('factory-5', 'construction', 23, 'Foundry 5', 'Improved Industrial Tech 5', { k: 'factory', cost: 5 }),
  T('exo', 'construction', 24, 'Exosuits', 'Armored Exoskeleton', { k: 'ground', bonus: 20 }),
  T('waste-40', 'construction', 25, 'Waste Cut 40', 'Reduced Industrial Waste 40%', { k: 'waste', rate: 0.4 }),
  T('armor-andrium', 'construction', 26, 'Plate IV', 'Andrium Armor', { k: 'armor', id: 'andrium', ground: 15 }),
  T('factory-4', 'construction', 28, 'Foundry 4', 'Improved Industrial Tech 4', { k: 'factory', cost: 4 }),
  T('factory-3', 'construction', 33, 'Foundry 3', 'Improved Industrial Tech 3', { k: 'factory', cost: 3 }),
  T('armor-tritanium', 'construction', 34, 'Plate V', 'Tritanium Armor', { k: 'armor', id: 'tritanium', ground: 20 }),
  T('waste-20', 'construction', 35, 'Waste Cut 20', 'Reduced Industrial Waste 20%', { k: 'waste', rate: 0.2 }),
  T('damage-control', 'construction', 36, 'Damage Control', 'Advanced Damage Control', { k: 'repair', pct: 0.3 }),
  T('factory-2', 'construction', 38, 'Foundry 2', 'Improved Industrial Tech 2', { k: 'factory', cost: 2 }),
  T('power-armor', 'construction', 40, 'Power Armor', 'Powered Armor', { k: 'ground', bonus: 30 }),
  T('armor-adamantium', 'construction', 42, 'Plate VI', 'Adamantium Armor', { k: 'armor', id: 'adamantium', ground: 25 }),
  T('waste-0', 'construction', 45, 'Clean Industry', 'Industrial Waste Elimination', { k: 'waste', rate: 0 }),
  T('armor-neutronium', 'construction', 50, 'Plate VII', 'Neutronium Armor', { k: 'armor', id: 'neutronium', ground: 30 }),

  T('shield-1', 'forceFields', 1, 'Barrier I', 'Class I Deflector Shields', { k: 'shield', cls: 1 }, { starter: true }),
  T('shield-2', 'forceFields', 4, 'Barrier II', 'Class II Deflector Shields', { k: 'shield', cls: 2 }),
  T('personal-shield', 'forceFields', 8, 'Personal Barrier', 'Personal Deflector Shield', { k: 'gshield', bonus: 10 }),
  T('shield-3', 'forceFields', 10, 'Barrier III', 'Class III Deflector Shields', { k: 'shield', cls: 3 }),
  T('planet-5', 'forceFields', 12, 'Colony Barrier V', 'Class V Planetary Shield', { k: 'pshield', cls: 5, cost: 500 }, { guarantee: 'planetShield' }),
  T('shield-4', 'forceFields', 14, 'Barrier IV', 'Class IV Deflector Shields', { k: 'shield', cls: 4 }),
  T('repulsor', 'forceFields', 16, 'Repulsor', 'Repulsor Beam', { k: 'special', id: 'repulsor' }),
  T('shield-5', 'forceFields', 20, 'Barrier V', 'Class V Deflector Shields', { k: 'shield', cls: 5 }),
  T('absorb-shield', 'forceFields', 21, 'Absorption Screen', 'Personal Absorption Shield', { k: 'gshield', bonus: 20 }),
  T('planet-10', 'forceFields', 22, 'Colony Barrier X', 'Class X Planetary Shield', { k: 'pshield', cls: 10, cost: 1000 }, { guarantee: 'planetShield' }),
  T('shield-6', 'forceFields', 24, 'Barrier VI', 'Class VI Deflector Shields', { k: 'shield', cls: 6 }),
  T('cloak', 'forceFields', 27, 'Cloak Field', 'Cloaking Device', { k: 'special', id: 'cloak' }),
  T('shield-7', 'forceFields', 30, 'Barrier VII', 'Class VII Deflector Shields', { k: 'shield', cls: 7 }),
  T('zyro', 'forceFields', 31, 'Zyro Screen', 'Zyro Shield', { k: 'special', id: 'zyro' }),
  T('planet-15', 'forceFields', 32, 'Colony Barrier XV', 'Class XV Planetary Shield', { k: 'pshield', cls: 15, cost: 1500 }, { guarantee: 'planetShield' }),
  T('shield-9', 'forceFields', 34, 'Barrier IX', 'Class IX Deflector Shields', { k: 'shield', cls: 9 }),
  T('stasis', 'forceFields', 37, 'Stasis Field', 'Stasis Field', { k: 'special', id: 'stasis' }),
  T('barrier-shield', 'forceFields', 38, 'Barrier Screen', 'Personal Barrier Shield', { k: 'gshield', bonus: 30 }),
  T('shield-11', 'forceFields', 40, 'Barrier XI', 'Class XI Deflector Shields', { k: 'shield', cls: 11 }),
  T('planet-20', 'forceFields', 42, 'Colony Barrier XX', 'Class XX Planetary Shield', { k: 'pshield', cls: 20, cost: 2000 }, { guarantee: 'planetShield' }),
  T('black-hole', 'forceFields', 43, 'Collapse Generator', 'Black Hole Generator', { k: 'special', id: 'black-hole' }),
  T('shield-13', 'forceFields', 44, 'Barrier XIII', 'Class XIII Deflector Shields', { k: 'shield', cls: 13 }),
  T('lightning', 'forceFields', 46, 'Lightning Screen', 'Lightning Shield', { k: 'special', id: 'lightning' }),
  T('shield-15', 'forceFields', 50, 'Barrier XV', 'Class XV Deflector Shields', { k: 'shield', cls: 15 }),

  T('eco-2', 'planetology', 1, 'Eco Cycle', 'Ecological Restoration', { k: 'eco', per: 2 }, { starter: true }),
  T('terra-10', 'planetology', 2, 'Terraforming +10', 'Improved Terraforming +10', { k: 'terraform', plus: 10, cost: 5 }),
  T('env-barren', 'planetology', 3, 'Barren Settlement', 'Controlled Barren Environment', { k: 'env', env: 'barren' }),
  T('eco-3', 'planetology', 5, 'Eco Cycle II', 'Improved Eco Restoration', { k: 'eco', per: 3 }),
  T('env-tundra', 'planetology', 6, 'Tundra Settlement', 'Controlled Tundra Environment', { k: 'env', env: 'tundra' }),
  T('terra-20', 'planetology', 8, 'Terraforming +20', 'Improved Terraforming +20', { k: 'terraform', plus: 20, cost: 5 }),
  T('env-dead', 'planetology', 9, 'Dead Settlement', 'Controlled Dead Environment', { k: 'env', env: 'dead' }),
  T('spores', 'planetology', 10, 'Spore Cloud', 'Death Spores', { k: 'bio', pop: 1 }),
  T('env-inferno', 'planetology', 12, 'Inferno Settlement', 'Controlled Inferno Environment', { k: 'env', env: 'inferno' }),
  T('eco-5', 'planetology', 13, 'Eco Cycle III', 'Enhanced Eco Restoration', { k: 'eco', per: 5 }),
  T('terra-30', 'planetology', 14, 'Terraforming +30', 'Improved Terraforming +30', { k: 'terraform', plus: 30, cost: 4 }),
  T('env-toxic', 'planetology', 15, 'Toxic Settlement', 'Controlled Toxic Environment', { k: 'env', env: 'toxic' }),
  T('soil', 'planetology', 16, 'Soil Enrichment', 'Soil Enrichment', { k: 'enrich', size: 0.25, growth: 1.5, cost: 150 }),
  T('antidote-1', 'planetology', 17, 'Toxin Screen', 'Bio Toxin Antidote', { k: 'antidote', pop: 1 }),
  T('env-radiated', 'planetology', 18, 'Radiated Settlement', 'Controlled Radiated Environment', { k: 'env', env: 'radiated' }),
  T('terra-40', 'planetology', 20, 'Terraforming +40', 'Improved Terraforming +40', { k: 'terraform', plus: 40, cost: 4 }),
  T('clone-10', 'planetology', 21, 'Cloning Vats', 'Cloning', { k: 'clone', cost: 10 }),
  T('atmosphere', 'planetology', 22, 'Atmosphere Shift', 'Atmospheric Terraforming', { k: 'special', id: 'atmosphere' }),
  T('eco-10', 'planetology', 24, 'Eco Cycle IV', 'Advanced Eco Restoration', { k: 'eco', per: 10 }),
  T('terra-50', 'planetology', 26, 'Terraforming +50', 'Improved Terraforming +50', { k: 'terraform', plus: 50, cost: 3 }),
  T('virus', 'planetology', 27, 'Blight Agent', 'Doom Virus', { k: 'bio', pop: 2 }),
  T('gaia', 'planetology', 30, 'Gaia Soil', 'Advanced Soil Enrichment', { k: 'enrich', size: 0.5, growth: 2, cost: 300 }),
  T('terra-60', 'planetology', 32, 'Terraforming +60', 'Improved Terraforming +60', { k: 'terraform', plus: 60, cost: 3 }),
  T('eco-20', 'planetology', 34, 'Eco Cycle V', 'Complete Eco Restoration', { k: 'eco', per: 20 }),
  T('antidote-2', 'planetology', 36, 'Universal Screen', 'Universal Antidote', { k: 'antidote', pop: 2 }),
  T('terra-80', 'planetology', 38, 'Terraforming +80', 'Improved Terraforming +80', { k: 'terraform', plus: 80, cost: 2 }),
  T('terminator', 'planetology', 40, 'Terminus Agent', 'Bio Terminator', { k: 'bio', pop: 3 }),
  T('clone-5', 'planetology', 42, 'Rapid Cloning', 'Advanced Cloning', { k: 'clone', cost: 5 }),
  T('terra-100', 'planetology', 44, 'Terraforming +100', 'Improved Terraforming +100', { k: 'terraform', plus: 100, cost: 2 }),
  T('terra-120', 'planetology', 50, 'Terraforming +120', 'Complete Terraforming', { k: 'terraform', plus: 120, cost: 2 }),

  T('engine-1', 'propulsion', 1, 'Retro Drive', 'Retro Engines (Warp 1)', { k: 'engine', warp: 1 }, { starter: true }),
  T('fuel-4', 'propulsion', 3, 'Range Cell 4', 'Hydrogen Fuel Cells (Range 4)', { k: 'fuel', range: 4 }, { guarantee: 'fuel' }),
  T('fuel-5', 'propulsion', 5, 'Range Cell 5', 'Deuterium Fuel Cells (Range 5)', { k: 'fuel', range: 5 }, { guarantee: 'fuel' }),
  T('engine-2', 'propulsion', 6, 'Nuclear Drive', 'Nuclear Engines (Warp 2)', { k: 'engine', warp: 2 }),
  T('fuel-6', 'propulsion', 9, 'Range Cell 6', 'Irridium Fuel Cells (Range 6)', { k: 'fuel', range: 6 }),
  T('stabilizer', 'propulsion', 10, 'Stabilizer', 'Inertial Stabilizer', { k: 'special', id: 'stabilizer' }),
  T('engine-3', 'propulsion', 12, 'Sub-Light Drive', 'Sub-Light Drives (Warp 3)', { k: 'engine', warp: 3 }),
  T('fuel-7', 'propulsion', 14, 'Range Cell 7', 'Dotomite Crystals (Range 7)', { k: 'fuel', range: 7 }),
  T('pulsar', 'propulsion', 16, 'Pulse Burst', 'Energy Pulsar', { k: 'special', id: 'pulsar' }),
  T('engine-4', 'propulsion', 18, 'Fusion Drive', 'Fusion Drives (Warp 4)', { k: 'engine', warp: 4 }),
  T('fuel-8', 'propulsion', 19, 'Range Cell 8', 'Uridium Fuel Cells (Range 8)', { k: 'fuel', range: 8 }),
  T('dissipator', 'propulsion', 20, 'Warp Breaker', 'Warp Dissipator', { k: 'special', id: 'dissipator' }),
  T('fuel-9', 'propulsion', 23, 'Range Cell 9', 'Reajax II Fuel Cells (Range 9)', { k: 'fuel', range: 9 }),
  T('engine-5', 'propulsion', 24, 'Impulse Drive', 'Impulse Drives (Warp 5)', { k: 'engine', warp: 5 }),
  T('gate', 'propulsion', 27, 'Star Gate', 'Intergalactic Star Gates', { k: 'gate' }),
  T('fuel-10', 'propulsion', 29, 'Range Cell 10', 'Trilithium Crystals (Range 10)', { k: 'fuel', range: 10 }),
  T('engine-6', 'propulsion', 30, 'Ion Drive', 'Ion Drives (Warp 6)', { k: 'engine', warp: 6 }),
  T('focus', 'propulsion', 34, 'Beam Focus', 'High Energy Focus', { k: 'special', id: 'beam-focus' }),
  T('engine-7', 'propulsion', 36, 'Antimatter Drive', 'Anti-Matter Drives (Warp 7)', { k: 'engine', warp: 7 }),
  T('teleport', 'propulsion', 38, 'Fold Jump', 'Sub-Space Teleporter', { k: 'special', id: 'teleport' }),
  T('ion-pulsar', 'propulsion', 40, 'Ion Burst', 'Ionic Pulsar', { k: 'special', id: 'ion-pulsar' }),
  T('fuel-inf', 'propulsion', 41, 'Unlimited Range', 'Thorium Cells', { k: 'fuel', range: 99 }),
  T('engine-8', 'propulsion', 42, 'Phased Drive', 'Inter-Phased Drives (Warp 8)', { k: 'engine', warp: 8 }),
  T('interdictor', 'propulsion', 43, 'Fold Anchor', 'Sub-Space Interdictor', { k: 'special', id: 'interdictor' }),
  T('drop', 'propulsion', 45, 'Drop Beams', 'Combat Transporters', { k: 'special', id: 'drop-beams' }),
  T('null-drive', 'propulsion', 46, 'Nullifier', 'Inertial Nullifier', { k: 'special', id: 'nullifier' }),
  T('engine-9', 'propulsion', 48, 'Hyper Drive', 'Hyper Drives (Warp 9)', { k: 'engine', warp: 9 }),
  T('displace', 'propulsion', 50, 'Phase Shift', 'Displacement Device', { k: 'special', id: 'displace' }),

  T('hand-laser', 'weapons', 2, 'Sidearm Laser', 'Hand Lasers', { k: 'hand', bonus: 5 }),
  T('hand-ion', 'weapons', 12, 'Ion Rifle', 'Ion Rifle', { k: 'hand', bonus: 10 }),
  T('hand-fusion', 'weapons', 24, 'Fusion Rifle', 'Fusion Rifle', { k: 'hand', bonus: 20 }),
  T('hand-phasor', 'weapons', 31, 'Hand Phasor', 'Hand Phasor', { k: 'hand', bonus: 25 }),
  T('hand-plasma', 'weapons', 42, 'Plasma Rifle', 'Plasma Rifle', { k: 'hand', bonus: 30 }),
  T('interceptor', 'weapons', 6, 'Interceptor Rocket', 'Anti-Missile Rockets', { k: 'special', id: 'interceptor' }),
  T('ion-stream', 'weapons', 21, 'Ion Stream', 'Ion Stream Projector', { k: 'special', id: 'ion-stream' }),
  T('neutron-stream', 'weapons', 47, 'Neutron Stream', 'Neutron Stream Projector', { k: 'special', id: 'neutron-stream' }),
]

for (const weapon of WEAPONS) {
  const guarantee = weapon.kind === 'missile' || weapon.kind === 'torpedo' ? 'missile' : undefined
  TECH_CATALOG.push(
    T(weapon.id, 'weapons', weapon.level, weapon.name, weapon.moo1, { k: 'weapon', id: weapon.id }, {
      starter: weapon.id === 'laser' || weapon.id === 'nuclear-missile' || weapon.id === 'nuclear-bomb',
      guarantee,
    }),
  )
}

for (const tech of TECH_CATALOG) {
  const copy = TECH_COPY[tech.id]
  tech.desc = copy?.desc ?? ''
  if (copy?.tip) tech.tip = copy.tip
}

export const TECH_BY_ID: Record<string, TechDef> = Object.fromEntries(TECH_CATALOG.map((tech) => [tech.id, tech]))

export const TECH_BY_NAME: Record<string, TechDef> = Object.fromEntries(TECH_CATALOG.map((tech) => [tech.name, tech]))

export const STARTING_TECH_IDS = TECH_CATALOG.filter((tech) => tech.starter).map((tech) => tech.id)

export function quintile(level: number): number {
  return Math.floor((Math.max(1, level) - 1) / 5)
}

export const DIFFICULTY_RESEARCH: Record<string, number> = {
  simple: 20,
  easy: 25,
  average: 30,
  hard: 35,
  impossible: 40,
}

/** 1oom `game_num_tech_costmula`: computer players always pay the Simple/20 factor. */
export const AI_RESEARCH_COST = 20

export const AFFINITY_CHANCE: Record<string, number> = {
  excellent: 0.8,
  good: 0.65,
  average: 0.5,
  poor: 0.3,
}

/** OSG racial grade → discovery-cost multiplier. */
export const GRADE_COST: Record<string, number> = {
  excellent: 0.6,
  good: 0.8,
  average: 1,
  poor: 1.25,
}
