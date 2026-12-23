export type ComponentKind = 'weapon' | 'shield' | 'drive' | 'special'

export type ComponentId =
  | 'laser'
  | 'missileRack'
  | 'plasma'
  | 'gauss'
  | 'neutron'
  | 'disruptor'
  | 'shield1'
  | 'shield2'
  | 'shield3'
  | 'shieldX'
  | 'drive1'
  | 'drive2'
  | 'drive3'
  | 'drive4'
  | 'drive5'
  | 'drive6'
  | 'colonyModule'
  | 'assaultBay'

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
  desc: string
}

export const COMPONENTS: ComponentDef[] = [
  { id: 'laser', name: 'Pulse Laser', kind: 'weapon', cost: 8, space: 1, requiredTech: null, damage: 4, range: 3, desc: 'Reliable beam. Short travel, clean hit.' },
  { id: 'missileRack', name: 'Missile Rack', kind: 'weapon', cost: 10, space: 1, requiredTech: 'missiles', damage: 6, range: 4, desc: 'Longer reach. Leaves a bright trail.' },
  { id: 'plasma', name: 'Plasma Cannon', kind: 'weapon', cost: 18, space: 2, requiredTech: 'plasma', damage: 9, range: 3, desc: 'Heavy bolt that chews shields.' },
  { id: 'gauss', name: 'Gauss Cannon', kind: 'weapon', cost: 22, space: 2, requiredTech: 'gauss', damage: 11, range: 4, desc: 'Kinetic slug with brutal hull bite.' },
  { id: 'neutron', name: 'Neutron Blaster', kind: 'weapon', cost: 28, space: 2, requiredTech: 'neutron', damage: 14, range: 4, desc: 'Hard radiation lance for line ships.' },
  { id: 'disruptor', name: 'Disruptor Beam', kind: 'weapon', cost: 36, space: 3, requiredTech: 'disruptor', damage: 18, range: 5, desc: 'Endgame beam that unravels armor.' },
  { id: 'shield1', name: 'Deflector I', kind: 'shield', cost: 10, space: 1, requiredTech: 'deflectors', shield: 8, desc: 'Basic bubble. Regenerates between volleys.' },
  { id: 'shield2', name: 'Deflector II', kind: 'shield', cost: 20, space: 2, requiredTech: 'shields2', shield: 16, desc: 'Layered field for line ships.' },
  { id: 'shield3', name: 'Deflector III', kind: 'shield', cost: 30, space: 2, requiredTech: 'shields3', shield: 26, desc: 'Capital bubble with deep reserves.' },
  { id: 'shieldX', name: 'Class X Barrier', kind: 'shield', cost: 42, space: 3, requiredTech: 'classXShield', shield: 38, desc: 'Endgame envelope. Expensive and vast.' },
  { id: 'drive1', name: 'Fusion Drive', kind: 'drive', cost: 6, space: 1, requiredTech: null, speed: 1, fuel: 32, desc: 'Standard torch. Modest range.' },
  { id: 'drive2', name: 'Ion Drive', kind: 'drive', cost: 14, space: 1, requiredTech: 'ionDrive', speed: 1.6, fuel: 44, desc: 'Faster cruise and deeper fuel tanks.' },
  { id: 'drive3', name: 'Warp Coil', kind: 'drive', cost: 20, space: 1, requiredTech: 'warpCoil', speed: 2.0, fuel: 54, desc: 'Stable warp cruise across nearby arms.' },
  { id: 'drive4', name: 'Hyperdrive', kind: 'drive', cost: 28, space: 1, requiredTech: 'hyperdrive', speed: 2.4, fuel: 66, desc: 'Long-leg drive for expedition fleets.' },
  { id: 'drive5', name: 'Deep Range Drive', kind: 'drive', cost: 36, space: 2, requiredTech: 'deepRange', speed: 2.8, fuel: 80, desc: 'Strategic reach into distant vaults.' },
  { id: 'drive6', name: 'Interphased Drive', kind: 'drive', cost: 46, space: 2, requiredTech: 'interphase', speed: 3.3, fuel: 96, desc: 'Endgame cruise. Almost no lane is closed.' },
  { id: 'colonyModule', name: 'Colony Module', kind: 'special', cost: 20, space: 1, requiredTech: null, desc: 'Habitat seed. Required to found a world.' },
  { id: 'assaultBay', name: 'Assault Bay', kind: 'special', cost: 12, space: 1, requiredTech: null, desc: 'Drop-pod racks for ground invasion.' },
]

export const COMPONENT_BY_ID: Record<ComponentId, ComponentDef> = Object.fromEntries(
  COMPONENTS.map((c) => [c.id, c]),
) as Record<ComponentId, ComponentDef>
