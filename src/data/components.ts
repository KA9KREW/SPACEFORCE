export type ComponentKind = 'weapon' | 'shield' | 'drive' | 'special'

export type ComponentId =
  | 'laser'
  | 'missileRack'
  | 'plasma'
  | 'fusionLance'
  | 'antimatterTorp'
  | 'novaBattery'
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
  desc: string
}

export const COMPONENTS: ComponentDef[] = [
  { id: 'laser', name: 'Pulse Laser', kind: 'weapon', cost: 8, space: 1, requiredTech: null, damage: 4, range: 8, bombard: 2, desc: 'Reliable beam. Short travel, clean hit.' },
  { id: 'missileRack', name: 'Missile Rack', kind: 'weapon', cost: 10, space: 1, requiredTech: 'missiles', damage: 6, range: 16, bombard: 3, desc: 'Longer reach. Leaves a bright trail.' },
  { id: 'plasma', name: 'Plasma Cannon', kind: 'weapon', cost: 18, space: 2, requiredTech: 'plasma', damage: 9, range: 12, bombard: 4, desc: 'Heavy bolt that chews shields.' },
  { id: 'fusionLance', name: 'Fusion Lance', kind: 'weapon', cost: 24, space: 2, requiredTech: 'fusionLance', damage: 12, range: 9, bombard: 6, desc: 'Coherent fusion beam with real siege bite.' },
  { id: 'antimatterTorp', name: 'Antimatter Torpedo', kind: 'weapon', cost: 30, space: 2, requiredTech: 'antimatterTorp', damage: 15, range: 18, bombard: 7, desc: 'Long-cycle warhead. Brutal against hulls.' },
  { id: 'novaBattery', name: 'Nova Battery', kind: 'weapon', cost: 38, space: 3, requiredTech: 'stellarBombard', damage: 18, range: 13, bombard: 10, desc: 'Capital siege gun. Colony armor melts.' },
  { id: 'shield1', name: 'Deflector I', kind: 'shield', cost: 10, space: 1, requiredTech: null, shield: 8, desc: 'Basic bubble. Regenerates between volleys.' },
  { id: 'shield2', name: 'Deflector II', kind: 'shield', cost: 20, space: 2, requiredTech: 'shields2', shield: 16, desc: 'Layered field for line ships.' },
  { id: 'shield3', name: 'Deflector III', kind: 'shield', cost: 32, space: 2, requiredTech: 'shields3', shield: 26, desc: 'Capital screen with deep reserve.' },
  { id: 'drive1', name: 'Fusion Drive', kind: 'drive', cost: 6, space: 1, requiredTech: null, speed: 1, fuel: 32, desc: 'Standard torch. Modest range.' },
  { id: 'drive2', name: 'Ion Drive', kind: 'drive', cost: 14, space: 1, requiredTech: 'ionDrive', speed: 1.6, fuel: 44, desc: 'Faster cruise and deeper fuel tanks.' },
  { id: 'drive3', name: 'Warp Drive', kind: 'drive', cost: 20, space: 1, requiredTech: 'warpSails', speed: 2.0, fuel: 54, desc: 'Warp cruise with a wide fuel envelope.' },
  { id: 'drive4', name: 'Hyperlane Drive', kind: 'drive', cost: 28, space: 2, requiredTech: 'hyperlaneDrive', speed: 2.4, fuel: 64, desc: 'Strategic jump cruise across sparse stars.' },
  { id: 'drive5', name: 'Subspace Drive', kind: 'drive', cost: 36, space: 2, requiredTech: 'subspaceDrive', speed: 2.9, fuel: 76, desc: 'Deep-range drive for late fleets.' },
  { id: 'colonyModule', name: 'Colony Module', kind: 'special', cost: 20, space: 1, requiredTech: null, desc: 'Habitat seed. Required to found a world.' },
  { id: 'outpostModule', name: 'Outpost Module', kind: 'special', cost: 12, space: 1, requiredTech: null, desc: 'Construction pack. Required to plant an orbital outpost.' },
  { id: 'assaultBay', name: 'Assault Bay', kind: 'special', cost: 12, space: 1, requiredTech: null, desc: 'Drop-pod racks for ground invasion.' },
  { id: 'cloak', name: 'Cloaking Device', kind: 'special', cost: 22, space: 1, requiredTech: 'cloakField', desc: 'First-strike stealth. Enemy fire suffers until the cloak drops.' },
  { id: 'battlePods', name: 'Battle Pods', kind: 'special', cost: 16, space: 1, requiredTech: 'battlePods', desc: 'External weapon racks. Adds two hull spaces for guns.' },
  { id: 'repairUnit', name: 'Automated Repair Unit', kind: 'special', cost: 18, space: 1, requiredTech: 'autoRepair', desc: 'Regenerates hull plating each tactical combat turn.' },
  { id: 'tractorBeam', name: 'Tractor Beam', kind: 'special', cost: 14, space: 1, requiredTech: 'tractorBeam', range: 7, desc: 'Locks an enemy hull, cutting its next move.' },
]

export const COMPONENT_BY_ID: Record<ComponentId, ComponentDef> = Object.fromEntries(
  COMPONENTS.map((c) => [c.id, c]),
) as Record<ComponentId, ComponentDef>
