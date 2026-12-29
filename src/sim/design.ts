import {
  ARMOR_HITS,
  ARMOR_TABLE,
  ENGINES,
  HULL_DEFS,
  HULL_WEAPON_SCALE,
  MANEUVER_POWER,
  MAX_DESIGNS,
  SPECIAL_STATS,
  WEAPON_BY_ID,
  miniaturize,
  type HullId,
  type ShipDesign,
  type WeaponMount,
} from '../data'
import type { Empire } from './types'
import { armorId, battleComputer, ecmLevel, fieldLevel, knows, shieldClass, warpOf } from './techEffects'

export type DesignDraft = {
  name: string
  hull: HullId
  computer: number
  shield: number
  ecm: number
  armor: string
  engine: number
  maneuver: number
  weapons: WeaponMount[]
  specials: string[]
}

const COLONY_ENV: Record<string, string> = {
  'colony-standard': 'standard',
  'colony-barren': 'barren',
  'colony-tundra': 'tundra',
  'colony-dead': 'dead',
  'colony-inferno': 'inferno',
  'colony-toxic': 'toxic',
  'colony-radiated': 'radiated',
}

export function combatSpeed(maneuver: number): number {
  if (maneuver <= 1) return 1
  if (maneuver === 2) return 2
  return Math.max(1, Math.floor((maneuver + 1) / 2))
}

export function computerStats(mark: number, hull: HullId): { cost: number; size: number; power: number } {
  if (mark <= 0) return { cost: 0, size: 0, power: 0 }
  if (hull === 'small') return { cost: 3 + mark, size: 1 + 2 * mark, power: 1 + 2 * mark }
  if (hull === 'medium' || hull === 'colony') return { cost: 16 + 4 * mark, size: 5 * mark, power: 5 * mark }
  if (hull === 'large') return { cost: 80 + 20 * mark, size: 10 + 10 * mark, power: 10 + 10 * mark }
  return { cost: 400 + 100 * mark, size: 50 + 50 * mark, power: 50 + 50 * mark }
}

export function shieldStats(cls: number, hull: HullId): { cost: number; size: number; power: number } {
  if (cls <= 0) return { cost: 0, size: 0, power: 0 }
  const classes = [1, 2, 3, 4, 5, 6, 7, 9, 11, 13, 15]
  const index = Math.max(0, classes.indexOf(cls))
  if (hull === 'small') {
    const size = 5 * (index + 1)
    return { cost: 3 + index * 0.5, size, power: size }
  }
  if (hull === 'medium' || hull === 'colony') {
    const size = 20 + index * 15
    return { cost: 19 + index * 3, size, power: size }
  }
  if (hull === 'large') {
    const size = 60 + index * 30
    return { cost: 120 + index * 20, size, power: size }
  }
  const size = (60 + index * 30) * 4
  return { cost: (120 + index * 20) * 4, size, power: size }
}

function levelsAbove(sector: number, item: number): number {
  return Math.max(0, sector - item)
}

export function hullSpace(hull: HullId, constructionLevel: number): number {
  return Math.floor(HULL_DEFS[hull].space * (1 + 0.02 * constructionLevel))
}

export function quoteDesign(empire: Empire, draft: DesignDraft, id = 'draft'): ShipDesign {
  const hull = draft.hull
  const construction = fieldLevel(empire, 'construction')
  const computers = fieldLevel(empire, 'computers')
  const force = fieldLevel(empire, 'forceFields')
  const propulsion = fieldLevel(empire, 'propulsion')
  const weaponsLevel = fieldLevel(empire, 'weapons')
  const spaceTotal = hullSpace(hull, construction)
  const engine = ENGINES.find((item) => item.warp === draft.engine) ?? ENGINES[0]!
  const maneuver = Math.max(1, Math.min(draft.engine, draft.maneuver))
  let cost = HULL_DEFS[hull].baseCost
  let space = 0
  let power = MANEUVER_POWER[hull][maneuver] ?? MANEUVER_POWER[hull][1]!
  const reasons: string[] = []

  const comp = computerStats(draft.computer, hull)
  const compLevel = draft.computer <= 1 ? 1 : 5 * (draft.computer - 1)
  cost += miniaturize(comp.cost, levelsAbove(computers, compLevel))
  space += miniaturize(comp.size, levelsAbove(computers, compLevel))
  power += comp.power

  const sh = shieldStats(draft.shield, hull)
  const shieldLevel = [0, 1, 4, 10, 14, 20, 24, 30, 0, 34, 0, 40, 0, 44, 0, 50][draft.shield] ?? draft.shield
  cost += miniaturize(sh.cost, levelsAbove(force, shieldLevel))
  space += miniaturize(sh.size, levelsAbove(force, shieldLevel))
  power += sh.power

  const ecm = computerStats(draft.ecm, hull)
  const ecmTech = draft.ecm <= 0 ? 0 : 2 + (draft.ecm - 1) * 5
  cost += miniaturize(ecm.cost, levelsAbove(computers, ecmTech))
  space += miniaturize(ecm.size, levelsAbove(computers, ecmTech))
  power += ecm.power

  const armor = ARMOR_TABLE[draft.armor]?.[hull] ?? ARMOR_TABLE.titanium![hull]
  const armorLevel = { titanium: 1, duralloy: 10, zortrium: 17, andrium: 26, tritanium: 34, adamantium: 42, neutronium: 50 }[draft.armor] ?? 1
  cost += miniaturize(armor.cost, levelsAbove(construction, armorLevel))
  space += miniaturize(armor.size, levelsAbove(construction, armorLevel))

  const weapons: WeaponMount[] = draft.weapons.filter((mount) => mount.count > 0).slice(0, 4)
  for (const mount of weapons) {
    const def = WEAPON_BY_ID[mount.id]
    if (!def) {
      reasons.push('Unknown weapon')
      continue
    }
    const scale = HULL_WEAPON_SCALE[hull]
    const heavy = mount.heavy && def.allowHeavy ? 1.5 : 1
    const rawSize = def.size * scale * heavy * mount.count
    const rawCost = def.cost * scale * heavy * mount.count
    const rawPower = def.power * scale * mount.count
    space += miniaturize(rawSize, levelsAbove(weaponsLevel, def.level), true)
    cost += miniaturize(rawCost, levelsAbove(weaponsLevel, def.level))
    power += rawPower
  }

  const specials = draft.specials.filter(Boolean).slice(0, 3)
  let rangeBonus = 0
  for (const special of specials) {
    const stats = SPECIAL_STATS[special]
    if (!stats) {
      reasons.push('Unknown special')
      continue
    }
    const scale = hull === 'small' ? 1 : hull === 'large' ? 3 : hull === 'huge' ? 8 : 2
    const field = fieldLevel(empire, stats.field)
    space += miniaturize(stats.size * (special.startsWith('colony-') ? 1 : scale), levelsAbove(field, 1))
    cost += miniaturize(stats.cost * (special.startsWith('colony-') ? 1 : scale), levelsAbove(field, 1))
    power += stats.power
    if (special === 'reserve-tanks') rangeBonus += 3
  }
  if (specials.includes('stabilizer')) rangeBonus += 0
  const engineCount = Math.max(1, Math.ceil(power / engine.power))
  const engineSpace = miniaturize(engine.size, levelsAbove(propulsion, engine.level)) * engineCount
  const engineCost = miniaturize(engine.cost, levelsAbove(propulsion, engine.level)) * engineCount
  space += engineSpace
  cost += engineCost
  const powerMax = engine.power * engineCount
  if (space > spaceTotal) reasons.push('Not enough space')
  if (!draft.name.trim()) reasons.push('Name required')

  const maneuverBonus = specials.includes('nullifier') ? 4 : specials.includes('stabilizer') ? 2 : 0
  const speedBonus = specials.includes('nullifier') ? 2 : specials.includes('stabilizer') ? 1 : 0
  const beamDef = HULL_DEFS[hull].defense + maneuver + maneuverBonus
  const missileDef = beamDef + draft.ecm
  const hp = ARMOR_HITS[draft.armor]?.[hull] ?? ARMOR_HITS.titanium![hull]

  return {
    id,
    name: draft.name.trim() || 'Unnamed',
    hull,
    computer: draft.computer,
    shield: draft.shield,
    ecm: draft.ecm,
    armor: draft.armor,
    engine: draft.engine,
    maneuver,
    specials,
    weapons,
    cost: Math.max(1, Math.round(cost)),
    spaceUsed: space,
    spaceTotal,
    hp,
    attack: draft.computer + (specials.includes('battle-scanner') ? 1 : 0),
    beamDef,
    missileDef,
    rangeBonus,
    warp: draft.engine,
    speed: combatSpeed(maneuver) + speedBonus,
    power,
    powerMax,
    legal: reasons.length === 0,
  }
}

export function starterDesigns(empire: Empire): ShipDesign[] {
  const scout = quoteDesign(
    empire,
    { name: 'Scout', hull: 'small', computer: 0, shield: 0, ecm: 0, armor: 'titanium', engine: 1, maneuver: 1, weapons: [], specials: ['reserve-tanks'] },
    'scout',
  )
  const fighter = quoteDesign(
    empire,
    {
      name: 'Fighter',
      hull: 'small',
      computer: 1,
      shield: 0,
      ecm: 0,
      armor: 'titanium',
      engine: 1,
      maneuver: 1,
      weapons: [{ id: 'laser', count: 1, heavy: false }],
      specials: [],
    },
    'fighter',
  )
  const colony = quoteDesign(
    empire,
    {
      name: 'Colony Ship',
      hull: 'colony',
      computer: 0,
      shield: 0,
      ecm: 0,
      armor: 'titanium',
      engine: 1,
      maneuver: 1,
      weapons: [],
      specials: ['colony-standard'],
    },
    'colony',
  )
  scout.legal = true
  fighter.legal = true
  colony.legal = true
  colony.cost = 500
  scout.designedYear = 1
  fighter.designedYear = 1
  colony.designedYear = 1
  return [scout, fighter, colony]
}

export function designOptions(empire: Empire) {
  const computers = [0]
  for (let mark = 1; mark <= 11; mark += 1) {
    if (mark === 1 || knows(empire, `computer-${mark}`)) computers.push(mark)
  }
  const shields = [0]
  for (const cls of [1, 2, 3, 4, 5, 6, 7, 9, 11, 13, 15]) {
    if (cls === 1 || knows(empire, `shield-${cls}`)) shields.push(cls)
  }
  const ecms = [0]
  for (let mark = 1; mark <= 10; mark += 1) if (knows(empire, `ecm-${mark}`)) ecms.push(mark)
  const armors = ['titanium']
  for (const id of ['duralloy', 'zortrium', 'andrium', 'tritanium', 'adamantium', 'neutronium']) {
    if (knows(empire, `armor-${id}`)) armors.push(id)
  }
  const engines = [1]
  for (let warp = 2; warp <= 9; warp += 1) if (knows(empire, `engine-${warp}`)) engines.push(warp)
  const specials = ['colony-standard']
  if (knows(empire, 'reserve')) specials.push('reserve-tanks')
  if (knows(empire, 'scanner')) specials.push('battle-scanner')
  if (knows(empire, 'repair')) specials.push('repair')
  if (knows(empire, 'damage-control')) specials.push('damage-control')
  const envOrder = ['barren', 'tundra', 'dead', 'inferno', 'toxic', 'radiated'] as const
  for (const env of envOrder) if (knows(empire, `env-${env}`)) specials.push(`colony-${env}`)
  for (const id of empire.tech.known) {
    const special = specialIdForTech(id)
    if (special && !specials.includes(special)) specials.push(special)
  }
  const weaponIds = empire.tech.known.filter((id) => WEAPON_BY_ID[id])
  return {
    computers,
    shields,
    ecms,
    armors,
    engines: engines.filter((warp) => warp <= Math.max(warpOf(empire), 1)),
    specials,
    weapons: weaponIds,
    bestComputer: battleComputer(empire),
    bestShield: shieldClass(empire),
    bestEcm: ecmLevel(empire),
    bestArmor: armorId(empire),
    bestWarp: warpOf(empire),
  }
}

function specialIdForTech(id: string): string | null {
  const map: Record<string, string> = {
    scanner: 'battle-scanner',
    reserve: 'reserve-tanks',
    repair: 'repair',
    'damage-control': 'damage-control',
    stabilizer: 'stabilizer',
    'null-drive': 'nullifier',
    focus: 'beam-focus',
    repulsor: 'repulsor',
    cloak: 'cloak',
    zyro: 'zyro',
    lightning: 'lightning',
    stasis: 'stasis',
    'black-hole': 'black-hole',
    pulsar: 'pulsar',
    'ion-pulsar': 'ion-pulsar',
    dissipator: 'dissipator',
    teleport: 'teleport',
    interdictor: 'interdictor',
    drop: 'drop-beams',
    displace: 'displace',
    interceptor: 'interceptor',
    'ion-stream': 'ion-stream',
    'neutron-stream': 'neutron-stream',
  }
  return map[id] ?? null
}

export function colonyEnvOf(specials: string[]): string {
  const order = ['radiated', 'toxic', 'inferno', 'dead', 'tundra', 'barren', 'standard']
  let best = 'standard'
  for (const special of specials) {
    const env = COLONY_ENV[special]
    if (env && order.indexOf(env) < order.indexOf(best)) best = env
  }
  return best
}

export function canFitDesign(empire: Empire): boolean {
  return empire.designs.length < MAX_DESIGNS
}

export { MAX_DESIGNS }
