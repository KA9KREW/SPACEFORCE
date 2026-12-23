export type ComponentKind = 'weapon' | 'shield' | 'drive' | 'special'

export type ComponentId =
  | 'laser'
  | 'missileRack'
  | 'plasma'
  | 'shield1'
  | 'shield2'
  | 'drive1'
  | 'drive2'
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
  { id: 'shield1', name: 'Deflector I', kind: 'shield', cost: 10, space: 1, requiredTech: null, shield: 8, desc: 'Basic bubble. Regenerates between volleys.' },
  { id: 'shield2', name: 'Deflector II', kind: 'shield', cost: 20, space: 2, requiredTech: 'shields2', shield: 16, desc: 'Layered field for line ships.' },
  { id: 'drive1', name: 'Fusion Drive', kind: 'drive', cost: 6, space: 1, requiredTech: null, speed: 1, fuel: 32, desc: 'Standard torch. Modest range.' },
  { id: 'drive2', name: 'Ion Drive', kind: 'drive', cost: 14, space: 1, requiredTech: 'ionDrive', speed: 1.6, fuel: 44, desc: 'Faster cruise and deeper fuel tanks.' },
  { id: 'colonyModule', name: 'Colony Module', kind: 'special', cost: 20, space: 1, requiredTech: null, desc: 'Habitat seed. Required to found a world.' },
  { id: 'assaultBay', name: 'Assault Bay', kind: 'special', cost: 12, space: 1, requiredTech: null, desc: 'Drop-pod racks for ground invasion.' },
]

export const COMPONENT_BY_ID: Record<ComponentId, ComponentDef> = Object.fromEntries(
  COMPONENTS.map((c) => [c.id, c]),
) as Record<ComponentId, ComponentDef>
