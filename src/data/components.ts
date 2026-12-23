export type ComponentKind = 'weapon' | 'shield' | 'drive' | 'special'

export type ComponentId =
  | 'laser'
  | 'missileRack'
  | 'plasma'
  | 'fusionLance'
  | 'antimatterTorp'
  | 'novaBattery'
  | 'massDriver'
  | 'phasor'
  | 'fighterBay'
  | 'stellarConverter'
  | 'shield1'
  | 'shield2'
  | 'shield3'
  | 'drive1'
  | 'drive2'
  | 'drive3'
  | 'drive4'
  | 'drive5'
  | 'colonyModule'
  | 'outpostModule'
  | 'assaultBay'
  | 'cloak'
  | 'battlePods'
  | 'repairUnit'
  | 'tractorBeam'
  | 'highEnergyFocus'

export type WeaponModId = 'heavyMount' | 'pointDefense' | 'armorPiercing' | 'arc360' | 'autoFire'

export type ArmorId = 'titanium' | 'tritanium' | 'zortrium' | 'neutronium' | 'adamantium'

export type ComputerId = 'none' | 'electronic' | 'optronic' | 'positronic' | 'cybertronic'

export type ComponentDef = {
  id: ComponentId
  name: string
  kind: ComponentKind
  cost: number
  space: number
  requiredTech: string | null
  damage?: number
  range?: number
  shield?: number
  speed?: number
  fuel?: number
  bombard?: number
  beam?: boolean
  missile?: boolean
  fighter?: boolean
  planetKiller?: boolean
  desc: string
}

export type WeaponModDef = {
  id: WeaponModId
  name: string
  spaceMul: number
  costMul: number
  damageMul: number
  rangeDelta: number
  rangeMul: number
  hitBonus: number
  desc: string
}

export type ArmorDef = {
  id: ArmorId
  name: string
  cost: number
  space: number
  hp: number
  armor: number
  requiredTech: string | null
  desc: string
}

export type ComputerDef = {
  id: ComputerId
  name: string
  cost: number
  space: number
  hit: number
  requiredTech: string | null
  desc: string
}

export const COMPONENTS: ComponentDef[] = [
  { id: 'laser', name: 'Pulse Laser', kind: 'weapon', cost: 8, space: 6, requiredTech: null, damage: 4, range: 8, bombard: 2, beam: true, desc: 'Reliable beam. Short travel, clean hit.' },
  { id: 'missileRack', name: 'Missile Rack', kind: 'weapon', cost: 10, space: 5, requiredTech: 'missiles', damage: 6, range: 16, bombard: 3, missile: true, desc: 'Longer reach. Leaves a bright trail.' },
  { id: 'plasma', name: 'Plasma Cannon', kind: 'weapon', cost: 18, space: 10, requiredTech: 'plasma', damage: 9, range: 12, bombard: 4, beam: true, desc: 'Heavy bolt that chews shields.' },
  { id: 'fusionLance', name: 'Fusion Lance', kind: 'weapon', cost: 24, space: 12, requiredTech: 'fusionLance', damage: 12, range: 9, bombard: 6, beam: true, desc: 'Coherent fusion beam with real siege bite.' },
  { id: 'antimatterTorp', name: 'Antimatter Torpedo', kind: 'weapon', cost: 30, space: 14, requiredTech: 'antimatterTorp', damage: 15, range: 18, bombard: 7, missile: true, desc: 'Long-cycle warhead. Brutal against hulls.' },
  { id: 'novaBattery', name: 'Nova Battery', kind: 'weapon', cost: 38, space: 18, requiredTech: 'stellarBombard', damage: 18, range: 13, bombard: 10, beam: true, desc: 'Capital siege gun. Colony armor melts.' },
  { id: 'massDriver', name: 'Mass Driver', kind: 'weapon', cost: 16, space: 9, requiredTech: 'massDriver', damage: 8, range: 11, bombard: 4, desc: 'Kinetic gauss battery. Rapid incandescent slugs.' },
  { id: 'phasor', name: 'Phasor', kind: 'weapon', cost: 28, space: 13, requiredTech: 'phasor', damage: 13, range: 10, bombard: 6, beam: true, desc: 'Crackling graviton-disruptor beam.' },
  { id: 'fighterBay', name: 'Fighter Bay', kind: 'weapon', cost: 26, space: 16, requiredTech: 'fighterBay', damage: 10, range: 14, bombard: 3, fighter: true, desc: 'Carrier wing. Swarming interceptors with micro-lasers.' },
  { id: 'stellarConverter', name: 'Stellar Converter', kind: 'weapon', cost: 120, space: 80, requiredTech: 'stellarConverter', damage: 8, range: 6, bombard: 40, beam: true, planetKiller: true, desc: 'Doom Star / Titan planet-killer. Reduces a world to an asteroid belt.' },
  { id: 'shield1', name: 'Deflector I', kind: 'shield', cost: 10, space: 8, requiredTech: null, shield: 8, desc: 'Basic bubble. Regenerates between volleys.' },
  { id: 'shield2', name: 'Deflector II', kind: 'shield', cost: 20, space: 14, requiredTech: 'shields2', shield: 16, desc: 'Layered field for line ships.' },
  { id: 'shield3', name: 'Deflector III', kind: 'shield', cost: 32, space: 22, requiredTech: 'shields3', shield: 26, desc: 'Capital screen with deep reserve.' },
  { id: 'drive1', name: 'Fusion Drive', kind: 'drive', cost: 6, space: 8, requiredTech: null, speed: 1, fuel: 32, desc: 'Standard torch. Modest range.' },
  { id: 'drive2', name: 'Ion Drive', kind: 'drive', cost: 14, space: 8, requiredTech: 'ionDrive', speed: 1.6, fuel: 44, desc: 'Faster cruise and deeper fuel tanks.' },
  { id: 'drive3', name: 'Warp Drive', kind: 'drive', cost: 20, space: 9, requiredTech: 'warpSails', speed: 2.0, fuel: 54, desc: 'Warp cruise with a wide fuel envelope.' },
  { id: 'drive4', name: 'Hyperlane Drive', kind: 'drive', cost: 28, space: 10, requiredTech: 'hyperlaneDrive', speed: 2.4, fuel: 64, desc: 'Strategic jump cruise across sparse stars.' },
  { id: 'drive5', name: 'Subspace Drive', kind: 'drive', cost: 36, space: 12, requiredTech: 'subspaceDrive', speed: 2.9, fuel: 76, desc: 'Deep-range drive for late fleets.' },
  { id: 'colonyModule', name: 'Colony Module', kind: 'special', cost: 20, space: 8, requiredTech: null, desc: 'Habitat seed. Required to found a world.' },
  { id: 'outpostModule', name: 'Outpost Module', kind: 'special', cost: 12, space: 6, requiredTech: null, desc: 'Construction pack. Required to plant an orbital outpost.' },
  { id: 'assaultBay', name: 'Assault Bay', kind: 'special', cost: 12, space: 6, requiredTech: null, desc: 'Drop-pod racks for ground invasion.' },
  { id: 'cloak', name: 'Cloaking Device', kind: 'special', cost: 22, space: 10, requiredTech: 'cloakField', desc: 'First-strike stealth. Enemy fire suffers until the cloak drops.' },
  { id: 'battlePods', name: 'Battle Pods', kind: 'special', cost: 16, space: 8, requiredTech: 'battlePods', desc: 'External weapon racks. Adds extra hull spaces for guns.' },
  { id: 'repairUnit', name: 'Automated Repair Unit', kind: 'special', cost: 18, space: 10, requiredTech: 'autoRepair', desc: 'Regenerates hull plating each tactical combat turn.' },
  { id: 'tractorBeam', name: 'Tractor Beam', kind: 'special', cost: 14, space: 8, requiredTech: 'tractorBeam', range: 7, desc: 'Locks an enemy hull, cutting its next move.' },
  { id: 'highEnergyFocus', name: 'High-Energy Focus', kind: 'special', cost: 20, space: 12, requiredTech: 'fusionLance', desc: '+25% beam damage from focused emitters.' },
]

export const WEAPON_MODS: WeaponModDef[] = [
  { id: 'heavyMount', name: 'Heavy Mount', spaceMul: 1.5, costMul: 1.5, damageMul: 1.5, rangeDelta: 3, rangeMul: 1, hitBonus: 0, desc: '+50% damage and +3 range. 1.5× space and cost.' },
  { id: 'pointDefense', name: 'Point Defense', spaceMul: 0.5, costMul: 0.5, damageMul: 1, rangeDelta: 0, rangeMul: 0.55, hitBonus: 0.16, desc: 'Half space and cost. Bonus hit vs fast hulls and missiles, shorter range.' },
  { id: 'armorPiercing', name: 'Armor Piercing', spaceMul: 1.15, costMul: 1.2, damageMul: 1, rangeDelta: 0, rangeMul: 1, hitBonus: 0, desc: 'Ignores half of the target armor.' },
  { id: 'arc360', name: '360° Arc', spaceMul: 1.1, costMul: 1.1, damageMul: 1, rangeDelta: 0, rangeMul: 1, hitBonus: 0, desc: 'No flanking penalty. Slight space bump.' },
  { id: 'autoFire', name: 'Auto-Fire', spaceMul: 1.25, costMul: 1.25, damageMul: 1, rangeDelta: 0, rangeMul: 1, hitBonus: 0, desc: 'Fires a double volley at higher space and cost.' },
]

export const ARMORS: ArmorDef[] = [
  { id: 'titanium', name: 'Titanium', cost: 4, space: 3, hp: 4, armor: 0, requiredTech: null, desc: 'Standard plating. Light and cheap.' },
  { id: 'tritanium', name: 'Tritanium', cost: 10, space: 4, hp: 10, armor: 1, requiredTech: 'reinforcedHull', desc: 'Reinforced crystal-steel. Extra hull and armor.' },
  { id: 'zortrium', name: 'Zortrium', cost: 18, space: 5, hp: 18, armor: 2, requiredTech: 'roboticWorks', desc: 'Dense industrial alloy for line ships.' },
  { id: 'neutronium', name: 'Neutronium', cost: 28, space: 6, hp: 28, armor: 3, requiredTech: 'capitalHull', desc: 'Collapsed-matter plate for capital hulls.' },
  { id: 'adamantium', name: 'Adamantium', cost: 40, space: 8, hp: 42, armor: 5, requiredTech: 'adamantAlloys', desc: 'Legendary armor. Maximum hull and soak.' },
]

export const COMPUTERS: ComputerDef[] = [
  { id: 'none', name: 'None', cost: 0, space: 0, hit: 0, requiredTech: null, desc: 'Manual gunnery. No targeting computer.' },
  { id: 'electronic', name: 'Electronic', cost: 8, space: 4, hit: 0.1, requiredTech: 'battleScanner', desc: '+10% Hit. Basic battle computer.' },
  { id: 'optronic', name: 'Optronic', cost: 16, space: 6, hit: 0.2, requiredTech: 'researchNet', desc: '+20% Hit. Optical fire control.' },
  { id: 'positronic', name: 'Positronic', cost: 26, space: 8, hit: 0.3, requiredTech: 'tacticalCore', desc: '+30% Hit. Predictive targeting core.' },
  { id: 'cybertronic', name: 'Cybertronic', cost: 38, space: 12, hit: 0.4, requiredTech: 'oracleArray', desc: '+40% Hit. Full cybernetic battle brain.' },
]

export const COMPONENT_BY_ID: Record<ComponentId, ComponentDef> = Object.fromEntries(
  COMPONENTS.map((c) => [c.id, c]),
) as Record<ComponentId, ComponentDef>

export const WEAPON_MOD_BY_ID: Record<WeaponModId, WeaponModDef> = Object.fromEntries(
  WEAPON_MODS.map((m) => [m.id, m]),
) as Record<WeaponModId, WeaponModDef>

export const ARMOR_BY_ID: Record<ArmorId, ArmorDef> = Object.fromEntries(
  ARMORS.map((a) => [a.id, a]),
) as Record<ArmorId, ArmorDef>

export const COMPUTER_BY_ID: Record<ComputerId, ComputerDef> = Object.fromEntries(
  COMPUTERS.map((c) => [c.id, c]),
) as Record<ComputerId, ComputerDef>

export function isBeamWeapon(id: ComponentId): boolean {
  return Boolean(COMPONENT_BY_ID[id]?.beam)
}

export function isMissileWeapon(id: ComponentId): boolean {
  return Boolean(COMPONENT_BY_ID[id]?.missile)
}

export function isFighterWeapon(id: ComponentId): boolean {
  return Boolean(COMPONENT_BY_ID[id]?.fighter)
}

export function isPlanetKiller(id: ComponentId): boolean {
  return Boolean(COMPONENT_BY_ID[id]?.planetKiller)
}

export type WeaponFxKind =
  | 'laser'
  | 'fusion'
  | 'phasor'
  | 'kinetic'
  | 'plasma'
  | 'missile'
  | 'torpedo'
  | 'fighter'
  | 'stellar'
  | 'bio'

export function weaponFxKind(id: ComponentId | string | undefined): WeaponFxKind {
  switch (id) {
    case 'laser':
      return 'laser'
    case 'fusionLance':
      return 'fusion'
    case 'phasor':
      return 'phasor'
    case 'massDriver':
      return 'kinetic'
    case 'plasma':
    case 'novaBattery':
      return 'plasma'
    case 'missileRack':
      return 'missile'
    case 'antimatterTorp':
      return 'torpedo'
    case 'fighterBay':
      return 'fighter'
    case 'stellarConverter':
      return 'stellar'
    default:
      return 'bio'
  }
}

export function missileTechTier(techs: readonly string[]): number {
  if (techs.includes('stellarBombard') || techs.includes('stellarConverter')) return 3
  if (techs.includes('antimatterTorp') || techs.includes('phasor')) return 2
  if (techs.includes('plasma') || techs.includes('fusionLance') || techs.includes('massDriver')) return 1
  return 0
}
