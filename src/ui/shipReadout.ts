import { HULL_DEFS, TRANSPORT_HP, WEAPON_BY_ID, type HullId, type ShipDesign } from '../data'
import type { Empire, Fleet, GameState } from '../sim'
import { flagshipDesignId } from '../sim'

export const SPECIAL_NAME: Record<string, string> = {
  'reserve-tanks': 'Reserve Fuel Tanks',
  'colony-standard': 'Colony Base',
  'colony-barren': 'Barren Colony Base',
  'colony-tundra': 'Tundra Colony Base',
  'colony-dead': 'Dead Colony Base',
  'colony-inferno': 'Inferno Colony Base',
  'colony-toxic': 'Toxic Colony Base',
  'colony-radiated': 'Radiated Colony Base',
  'battle-scanner': 'Battle Scanner',
  repair: 'Automated Repair',
  'damage-control': 'Damage Control',
  stabilizer: 'Inertial Stabilizer',
  nullifier: 'Inertial Nullifier',
  'beam-focus': 'High Energy Focus',
  repulsor: 'Repulsor Beam',
  cloak: 'Cloaking Device',
  zyro: 'Zyro Shield',
  lightning: 'Lightning Shield',
  stasis: 'Stasis Field',
  'black-hole': 'Black Hole Generator',
  pulsar: 'Energy Pulsar',
  'ion-pulsar': 'Ionic Pulsar',
  dissipator: 'Warp Dissipator',
  teleport: 'Sub-Space Teleporter',
  interdictor: 'Sub-Space Interdictor',
  'drop-beams': 'Combat Transporters',
  displace: 'Displacement Device',
  interceptor: 'Anti-Missile Rockets',
  'ion-stream': 'Ion Stream Projector',
  'neutron-stream': 'Neutron Stream Projector',
  atmosphere: 'Atmospheric Terraforming',
}

export type ShipInspect = {
  id: string
  name: string
  hull: HullId
  hullName: string
  fleetCount: number
  hp: number
  shield: number
  beamDef: number
  missileDef: number
  warp: number
  speed: number
  weapons: string[]
  specials: string[]
}

export function empireShipCount(state: GameState, empireId: string, designId: string): number {
  return state.fleets
    .filter((fleet) => fleet.ownerId === empireId)
    .reduce((sum, fleet) => sum + (fleet.ships[designId] ?? 0), 0)
}

export function inspectDesign(state: GameState, empire: Empire, designId: string, fleet?: Fleet | null): ShipInspect {
  const fleetCount = fleet ? (fleet.ships[designId] ?? 0) : empireShipCount(state, empire.id, designId)
  if (designId === 'transport') {
    return {
      id: 'transport',
      name: 'Transport',
      hull: 'medium',
      hullName: 'Medium',
      fleetCount,
      hp: TRANSPORT_HP.titanium,
      shield: 0,
      beamDef: 0,
      missileDef: 0,
      warp: 1,
      speed: 1,
      weapons: [],
      specials: ['Colony transport'],
    }
  }
  const design = empire.designs.find((item) => item.id === designId)
  if (!design) {
    return {
      id: designId,
      name: designId,
      hull: 'small',
      hullName: HULL_DEFS.small.name,
      fleetCount,
      hp: 0,
      shield: 0,
      beamDef: 0,
      missileDef: 0,
      warp: 1,
      speed: 1,
      weapons: [],
      specials: [],
    }
  }
  return inspectQuoted(design, fleetCount)
}

export function inspectQuoted(design: ShipDesign, fleetCount: number): ShipInspect {
  return {
    id: design.id,
    name: design.name,
    hull: design.hull,
    hullName: HULL_DEFS[design.hull].name,
    fleetCount,
    hp: design.hp,
    shield: design.shield,
    beamDef: design.beamDef,
    missileDef: design.missileDef,
    warp: design.warp,
    speed: design.speed,
    weapons: design.weapons.map((mount) => {
      const weapon = WEAPON_BY_ID[mount.id]
      const label = weapon?.name ?? mount.id
      return `${mount.count}× ${label}${mount.heavy ? ' (heavy)' : ''}`
    }),
    specials: design.specials.map((id) => SPECIAL_NAME[id] ?? id),
  }
}

export function previewDesignId(empire: Empire, fleet: Fleet, counts: Record<string, number>, highlighted: string | null): string {
  if (highlighted && ((counts[highlighted] ?? 0) > 0 || (fleet.ships[highlighted] ?? 0) > 0)) return highlighted
  const sending = { ...fleet, ships: { ...fleet.ships, ...counts } }
  const active = Object.entries(sending.ships).filter(([, n]) => n > 0)
  if (active.length === 0) return flagshipDesignId(empire, fleet)
  return flagshipDesignId(empire, sending)
}
