import {
  HULL_WEAPON_SCALE,
  MAX_DESIGNS,
  WEAPON_BY_ID,
  type HullId,
  type ShipDesign,
  type WeaponDef,
  type WeaponMount,
} from '../data'
import { scrapEmpireDesign } from './aiScrap'
import { colonyEnvOf, designOptions, quoteDesign, type DesignDraft } from './design'
import { empireGross, empireShipMaintenance } from './query'
import { Rng } from './rng'
import { armorId, battleComputer, ecmLevel, shieldClass, warpOf } from './techEffects'
import type { Empire, GameState } from './types'

/**
 * OSG Ch.9 balanced fleet: "three to four different space superiority ship designs
 * ... one or two planet busters ... a colony ship design" and "only six different
 * ship designs in play at once" (also Help: Design, six slots).
 */
export type DesignRole = 'colony' | 'interceptor' | 'brawler' | 'missile' | 'bomber' | 'assault' | 'picket'

const ROLE_HULL: Record<Exclude<DesignRole, 'colony'>, HullId> = {
  interceptor: 'small',
  picket: 'medium',
  missile: 'medium',
  bomber: 'large',
  assault: 'large',
  brawler: 'large',
}

const ENV_ORDER = ['standard', 'barren', 'tundra', 'dead', 'inferno', 'toxic', 'radiated'] as const

function isBomb(id: string): boolean {
  const kind = WEAPON_BY_ID[id]?.kind
  return kind === 'bomb' || kind === 'bio'
}

function isMissile(id: string): boolean {
  const kind = WEAPON_BY_ID[id]?.kind
  return kind === 'missile' || kind === 'torpedo'
}

function isBeam(id: string): boolean {
  return WEAPON_BY_ID[id]?.kind === 'beam'
}

/** OSG Ch.9: keep a fingerprint of every ship-design tech so a breakthrough retriggers design. */
export function designTechKey(empire: Empire): string {
  const options = designOptions(empire)
  return [
    options.bestComputer,
    options.bestEcm,
    options.bestShield,
    options.bestArmor,
    options.bestWarp,
    options.weapons.slice().sort().join(','),
    options.specials.slice().sort().join(','),
    bestColonySpecial(empire),
  ].join('|')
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

function enemyShieldClass(state: GameState, empire: Empire): number {
  let best = 1
  for (const other of state.empires) {
    if (other.id === empire.id) continue
    best = Math.max(best, shieldClass(other) || 1)
    for (const design of other.designs) best = Math.max(best, design.shield)
  }
  return best
}

function enemyEcm(state: GameState, empire: Empire): number {
  let best = 0
  for (const other of state.empires) {
    if (other.id === empire.id) continue
    best = Math.max(best, ecmLevel(other))
  }
  return best
}

/**
 * OSG Ch.9 Shields / Weapons: a gun that cannot beat the target's shields wastes
 * the slot. Shield-halving beams stay useful when enemy Defense is high.
 */
export function weaponBeatsShield(weapon: WeaponDef, shield: number): boolean {
  const volley = Math.max(1, weapon.volley)
  const expected = ((weapon.min + weapon.max) / 2) * Math.max(1, weapon.shots) * volley
  if (weapon.halveShield) return expected > shield / 2 || weapon.max > shield / 2
  return weapon.max > shield || expected > shield
}

export function pickWeaponVsShield(ids: string[], shield: number, prefer: (weapon: WeaponDef) => number): string | null {
  const ranked = ids
    .map((id) => WEAPON_BY_ID[id])
    .filter((weapon): weapon is WeaponDef => Boolean(weapon))
    .map((weapon) => {
      let score = prefer(weapon) + weapon.level + weapon.max * Math.max(1, weapon.shots)
      if (!weaponBeatsShield(weapon, shield)) score *= 0.15
      if (weapon.halveShield && shield >= 5) score *= 1.35
      return { weapon, score }
    })
    .sort((a, b) => b.score - a.score)
  return ranked[0]?.weapon.id ?? ids[0] ?? null
}

function weaponFits(empire: Empire, hull: HullId, weaponId: string, count: number): boolean {
  return quoteDesign(empire, {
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
  }).legal
}

function maxWeaponCount(empire: Empire, hull: HullId, weaponId: string, spaceBudget: number): number {
  const def = WEAPON_BY_ID[weaponId]
  if (!def) return 0
  const unit = Math.max(1, def.size * HULL_WEAPON_SCALE[hull])
  let count = Math.max(1, Math.floor(spaceBudget / unit))
  while (count > 1 && !weaponFits(empire, hull, weaponId, count)) count -= 1
  return weaponFits(empire, hull, weaponId, count) ? count : 0
}

function fitDraft(empire: Empire, draft: DesignDraft): void {
  for (let guard = 0; guard < 28; guard += 1) {
    if (quoteDesign(empire, draft).legal) return
    const last = [...draft.weapons].reverse().find((mount) => mount.count > 0)
    if (last && last.count > 1) {
      last.count -= 1
      continue
    }
    if (draft.weapons.length > 1) {
      draft.weapons.pop()
      continue
    }
    if (draft.weapons[0] && draft.weapons[0].id !== 'laser' && WEAPON_BY_ID['laser']) {
      draft.weapons[0] = { id: 'laser', count: 1, heavy: false }
      continue
    }
    if (draft.specials.length > 1) {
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

function hullForRole(state: GameState, empire: Empire, role: Exclude<DesignRole, 'colony'>): HullId {
  const prod = empireGross(state, empire.id)
  let hull = ROLE_HULL[role]
  // OSG App. D: small ships early; larger hulls once the economy can pay for them.
  if (role === 'brawler' && prod >= 280) hull = 'huge'
  if ((hull === 'large' || hull === 'huge') && prod < 80) hull = 'medium'
  if (hull === 'huge' && prod < 180) hull = 'large'
  return hull
}

function roleSpecials(empire: Empire, role: DesignRole, hull: HullId): string[] {
  const have = new Set(designOptions(empire).specials)
  const pick: string[] = []
  const add = (id: string) => {
    if (have.has(id) && !pick.includes(id) && pick.length < 3) pick.push(id)
  }
  // OSG Ch.9 Specials: scanners and repair belong on large hulls; bombers want anti-missile gear.
  if (hull === 'large' || hull === 'huge') add('battle-scanner')
  if ((hull === 'large' || hull === 'huge') && have.has('damage-control')) add('damage-control')
  else if (hull !== 'small') add('repair')
  if (role === 'interceptor' || role === 'bomber' || role === 'assault') {
    add('stabilizer')
    add('nullifier')
  }
  if (role === 'brawler') add('beam-focus')
  if (role === 'missile') add('repulsor')
  if (role === 'picket') {
    add('dissipator')
    add('repulsor')
    add('interceptor')
  }
  if (role === 'bomber' || role === 'assault') {
    add('zyro')
    add('lightning')
    add('cloak')
  }
  if (role === 'brawler' || role === 'missile') add('battle-scanner')
  return pick
}

function roleWeapons(state: GameState, empire: Empire, role: DesignRole, hull: HullId): WeaponMount[] {
  const options = designOptions(empire)
  const shield = enemyShieldClass(state, empire)
  const weapons: WeaponMount[] = []
  const space = quoteDesign(empire, {
    name: 'space',
    hull,
    computer: options.bestComputer,
    shield: 0,
    ecm: 0,
    armor: 'titanium',
    engine: options.bestWarp,
    maneuver: 1,
    weapons: [],
    specials: [],
  }).spaceTotal

  const add = (id: string | null, budget: number) => {
    if (!id || weapons.some((mount) => mount.id === id)) return
    const count = Math.max(1, maxWeaponCount(empire, hull, id, budget))
    if (count > 0) weapons.push({ id, count, heavy: false })
  }

  if (role === 'bomber' || role === 'assault') {
    // OSG p.37: bombers load bombs (and biologicals) plus enough defenses and speed.
    const bombs = options.weapons.filter((id) => WEAPON_BY_ID[id]?.kind === 'bomb')
    const bios = options.weapons.filter((id) => WEAPON_BY_ID[id]?.kind === 'bio')
    add(pickWeaponVsShield(role === 'assault' && bios.length ? bios : bombs, 0, (w) => w.max * 2), space * 0.4)
    add(pickWeaponVsShield(options.weapons.filter(isBeam), shield, (w) => (w.halveShield ? 20 : 8) + w.range), space * 0.2)
    return weapons
  }

  if (role === 'missile') {
    add(pickWeaponVsShield(options.weapons.filter(isMissile), shield, (w) => w.range * 6 + w.tracking * 3), space * 0.35)
    add(pickWeaponVsShield(options.weapons.filter(isMissile), shield, (w) => w.level), space * 0.2)
    add(pickWeaponVsShield(options.weapons.filter(isBeam), shield, (w) => w.range), space * 0.12)
    return weapons
  }

  if (role === 'picket') {
    // OSG Ch.9: multifire, streaming, and scatter packs punish swarms of small ships.
    add(
      pickWeaponVsShield(options.weapons.filter((id) => isBeam(id) || isMissile(id)), shield, (w) => (w.shots > 1 || w.stream || w.volley > 1 ? 30 : 4)),
      space * 0.35,
    )
    add(pickWeaponVsShield(options.weapons.filter(isBeam), shield, (w) => w.shots * 4), space * 0.2)
    return weapons
  }

  // Beam brawler / interceptor: close-range beams that can crack current shields.
  add(pickWeaponVsShield(options.weapons.filter(isBeam), shield, (w) => (w.halveShield ? 16 : 10) + w.max), space * 0.4)
  if (hull !== 'small') {
    add(pickWeaponVsShield(options.weapons.filter(isBeam), shield, (w) => w.shots * 5 + (w.stream ? 8 : 0)), space * 0.2)
    // OSG Ch.9: long-range beam ships keep one short-range gun for shoot-and-scoot.
    const longRange = weapons.some((mount) => (WEAPON_BY_ID[mount.id]?.range ?? 1) > 1)
    if (longRange) add(options.weapons.includes('laser') ? 'laser' : pickWeaponVsShield(options.weapons.filter(isBeam), shield, () => 1), space * 0.08)
  }
  if (weapons.length === 0) add(options.weapons.find((id) => !isBomb(id)) ?? 'laser', space * 0.3)
  return weapons
}

function draftForRole(state: GameState, empire: Empire, role: DesignRole): DesignDraft {
  const options = designOptions(empire)
  if (role === 'colony') {
    // OSG p.39 / p.188: colony ships take the fastest engine and best controlled environment.
    const specials = [bestColonySpecial(empire)]
    if (options.specials.includes('reserve-tanks')) specials.push('reserve-tanks')
    return {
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
  }

  const hull = hullForRole(state, empire, role)
  /**
   * OSG Ch.9 Battle Computers: do not skimp on armed ships.
   * ECM: bombers want ECM plus anti-missile specials; small beam ships lean on maneuver.
   * Shields: short-range / large hulls want max shields; long-range and small hulls deemphasize them.
   * Armor: best or second-best on any combat hull.
   * Engines: colony, raiders, small beam ships, and bombers take the fastest drive.
   * Maneuver: beam ships and bombers want high combat speed; missile boats need less.
   */
  const computer = Math.max(1, options.bestComputer)
  const enemyJam = enemyEcm(state, empire)
  let shield = options.bestShield
  if (role === 'interceptor' || role === 'missile') shield = hull === 'small' ? 0 : Math.max(0, options.bestShield > 1 ? options.shields[Math.max(0, options.shields.length - 2)] ?? 0 : options.bestShield)
  if (role === 'brawler' || role === 'picket' || hull === 'large' || hull === 'huge') shield = options.bestShield
  let ecm = options.bestEcm
  if (role === 'interceptor') ecm = Math.min(options.bestEcm, Math.max(0, enemyJam > 0 ? options.bestEcm : Math.floor(options.bestEcm / 2)))
  if (role === 'bomber' || role === 'assault' || role === 'picket') ecm = options.bestEcm
  const armor = options.bestArmor
  const engine = options.bestWarp
  let maneuver = 1
  if (role === 'interceptor' || role === 'bomber' || role === 'assault') maneuver = Math.min(engine, 4)
  else if (role === 'brawler' || role === 'picket') maneuver = Math.min(engine, hull === 'huge' ? 2 : 3)
  else maneuver = Math.min(engine, 2)

  const draft: DesignDraft = {
    name: roleName(role, hull),
    hull,
    computer,
    shield,
    ecm,
    armor,
    engine,
    maneuver,
    weapons: roleWeapons(state, empire, role, hull),
    specials: roleSpecials(empire, role, hull),
  }
  fitDraft(empire, draft)
  return draft
}

function roleName(role: DesignRole, hull: HullId): string {
  const hullName = hull[0]!.toUpperCase() + hull.slice(1)
  if (role === 'interceptor') return `${hullName} Interceptor`
  if (role === 'brawler') return `${hullName} Brawler`
  if (role === 'missile') return `${hullName} Missile Boat`
  if (role === 'bomber') return `${hullName} Bomber`
  if (role === 'assault') return `${hullName} Assault`
  if (role === 'picket') return `${hullName} Picket`
  return 'Colony Ship'
}

export function designRoleOf(design: ShipDesign): DesignRole {
  if (design.specials.some((special) => special.startsWith('colony-'))) return 'colony'
  if (design.weapons.some((mount) => WEAPON_BY_ID[mount.id]?.kind === 'bio')) return 'assault'
  if (design.weapons[0] && isBomb(design.weapons[0].id)) return 'bomber'
  if (design.weapons.some((mount) => isMissile(mount.id)) && !design.weapons.some((mount) => isBeam(mount.id) && (WEAPON_BY_ID[mount.id]?.max ?? 0) >= 12)) {
    return 'missile'
  }
  if (design.weapons.some((mount) => (WEAPON_BY_ID[mount.id]?.shots ?? 1) > 1 || WEAPON_BY_ID[mount.id]?.stream)) return 'picket'
  if (design.hull === 'small') return 'interceptor'
  return 'brawler'
}

/** Combat value per BC. Used to scrap the weakest obsolete design when slots are full. */
export function designCombatValue(design: ShipDesign): number {
  let weapons = 0
  for (const mount of design.weapons) {
    const def = WEAPON_BY_ID[mount.id]
    if (!def) continue
    weapons += ((def.min + def.max) / 2) * Math.max(1, def.shots) * Math.max(1, def.volley) * mount.count
  }
  const defense = design.hp + design.shield * 4 + design.beamDef + design.missileDef
  return (weapons * (1 + design.computer * 0.15) + defense) / Math.max(1, design.cost)
}

function desiredRoles(state: GameState, empire: Empire): DesignRole[] {
  const options = designOptions(empire)
  const roles: DesignRole[] = ['colony', 'interceptor', 'brawler']
  if (options.weapons.some(isMissile)) roles.push('missile')
  if (options.weapons.some((id) => WEAPON_BY_ID[id]?.kind === 'bomb')) roles.push('bomber')
  const contacted = state.empires.some((other) => other.id !== empire.id)
  if (contacted) roles.push('picket')
  if (options.weapons.some((id) => WEAPON_BY_ID[id]?.kind === 'bio')) roles.push('assault')
  return roles.slice(0, MAX_DESIGNS)
}

function fillRemainingWeapons(empire: Empire, draft: DesignDraft): void {
  for (let guard = 0; guard < 40; guard += 1) {
    const mount = draft.weapons[0]
    if (!mount) return
    mount.count += 1
    if (!quoteDesign(empire, draft).legal) {
      mount.count -= 1
      return
    }
  }
}

function commitDesign(state: GameState, empire: Empire, draft: DesignDraft, id: string): ShipDesign | null {
  fitDraft(empire, draft)
  fillRemainingWeapons(empire, draft)
  const quoted = quoteDesign(empire, draft, id)
  if (!quoted.legal) return null
  quoted.designedYear = state.turn
  if (draft.hull === 'colony') quoted.cost = Math.max(500, quoted.cost)
  return quoted
}

function colonyDesign(empire: Empire): ShipDesign | undefined {
  return empire.designs.find((design) => designRoleOf(design) === 'colony')
}

function noteCreated(empire: Empire): void {
  empire.aiDesignsCreated = (empire.aiDesignsCreated ?? 0) + 1
}

function noteScrapped(empire: Empire): void {
  empire.aiDesignsScrapped = (empire.aiDesignsScrapped ?? 0) + 1
}

function scrapTracked(state: GameState, empire: Empire, designId: string): void {
  const before = empire.designs.length
  scrapEmpireDesign(state, empire, designId)
  if (empire.designs.length < before) noteScrapped(empire)
}

/** OSG p.39: upgrade the colony ship as soon as a faster engine or better environment tech appears. */
export function refitColonyShip(state: GameState, empire: Empire): void {
  const current = colonyDesign(empire)
  const draft = draftForRole(state, empire, 'colony')
  const id = current?.id ?? 'colony'
  const quoted = commitDesign(state, empire, draft, id)
  if (!quoted) return
  if (current) {
    const same =
      colonyEnvOf(current.specials) === colonyEnvOf(quoted.specials) &&
      current.engine === quoted.engine &&
      current.specials.includes('reserve-tanks') === quoted.specials.includes('reserve-tanks')
    if (same) return
    empire.designs = empire.designs.map((design) => (design.id === current.id ? quoted : design))
    return
  }
  if (empire.designs.length < MAX_DESIGNS) {
    empire.designs.push(quoted)
    noteCreated(empire)
  }
}

function shipsOf(state: GameState, empireId: string, designId: string): number {
  return state.fleets.filter((fleet) => fleet.ownerId === empireId).reduce((sum, fleet) => sum + (fleet.ships[designId] ?? 0), 0)
}

function worstObsolete(state: GameState, empire: Empire, keepRoles: Set<DesignRole>): ShipDesign | undefined {
  const starter = empire.designs.find((design) => design.id === 'scout' || design.id === 'fighter')
  if (starter && shipsOf(state, empire.id, starter.id) === 0) return starter
  const liveCombat = empire.designs.filter((design) => design.weapons.length > 0 && shipsOf(state, empire.id, design.id) > 0)
  const scored = empire.designs
    .filter((design) => designRoleOf(design) !== 'colony')
    .filter((design) => liveCombat.length > 1 || shipsOf(state, empire.id, design.id) === 0 || design.id === 'scout' || design.id === 'fighter')
    .map((design) => {
      const role = designRoleOf(design)
      const redundant = !keepRoles.has(role) || empire.designs.filter((item) => designRoleOf(item) === role).length > 1
      const stale =
        design.computer < battleComputer(empire) ||
        design.engine < warpOf(empire) ||
        design.armor !== armorId(empire) ||
        (design.hull !== 'small' && design.shield < shieldClass(empire) && role !== 'missile')
      const unused = shipsOf(state, empire.id, design.id) === 0 ? 3 : 0
      return { design, value: designCombatValue(design) - (redundant ? 2 : 0) - (stale ? 1 : 0) - unused }
    })
    .sort((a, b) => a.value - b.value)
  return scored[0]?.design ?? starter
}

function maintenanceHeavy(state: GameState, empire: Empire): boolean {
  const gross = Math.max(1, empireGross(state, empire.id))
  // OSG p.83 / p.186: retire old designs when maintenance reaches 15–20% of gross income.
  return empireShipMaintenance(state, empire.id) / gross >= 0.15
}

function roleNeedsUpgrade(state: GameState, empire: Empire, role: DesignRole): boolean {
  const current = empire.designs.find((design) => designRoleOf(design) === role)
  if (!current) return true
  const draft = draftForRole(state, empire, role)
  const candidate = commitDesign(state, empire, draft, 'candidate')
  if (!candidate) return false
  if (role === 'colony') return false
  // OSG p.186: keep older designs in production unless the new one is clearly better.
  return designCombatValue(candidate) > designCombatValue(current) * 1.35
}

/**
 * Guide-driven AI design: always use the best current tech, fill role templates,
 * and re-evaluate on research as well as the classic 9–20 turn cycle.
 */
export function designAiShips(state: GameState, empire: Empire, force = false): void {
  const rng = new Rng(state.rngState)
  const techKey = designTechKey(empire)
  const techChanged = empire.aiDesignTechKey !== techKey
  empire.aiDesignCountdown = (empire.aiDesignCountdown ?? rng.int(9, 20)) - (force ? 99 : 1)
  refitColonyShip(state, empire)
  if (!force && !techChanged && (empire.aiDesignCountdown ?? 0) > 0 && empire.designs.length >= 3) {
    state.rngState = rng.state
    return
  }
  empire.aiDesignCountdown = rng.int(9, 20)
  empire.aiDesignTechKey = techKey

  const roles = desiredRoles(state, empire)
  const keep = new Set(roles)
  const replaceExisting = force || techChanged

  if (maintenanceHeavy(state, empire) && empire.designs.length > 2) {
    const scrap = worstObsolete(state, empire, keep)
    if (scrap) scrapTracked(state, empire, scrap.id)
  }

  for (const role of roles) {
    const hasRole = empire.designs.some((design) => designRoleOf(design) === role)
    if (hasRole && (!replaceExisting || !roleNeedsUpgrade(state, empire, role))) continue
    if (empire.designs.length >= MAX_DESIGNS) {
      const scrap = worstObsolete(state, empire, keep)
      if (!scrap) break
      scrapTracked(state, empire, scrap.id)
    }
    if (empire.designs.length >= MAX_DESIGNS) break
    const quoted = commitDesign(state, empire, draftForRole(state, empire, role), `ai-${empire.id}-${role}-${state.turn}`)
    if (!quoted) continue
    const existing = empire.designs.find((design) => designRoleOf(design) === role && role !== 'colony')
    if (existing && designCombatValue(quoted) > designCombatValue(existing) * 1.35) {
      scrapTracked(state, empire, existing.id)
    }
    if (empire.designs.length < MAX_DESIGNS) {
      empire.designs.push(quoted)
      noteCreated(empire)
    }
  }

  // OSG p.188: scrap scouts once they cease to be useful, but only after replacements exist.
  const replacementShips = empire.designs
    .filter((design) => design.id !== 'scout' && design.id !== 'fighter' && design.weapons.length > 0)
    .some((design) => state.fleets.some((fleet) => fleet.ownerId === empire.id && (fleet.ships[design.id] ?? 0) > 0))
  if (replacementShips) {
    for (const id of ['scout', 'fighter']) {
      if (empire.designs.some((design) => design.id === id) && empire.designs.length > 2) scrapTracked(state, empire, id)
    }
  }

  state.rngState = rng.state
}

export function newestWarships(empire: Empire): ShipDesign[] {
  return empire.designs
    .filter((design) => design.weapons.length > 0 && designRoleOf(design) !== 'colony')
    .sort((a, b) => designCombatValue(b) - designCombatValue(a) || (b.designedYear ?? 0) - (a.designedYear ?? 0))
}

export function colonyShipId(empire: Empire): string {
  return colonyDesign(empire)?.id ?? 'colony'
}

