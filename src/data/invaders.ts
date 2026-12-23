export const INVADER_EMPIRE_ID = 'rift-invaders'
export const INVADER_COLOR = '#ff4dff'
export const INVADER_NAME = 'Rift Invaders'
export const RIFT_STAR_NAME = 'Nullwake Rift'

export type InvaderUnitKind = 'invader' | 'rift' | 'raider' | 'invaderCruiser' | 'dreadnought'

export type InvaderDef = {
  id: InvaderUnitKind
  name: string
  hp: number
  shields: number
  damage: number
  range: number
  move: number
  desc: string
}

export const INVADER_UNITS: Record<InvaderUnitKind, InvaderDef> = {
  raider: {
    id: 'raider',
    name: 'Rift Raider',
    hp: 42,
    shields: 12,
    damage: 9,
    range: 10,
    move: 7,
    desc: 'Fast extra-galactic escort with a hooked prow and violet drive fire.',
  },
  invaderCruiser: {
    id: 'invaderCruiser',
    name: 'Rift Cruiser',
    hp: 74,
    shields: 22,
    damage: 13,
    range: 11,
    move: 5,
    desc: 'Line invader hull of black lattice and heavy plasma batteries.',
  },
  dreadnought: {
    id: 'dreadnought',
    name: 'Rift Dreadnought',
    hp: 96,
    shields: 28,
    damage: 15,
    range: 12,
    move: 5,
    desc: 'Extra-galactic hull of black lattice and violet drive fire.',
  },
  invader: {
    id: 'invader',
    name: 'Rift Dreadnought',
    hp: 96,
    shields: 28,
    damage: 15,
    range: 12,
    move: 5,
    desc: 'Extra-galactic hull of black lattice and violet drive fire.',
  },
  rift: {
    id: 'rift',
    name: 'Invader Rift Portal',
    hp: 140,
    shields: 40,
    damage: 12,
    range: 14,
    move: 0,
    desc: 'A dimensional wound that births raiders until it is collapsed in tactical combat.',
  },
}

export const CRISIS_START_TURN = 14
export const CRISIS_RAID_INTERVAL = 3

export function isInvaderUnitKind(kind: string | undefined): kind is InvaderUnitKind {
  return Boolean(kind && kind in INVADER_UNITS)
}

export function isInvaderShipKind(kind: string | undefined): boolean {
  return kind === 'invader' || kind === 'raider' || kind === 'invaderCruiser' || kind === 'dreadnought'
}
