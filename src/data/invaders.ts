export const INVADER_EMPIRE_ID = 'rift-invaders'
export const INVADER_COLOR = '#ff4dff'
export const INVADER_NAME = 'Rift Invaders'
export const RIFT_STAR_NAME = 'Nullwake Rift'

export type InvaderUnitKind = 'invader' | 'rift'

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
