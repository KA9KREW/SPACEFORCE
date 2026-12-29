import {
  HULL_WEAPON_SCALE,
  MAX_DESIGNS,
  WEAPON_BY_ID,
  type HullId,
  type RaceId,
  type ShipDesign,
  type WeaponMount,
} from '../data'
import { colonyEnvOf, designOptions, quoteDesign, type DesignDraft } from './design'
import { empireGross } from './query'
import { Rng } from './rng'
import { fieldLevel } from './techEffects'
import { scrapEmpireDesign } from './aiScrap'
import type { Empire, GameState } from './types'

const HULLS: HullId[] = ['small', 'medium', 'large', 'huge']
/** 1oom game_ai_classic_design_ship tbl_hulldiff, mapped onto SpaceForce races. */
const HULL_DIFF: Record<RaceId, number> = {
  terran: 0,
  varkhul: 0,
  lithari: 3,
  saurian: 0,
  lumen: 0,
  aetheri: -3,
  kithari: -3,
  ursari: 3,
  ferrum: 3,
  nyxari: 0,
}
/** 1oom tbl_hull: 1/12 small, 3/12 medium, 5/12 large, 3/12 huge. */
const HULL_TABLE: HullId[] = ['small', 'medium', 'medium', 'medium', 'large', 'large', 'large', 'large', 'large', 'huge', 'huge', 'huge']

const SPECIAL_CHANCE: Record<string, [number, number, number, number]> = {
  'battle-scanner': [20, 30, 50, 80],
  repair: [0, 10, 40, 70],
  'damage-control': [0, 10, 30, 50],
  stabilizer: [10, 20, 40, 60],
  nullifier: [10, 20, 40, 60],
  'beam-focus': [10, 20, 25, 35],
  repulsor: [0, 10, 50, 80],
  cloak: [0, 0, 25, 80],
  zyro: [0, 0, 20, 70],
  lightning: [0, 5, 20, 60],
  stasis: [0, 0, 25, 50],
  'black-hole': [0, 0, 20, 40],
  pulsar: [0, 0, 30, 80],
  'ion-pulsar': [0, 0, 20, 30],
  dissipator: [0, 0, 20, 40],
  teleport: [0, 0, 20, 30],
  interdictor: [0, 10, 20, 30],
  'drop-beams': [0, 0, 20, 30],
  displace: [0, 0, 0, 50],
  interceptor: [20, 30, 40, 70],
  'ion-stream': [10, 20, 30, 40],
  'neutron-stream': [10, 20, 40, 60],
}

const ENV_ORDER = ['standard', 'barren', 'tundra', 'dead', 'inferno', 'toxic', 'radiated'] as const

function hullIndex(hull: HullId): number {
  if (hull === 'medium' || hull === 'colony') return 1
  if (hull === 'large') return 2
  if (hull === 'huge') return 3
  return 0
}

/** 1oom game_ai_classic_design_ship_get_item */
function pickRank(rng: Rng, count: number, chance: number): number {
  let n = Math.max(1, count)
  let p = chance
  while (rng.int(1, 100) > p && n > 1) {
    p *= 2
    n -= 1
  }
  return n
}

function pickFromBest<T>(items: T[], rng: Rng, chance: number): T | undefined {
  if (items.length === 0) return undefined
  const rank = pickRank(rng, items.length, chance)
  return items[Math.min(items.length, rank) - 1]
}

function isBomb(id: string): boolean {
  return WEAPON_BY_ID[id]?.kind === 'bomb' || WEAPON_BY_ID[id]?.kind === 'bio'
}

function weaponFits(empire: Empire, hull: HullId, weaponId: string, count: number): boolean {
  const draft: DesignDraft = {
    name: 'fit',
    hull,
    computer: 0,
    shield: 0,
    ecm: 0,
    armor: 'titanium',
    engine: 1,
    maneuver: 1,
    weapons: [{ id: weaponId, count, heavy: false }],
    specials: [],
  }
  return quoteDesign(empire, draft).legal
}

function maxWeaponCount(empire: Empire, hull: HullId, weaponId: string, spaceBudget: number): number {
  const def = WEAPON_BY_ID[weaponId]
  if (!def) return 0
  const scale = HULL_WEAPON_SCALE[hull]
  const unit = Math.max(1, def.size * scale)
  let count = Math.max(1, Math.floor(spaceBudget / unit))
  while (count > 1 && !weaponFits(empire, hull, weaponId, count)) count -= 1
  return weaponFits(empire, hull, weaponId, count) ? count : 0
}

function bestColonySpecial(empire: Empire): string {
  const options = designOptions(empire)
  let best = 'colony-standard'
  for (const special of options.specials) {
    if (!special.startsWith('colony-')) continue
    const env = special.slice('colony-'.length)
    if (ENV_ORDER.indexOf(env as (typeof ENV_ORDER)[number]) > ENV_ORDER.indexOf(best.slice('colony-'.length) as (typeof ENV_ORDER)[number])) {
      best = special
    }
  }
  return best
}

function humanHasSpecial(state: GameState, ids: string[]): boolean {
  const player = state.empires.find((empire) => empire.isPlayer)
  if (!player) return false
  return player.designs.some((design) => design.specials.some((special) => ids.includes(special)))
}

function fitDraft(empire: Empire, draft: DesignDraft): void {
  for (let guard = 0; guard < 24; guard += 1) {
    const quote = quoteDesign(empire, draft)
    if (quote.legal) return
    const last = [...draft.weapons].reverse().find((mount) => mount.count > 0)
    if (last && last.count > 1) {
      last.count -= 1
      continue
    }
    if (draft.weapons.length > 1) {
      draft.weapons.pop()
      continue
    }
    if (draft.specials.length > 0) {
      draft.specials.pop()
      continue
    }
    if (draft.maneuver > 1) {
      draft.maneuver -= 1
      continue
    }
    if (draft.ecm > 0) {
      draft.ecm -= 1
      continue
    }
    if (draft.shield > 0) {
      draft.shield = Math.max(0, draft.shield - 1)
      continue
    }
    if (draft.computer > 1) {
      draft.computer -= 1
      continue
    }
    draft.armor = 'titanium'
  }
}

function pickHull(state: GameState, empire: Empire, rng: Rng): HullId {
  let v = rng.int(0, 11) + (HULL_DIFF[empire.raceId] ?? 0)
  if (humanHasSpecial(state, ['pulsar', 'ion-pulsar'])) v += 1
  v = Math.max(0, Math.min(11, v))
  let hull = HULL_TABLE[v] ?? 'medium'
  const prod = empireGross(state, empire.id)
  const construction = fieldLevel(empire, 'construction')
  if (hull === 'huge' && prod < 180 && construction < 18) hull = 'large'
  if (hull === 'large' && prod < 70 && construction < 8) hull = 'medium'
  return hull
}

function fillWarship(
  state: GameState,
  empire: Empire,
  rng: Rng,
  hull: HullId,
  bomber: boolean,
): DesignDraft {
  const options = designOptions(empire)
  const hi = hullIndex(hull)
  const computerChance = [10, 20, 35, 50][hi]!
  const shieldChance = [5, 15, 40, 70][hi]!
  const ecmChance = [2, 8, 20, 30][hi]!
  const manChance = [30, 20, 20, 15][hi]!
  const armorOddChance = [1, 2, 4, 8][hi]!

  const engine = pickFromBest(options.engines, rng, 60) ?? options.bestWarp
  const computer = pickFromBest(options.computers.filter((n) => n > 0), rng, computerChance) ?? options.bestComputer
  const shield = pickFromBest(options.shields.filter((n) => n > 0), rng, shieldChance) ?? 0
  const ecm = pickFromBest(options.ecms, rng, ecmChance) ?? 0
  let armor: string = options.bestArmor
  if (rng.int(1, 100) > armorOddChance && options.armors.length > 1) {
    armor = options.armors[Math.max(0, options.armors.length - 2)] ?? armor
  }
  const maneuver = Math.min(engine, pickFromBest([1, 2, 3, 4].filter((n) => n <= engine), rng, manChance) ?? 1)

  const specials: string[] = []
  const combatSpecials = options.specials.filter((id) => !id.startsWith('colony-') && id !== 'reserve-tanks' && id !== 'atmosphere')
  for (let slot = 0; slot < 3; slot += 1) {
    let chosen: string | null = null
    for (const special of combatSpecials) {
      if (specials.includes(special)) continue
      const chance = SPECIAL_CHANCE[special]?.[hi] ?? 0
      if (chance > 0 && rng.int(1, 100) <= chance) chosen = special
    }
    if (chosen) specials.push(chosen)
  }
  if (hull === 'large' || hull === 'huge') {
    if (!specials.includes('battle-scanner') && combatSpecials.includes('battle-scanner') && specials.length < 3) {
      specials.push('battle-scanner')
    }
    if (fieldLevel(empire, 'propulsion') >= 30 && !specials.includes('stabilizer') && combatSpecials.includes('stabilizer') && specials.length < 3) {
      specials.push('stabilizer')
    }
  }

  const avoidRange1 = humanHasSpecial(state, ['repulsor', 'dissipator'])
  const pool = options.weapons
    .filter((id) => (bomber ? isBomb(id) || WEAPON_BY_ID[id]?.kind === 'beam' : !isBomb(id)))
    .filter((id) => !(avoidRange1 && (WEAPON_BY_ID[id]?.range ?? 1) <= 1 && WEAPON_BY_ID[id]?.kind === 'beam'))
    .sort((a, b) => (WEAPON_BY_ID[b]?.level ?? 0) - (WEAPON_BY_ID[a]?.level ?? 0))

  const weapons: WeaponMount[] = []
  const slotChance2 = [0, 50, 75, 100][hi]!
  const slotChance3 = [0, 0, 50, 100][hi]!
  const slotChance4 = [0, 0, 25, 50][hi]!
  let slots = 1
  if (rng.int(1, 100) <= slotChance2) {
    slots = 2
    if (rng.int(1, 100) <= slotChance3) {
      slots = 3
      if (rng.int(1, 100) <= slotChance4) slots = 4
    }
  }
  if (hull !== 'small') slots = Math.max(slots, 2)

  const used = new Set<string>()
  if (bomber) {
    const bomb = pool.find((id) => isBomb(id)) ?? options.weapons.find((id) => isBomb(id))
    if (bomb) {
      used.add(bomb)
      const space = Math.floor(quoteDesign(empire, { name: 'b', hull, computer, shield, ecm, armor, engine, maneuver, weapons: [], specials }).spaceTotal * 0.45)
      const count = Math.max(1, maxWeaponCount(empire, hull, bomb, space))
      weapons.push({ id: bomb, count, heavy: false })
    }
  }

  const combatPool = pool.filter((id) => !isBomb(id) && !used.has(id))
  const percents = slots === 1 ? [100] : slots === 2 ? [70, 100] : slots === 3 ? [50, 55, 100] : [50, 50, 70, 100]
  for (let i = weapons.length; i < slots && combatPool.length > 0; i += 1) {
    const weapon = combatPool.shift()
    if (!weapon) break
    used.add(weapon)
    const space = Math.floor(quoteDesign(empire, { name: 'w', hull, computer, shield, ecm, armor, engine, maneuver, weapons, specials }).spaceTotal * 0.4)
    const fit = maxWeaponCount(empire, hull, weapon, Math.max(8, space))
    if (fit <= 0) continue
    const pct = percents[i] ?? 100
    const count = Math.max(1, Math.floor((fit * (rng.int(pct, 100))) / 100))
    weapons.push({ id: weapon, count, heavy: false })
  }
  if (weapons.length === 0) weapons.push({ id: 'laser', count: hull === 'small' ? 1 : 2, heavy: false })

  const draft: DesignDraft = {
    name: bomber ? `${hull[0]!.toUpperCase()}${hull.slice(1)} Bomber` : `${hull[0]!.toUpperCase()}${hull.slice(1)} Warship`,
    hull,
    computer,
    shield,
    ecm,
    armor,
    engine,
    maneuver,
    weapons,
    specials: specials.slice(0, 3),
  }
  fitDraft(empire, draft)
  return draft
}

function colonyDraft(empire: Empire): DesignDraft {
  const options = designOptions(empire)
  const specials = [bestColonySpecial(empire)]
  if (fieldLevel(empire, 'construction') > 5 && options.specials.includes('reserve-tanks')) specials.push('reserve-tanks')
  const draft: DesignDraft = {
    name: 'Colony Ship',
    hull: 'colony',
    computer: 0,
    shield: 0,
    ecm: 0,
    armor: options.bestArmor,
    engine: options.bestWarp,
    maneuver: 1,
    weapons: [],
    specials,
  }
  fitDraft(empire, draft)
  return draft
}

function commitDesign(state: GameState, empire: Empire, draft: DesignDraft, id: string): ShipDesign | null {
  const quoted = quoteDesign(empire, draft, id)
  if (!quoted.legal) return null
  quoted.designedYear = state.turn
  return quoted
}

function shipCountOf(state: GameState, empireId: string, designId: string): number {
  return state.fleets
    .filter((fleet) => fleet.ownerId === empireId)
    .reduce((sum, fleet) => sum + (fleet.ships[designId] ?? 0), 0)
}

function colonyDesign(empire: Empire): ShipDesign | undefined {
  return empire.designs.find((design) => design.specials.some((special) => special.startsWith('colony-')))
}

function bomberDesign(empire: Empire): ShipDesign | undefined {
  return empire.designs.find((design) => design.weapons[0] && isBomb(design.weapons[0].id))
}

/** Keep the live colony ship on the best controlled-environment base (1oom design_ship_base colony path). */
export function refitColonyShip(state: GameState, empire: Empire): void {
  const current = colonyDesign(empire)
  const want = bestColonySpecial(empire)
  if (current && colonyEnvOf(current.specials) === colonyEnvOf([want])) {
    if (fieldLevel(empire, 'construction') > 5 && !current.specials.includes('reserve-tanks') && designOptions(empire).specials.includes('reserve-tanks')) {
      const draft = colonyDraft(empire)
      const quoted = commitDesign(state, empire, draft, current.id)
      if (quoted) {
        quoted.cost = Math.max(500, quoted.cost)
        empire.designs = empire.designs.map((design) => (design.id === current.id ? quoted : design))
      }
    }
    return
  }
  const draft = colonyDraft(empire)
  const id = current?.id ?? 'colony'
  const quoted = commitDesign(state, empire, draft, id)
  if (!quoted) return
  quoted.cost = Math.max(500, quoted.cost)
  if (current) empire.designs = empire.designs.map((design) => (design.id === current.id ? quoted : design))
  else if (empire.designs.length < MAX_DESIGNS) empire.designs.push(quoted)
}

/**
 * 1oom game_ai_classic_turn_p2_do: scrap obsolete designs (and their ships),
 * then fill remaining slots with a colony ship, a bomber, and warships.
 */
export function designAiShips(state: GameState, empire: Empire, force = false): void {
  const rng = new Rng(state.rngState)
  empire.aiDesignCountdown = (empire.aiDesignCountdown ?? rng.int(9, 20)) - (force ? 99 : 1)
  refitColonyShip(state, empire)
  if (!force && (empire.aiDesignCountdown ?? 0) > 0) {
    state.rngState = rng.state
    return
  }
  empire.aiDesignCountdown = rng.int(9, 20)

  const ageLimit = state.turn < 100 ? 50 : 100
  for (const design of [...empire.designs]) {
    const age = state.turn - (design.designedYear ?? 1)
    if (age > ageLimit && empire.designs.length > 1) scrapEmpireDesign(state, empire, design.id)
  }

  const inUse = empire.designs.filter((design) => shipCountOf(state, empire.id, design.id) > 0)
  if (inUse.length > 4) {
    const oldest = [...empire.designs].sort((a, b) => (a.designedYear ?? 1) - (b.designedYear ?? 1))[0]
    if (oldest && oldest.id !== colonyDesign(empire)?.id) scrapEmpireDesign(state, empire, oldest.id)
  } else if (empire.designs.length > 1) {
    const unused = empire.designs.find((design) => shipCountOf(state, empire.id, design.id) === 0 && design.id !== 'colony' && !design.specials.some((s) => s.startsWith('colony-')))
    if (unused) scrapEmpireDesign(state, empire, unused.id)
  }

  let guard = 0
  while (empire.designs.length < MAX_DESIGNS && guard < 12) {
    guard += 1
    if (!colonyDesign(empire)) {
      const quoted = commitDesign(state, empire, colonyDraft(empire), `ai-${empire.id}-colony-${state.turn}`)
      if (quoted) {
        quoted.cost = Math.max(500, quoted.cost)
        empire.designs.push(quoted)
        continue
      }
    }
    if (!bomberDesign(empire)) {
      const hull = pickHull(state, empire, rng)
      const quoted = commitDesign(state, empire, fillWarship(state, empire, rng, hull, true), `ai-${empire.id}-bomb-${state.turn}-${guard}`)
      if (quoted) {
        empire.designs.push(quoted)
        continue
      }
    }
    let hull = pickHull(state, empire, rng)
    let quoted = commitDesign(state, empire, fillWarship(state, empire, rng, hull, false), `ai-${empire.id}-war-${state.turn}-${guard}`)
    if (!quoted) {
      for (const fallback of HULLS) {
        hull = fallback
        quoted = commitDesign(state, empire, fillWarship(state, empire, rng, hull, false), `ai-${empire.id}-war-${state.turn}-${guard}-${fallback}`)
        if (quoted) break
      }
    }
    if (!quoted) break
    empire.designs.push(quoted)
  }
  state.rngState = rng.state
}

export function newestWarships(empire: Empire): ShipDesign[] {
  return empire.designs
    .filter((design) => design.weapons.length > 0 && !design.specials.some((special) => special.startsWith('colony-')))
    .sort((a, b) => (b.designedYear ?? 0) - (a.designedYear ?? 0) || b.cost - a.cost)
}

export function colonyShipId(empire: Empire): string {
  return colonyDesign(empire)?.id ?? 'colony'
}
