import { COMPONENT_BY_ID, GUARDIAN_EMPIRE_ID, HULL_BY_ID, INVADER_EMPIRE_ID, INVADER_UNITS, MONSTER_BY_ID, MONSTER_EMPIRE_ID, isBeamWeapon, isInvaderUnitKind, isMissileWeapon, isMonsterKind, isOrbitalStationKind, missileTechTier, orbitalStationTier } from '../data'
import type { ComponentId, HullId } from '../data'
import { bankCombatStats, designBanks, normalizeDesign } from './design'
import { grantCrisisVictory } from './invaders'
import { grantVaultReward } from './monsters'
import { Rng } from './rng'
import { captureColonyWorld } from './assault'
import { hasTreaty } from './diplomacy'
import { admiralBonus, designStats, empireById, logLine, starById } from './query'
import { isHostileNpc, techEffects } from './techEffects'
import type { CombatFx, CombatMount, CombatObstacle, CombatShip, CombatState, Fleet, GameState, ShipDesign } from './types'

export const COMBAT_WIDTH = 22
export const COMBAT_HEIGHT = 14
const ATTACKER_COLS = [1, 2, 3]
const DEFENDER_COLS = [18, 19, 20]
const ORBITAL_COL = 21
const TRACTOR_RANGE = COMPONENT_BY_ID.tractorBeam.range ?? 7

function hashStar(starId: string): number {
  let h = 2166136261
  for (let i = 0; i < starId.length; i += 1) {
    h ^= starId.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function tacticalMoveFor(hullId: HullId, driveSpeed: number, admiralSpeed: number): number {
  const hull = HULL_BY_ID[hullId]
  const driveBonus = driveSpeed >= 1.6 ? 1 : 0
  const admiralBonus = admiralSpeed > 0 ? 1 : 0
  return Math.max(2, Math.min(hull.tacticalMoveMax, hull.tacticalMove + driveBonus + admiralBonus))
}

function formationRows(height: number): number[] {
  const mid = Math.floor((height - 1) / 2)
  const rows = [mid]
  for (let d = 1; rows.length < height; d += 1) {
    if (mid - d >= 0) rows.push(mid - d)
    if (mid + d < height) rows.push(mid + d)
  }
  return rows
}

function formationSlot(index: number, cols: number[], height: number): { x: number; y: number } {
  const rows = formationRows(height)
  const col = cols[Math.min(cols.length - 1, Math.floor(index / height))]!
  const y = rows[index % height]!
  return { x: col, y }
}

function cellKey(x: number, y: number) {
  return `${x},${y}`
}

function blockedByObstacle(combat: CombatState, x: number, y: number) {
  return (combat.obstacles ?? []).some((o) => o.x === x && o.y === y)
}

function inBounds(combat: CombatState, x: number, y: number) {
  return x >= 0 && y >= 0 && x < combat.width && y < combat.height
}

function neighbors(x: number, y: number): { x: number; y: number }[] {
  return [
    { x: x + 1, y },
    { x: x - 1, y },
    { x, y: y + 1 },
    { x, y: y - 1 },
  ]
}

export function combatPathCost(combat: CombatState, fromX: number, fromY: number, toX: number, toY: number, ignoreId?: string): number {
  if (fromX === toX && fromY === toY) return 0
  if (!inBounds(combat, toX, toY) || blockedByObstacle(combat, toX, toY) || occupied(combat, toX, toY, ignoreId)) return Infinity
  const seen = new Set<string>([cellKey(fromX, fromY)])
  const queue: { x: number; y: number; d: number }[] = [{ x: fromX, y: fromY, d: 0 }]
  while (queue.length) {
    const cur = queue.shift()!
    for (const next of neighbors(cur.x, cur.y)) {
      if (!inBounds(combat, next.x, next.y)) continue
      const key = cellKey(next.x, next.y)
      if (seen.has(key)) continue
      if (blockedByObstacle(combat, next.x, next.y)) continue
      if (!(next.x === toX && next.y === toY) && occupied(combat, next.x, next.y, ignoreId)) continue
      if (next.x === toX && next.y === toY) return cur.d + 1
      seen.add(key)
      queue.push({ x: next.x, y: next.y, d: cur.d + 1 })
    }
  }
  return Infinity
}

export function combatReachable(combat: CombatState, ship: CombatShip): { x: number; y: number }[] {
  const cells: { x: number; y: number }[] = []
  if (ship.moveLeft <= 0 || ship.immobilized) return cells
  const seen = new Set<string>([cellKey(ship.x, ship.y)])
  const queue: { x: number; y: number; d: number }[] = [{ x: ship.x, y: ship.y, d: 0 }]
  while (queue.length) {
    const cur = queue.shift()!
    for (const next of neighbors(cur.x, cur.y)) {
      if (!inBounds(combat, next.x, next.y)) continue
      const key = cellKey(next.x, next.y)
      if (seen.has(key)) continue
      if (blockedByObstacle(combat, next.x, next.y) || occupied(combat, next.x, next.y, ship.id)) continue
      const dist = cur.d + 1
      if (dist > ship.moveLeft) continue
      seen.add(key)
      cells.push(next)
      queue.push({ x: next.x, y: next.y, d: dist })
    }
  }
  return cells
}

function placeAsteroids(starId: string, taken: Set<string>): CombatObstacle[] {
  const rng = hashStar(starId)
  const count = 3 + (rng % 3)
  const obstacles: CombatObstacle[] = []
  let cursor = rng
  let guard = 0
  while (obstacles.length < count && guard < 80) {
    guard += 1
    cursor = Math.imul(cursor ^ (cursor >>> 13), 1274126177) >>> 0
    const x = 6 + (cursor % 10)
    cursor = Math.imul(cursor ^ (cursor >>> 11), 1597334677) >>> 0
    const y = 2 + (cursor % 10)
    const key = cellKey(x, y)
    if (taken.has(key)) continue
    taken.add(key)
    obstacles.push({ x, y })
  }
  return obstacles
}

function emptyMount(id: ComponentId, fallbackDamage: number, fallbackRange: number): CombatMount {
  const def = COMPONENT_BY_ID[id]
  return {
    id,
    name: def?.name ?? 'Guns',
    damage: def?.damage ?? fallbackDamage,
    range: def?.range ?? fallbackRange,
    missile: isMissileWeapon(id),
    fired: false,
    count: 1,
    shots: 1,
    mods: [],
    armorPiercing: false,
    pointDefense: false,
    arc360: false,
    autoFire: false,
    beam: isBeamWeapon(id),
  }
}

function mountsFromWeapons(ids: ComponentId[], fallbackDamage: number, fallbackRange: number): CombatMount[] {
  const weapons = ids.length > 0 ? ids : (['laser'] as ComponentId[])
  return weapons.map((id) => emptyMount(id, fallbackDamage, fallbackRange))
}

function mountsFromDesign(design: ShipDesign | undefined, fallbackDamage: number, fallbackRange: number, combatBonus: number): CombatMount[] {
  if (!design) return mountsFromWeapons(['laser'], fallbackDamage, fallbackRange)
  const next = normalizeDesign(design)
  const banks = designBanks(next)
  if (banks.length === 0) return next.hullId === 'colony' || next.hullId === 'outpost' ? [] : mountsFromWeapons(['laser'], fallbackDamage, fallbackRange)
  const focus = next.specials.includes('highEnergyFocus')
  return banks.map((bank) => {
    const stats = bankCombatStats(bank, focus, combatBonus)
    const def = COMPONENT_BY_ID[bank.weaponId]
    const label = bank.count > 1 ? `${def.name} ×${bank.count}` : def.name
    return {
      id: bank.weaponId,
      name: label,
      damage: stats.damage,
      range: stats.range,
      missile: isMissileWeapon(bank.weaponId),
      fired: false,
      count: bank.count,
      shots: stats.shots,
      mods: bank.mods,
      armorPiercing: bank.mods.includes('armorPiercing'),
      pointDefense: bank.mods.includes('pointDefense'),
      arc360: bank.mods.includes('arc360'),
      autoFire: bank.mods.includes('autoFire'),
      beam: isBeamWeapon(bank.weaponId),
    }
  })
}

function flankingPenalty(ship: CombatShip, target: CombatShip, mount: CombatMount): number {
  if (mount.arc360) return 0
  const dx = ship.x - target.x
  if (target.empireId === ship.empireId) return 0
  const targetFacesRight = target.x <= 10
  const behind = targetFacesRight ? dx > 0 : dx < 0
  return behind ? 0.12 : 0
}

function npcCombatShip(
  fleet: Fleet,
  ship: Fleet['ships'][number],
  x: number,
  y: number,
  def: { name: string; shields: number; damage: number; range: number; move: number },
  armor: number,
): CombatShip {
  const move = def.move
  return {
    id: `cbt-${ship.id}`,
    shipId: ship.id,
    empireId: fleet.empireId,
    hullId: ship.hullId,
    unitKind: ship.unitKind ?? 'ship',
    name: def.name,
    x,
    y,
    hp: ship.hp,
    maxHp: ship.maxHp,
    shields: def.shields,
    maxShields: def.shields,
    damage: def.damage,
    range: def.range,
    move,
    moveLeft: move,
    weapon: 'plasma',
    mounts: mountsFromWeapons(['plasma'], def.damage, def.range),
    chassisStyle: 0,
    accuracy: 0.78,
    ecm: 0.04,
    armor,
    initiative: move * 10 + 4,
    moved: false,
    fired: false,
    acted: false,
    cloaked: false,
    cloakReady: false,
    repair: 0,
    tractor: false,
    immobilized: false,
    firstStrike: false,
  }
}

function combatShipFromFleet(state: GameState, fleet: Fleet, shipIndex: number, x: number, y: number): CombatShip {
  const ship = fleet.ships[shipIndex]!
  const kind = ship.unitKind ?? 'ship'
  if (isInvaderUnitKind(kind)) {
    const def = INVADER_UNITS[kind]
    const armor = kind === 'rift' ? 4 : kind === 'raider' ? 1 : kind === 'invaderCruiser' ? 2 : 3
    return npcCombatShip(fleet, ship, x, y, def, armor)
  }
  if (isMonsterKind(kind)) {
    const def = MONSTER_BY_ID[kind]
    return npcCombatShip(fleet, ship, x, y, def, kind === 'guardian' || kind === 'amoeba' ? 3 : 1)
  }
  const empire = empireById(state, fleet.empireId)
  const design = empire.designs.find((d) => d.id === ship.designId)
  const stats = design
    ? designStats(design, empire)
    : { hp: ship.maxHp, shields: 4, damage: 4, range: 8, speed: 2, armor: 0, cloak: false, repair: 0, tractor: false, hit: 0, chassisStyle: 0 as const }
  const fx = techEffects(empire)
  const admiral = admiralBonus(state, fleet)
  const weapon = design?.weapons[0] ?? 'laser'
  const cloak = Boolean(stats.cloak)
  const drive = design ? COMPONENT_BY_ID[design.drive] : undefined
  const move = tacticalMoveFor(ship.hullId, drive?.speed ?? 1, admiral.speed)
  const mounts = mountsFromDesign(design, stats.damage, stats.range, empire.bonuses.combat ?? 1)
  const range = mounts.reduce((max, m) => Math.max(max, m.range), stats.range)
  return {
    id: `cbt-${ship.id}`,
    shipId: ship.id,
    empireId: fleet.empireId,
    hullId: ship.hullId,
    chassisStyle: stats.chassisStyle ?? 0,
    unitKind: 'ship',
    name: design?.name ?? ship.hullId,
    x,
    y,
    hp: ship.hp,
    maxHp: ship.maxHp,
    shields: stats.shields,
    maxShields: stats.shields,
    damage: stats.damage * (empire.factionId === 'varkhul' ? 1.25 : 1) * (1 + admiral.attack),
    range,
    move,
    moveLeft: move,
    weapon,
    mounts,
    accuracy: fx.accuracy + (stats.hit ?? 0),
    ecm: fx.ecm + admiral.defense * 0.25,
    armor: stats.armor + Math.round(admiral.defense * 4),
    initiative: move * 10 + (cloak ? 8 : 0) + Math.round(stats.speed),
    moved: false,
    fired: false,
    acted: false,
    cloaked: cloak,
    cloakReady: cloak,
    repair: stats.repair ?? 0,
    tractor: Boolean(stats.tractor),
    immobilized: false,
    firstStrike: cloak,
  }
}

function orbitalShip(
  colonyId: string,
  empireId: string,
  index: number,
  kind: 'starbase' | 'battlestation' | 'starFortress' | 'missileBase',
  y: number,
  techs: string[],
): CombatShip {
  const station = isOrbitalStationKind(kind)
  const fortress = kind === 'starFortress'
  const battle = kind === 'battlestation'
  const shields = station ? (fortress ? 34 : battle ? 26 : 18) + (techs.includes('shields2') ? 8 : 0) : 8
  const mounts = station
    ? mountsFromWeapons(
        fortress ? ['fusionLance', 'missileRack', 'fighterBay'] : battle ? ['fusionLance', 'missileRack'] : ['fusionLance', 'missileRack'],
        fortress ? 16 : battle ? 13 : 10,
        fortress ? 12 : battle ? 10 : 9,
      )
    : mountsFromWeapons(['missileRack'], 6, 16)
  if (!station) {
    const rack = mounts[0]
    if (rack) {
      rack.count = 2 + missileTechTier(techs)
      rack.shots = rack.count
      rack.name = `Missile Base ×${rack.count}`
    }
  }
  const hp = fortress ? 92 : battle ? 68 : station ? 48 : 22
  return {
    id: `cbt-${kind}-${colonyId}-${index}`,
    shipId: `${kind}-${colonyId}-${index}`,
    empireId,
    hullId: fortress ? 'titan' : station ? 'battleship' : 'destroyer',
    chassisStyle: station ? 3 : 0,
    unitKind: kind,
    name: fortress ? 'Star Fortress' : battle ? 'Battle Station' : station ? 'Star Base' : 'Missile Base',
    x: ORBITAL_COL,
    y,
    hp,
    maxHp: hp,
    shields,
    maxShields: shields,
    damage: fortress ? 16 : battle ? 13 : station ? 10 : 6,
    range: mounts.reduce((max, m) => Math.max(max, m.range), 8),
    move: 0,
    moveLeft: 0,
    weapon: station ? 'fusionLance' : 'missileRack',
    mounts,
    accuracy: 0.8,
    ecm: 0.02,
    armor: fortress ? 6 : battle ? 4 : station ? 3 : 1,
    initiative: 6,
    moved: true,
    fired: false,
    acted: false,
    cloaked: false,
    cloakReady: false,
    repair: fortress ? 4 : battle ? 3 : station ? 2 : 0,
    tractor: false,
    immobilized: true,
    firstStrike: false,
  }
}

function orbitalDefenders(state: GameState, starId: string, empireId: string): CombatShip[] {
  const colony = state.colonies.find((c) => c.starId === starId && c.empireId === empireId)
  if (!colony) return []
  const empire = empireById(state, empireId)
  const ships: CombatShip[] = []
  const mid = Math.floor((COMBAT_HEIGHT - 1) / 2)
  const station = orbitalStationTier(colony.buildings)
  if (station) {
    ships.push(orbitalShip(colony.id, empireId, 0, station, mid, empire.techs))
  }
  const missiles = colony.buildings.filter((b) => b === 'missile').length
  for (let i = 0; i < missiles; i += 1) {
    const y = Math.max(0, Math.min(COMBAT_HEIGHT - 1, mid + (i % 2 === 0 ? -(i + 1) : i)))
    ships.push(orbitalShip(colony.id, empireId, i, 'missileBase', y, empire.techs))
  }
  return ships
}

function living(combat: CombatState, empireId?: string) {
  return combat.ships.filter((s) => s.hp > 0 && (empireId ? s.empireId === empireId : true))
}

function occupied(combat: CombatState, x: number, y: number, ignore?: string) {
  return combat.ships.some((s) => s.hp > 0 && s.x === x && s.y === y && s.id !== ignore) || blockedByObstacle(combat, x, y)
}

function pushFx(combat: CombatState, fx: Omit<CombatFx, 'seq'>) {
  combat.fxSeq += 1
  combat.lastFx = { ...fx, seq: combat.fxSeq }
}

export function combatHitChance(ship: CombatShip, target: CombatShip, dist = 1, range = ship.range, mount?: CombatMount): number {
  const cloakPenalty = target.cloaked ? 0.28 : 0
  const firstStrike = ship.firstStrike && !ship.fired ? 0.12 : 0
  const falloff = range > 1 ? Math.max(0, (dist - 1) / range) * 0.32 : 0
  const flank = mount ? flankingPenalty(ship, target, mount) : 0
  const pd = mount?.pointDefense && (target.hullId === 'scout' || target.hullId === 'destroyer' || target.unitKind === 'missileBase' || target.move >= 6) ? 0.16 : 0
  return Math.max(0.18, Math.min(0.95, ship.accuracy + firstStrike + pd - target.ecm - cloakPenalty - falloff - flank))
}

export function combatExpectedDamage(ship: CombatShip, target: CombatShip, mount?: CombatMount): number {
  const raw = (mount?.damage ?? ship.damage) * (ship.firstStrike ? 1.2 : 1)
  const afterShield = Math.max(0, raw - target.shields)
  if (afterShield <= 0) return 0
  return Math.max(1, afterShield - target.armor)
}

function sortInitiative(combat: CombatState) {
  combat.initiativeOrder = living(combat)
    .slice()
    .sort((a, b) => b.initiative - a.initiative || a.name.localeCompare(b.name))
    .map((s) => s.id)
}

function activeShip(combat: CombatState): CombatShip | undefined {
  return combat.ships.find((s) => s.id === combat.activeShipId && s.hp > 0)
}

function beginRound(state: GameState) {
  const combat = state.combat
  if (!combat || combat.winnerEmpireId) return
  combat.round += 1
  for (const ship of combat.ships) {
    if (ship.hp <= 0) continue
    ship.acted = false
    ship.fired = false
    ship.moved = ship.move <= 0
    ship.moveLeft = ship.immobilized ? 0 : ship.move
    ship.shields = Math.min(ship.maxShields, ship.shields + 2)
    for (const mount of ship.mounts) mount.fired = false
    if (ship.repair > 0) {
      ship.hp = Math.min(ship.maxHp, ship.hp + ship.repair)
    }
    if (ship.cloakReady) ship.cloaked = true
    ship.immobilized = false
    ship.firstStrike = ship.cloakReady
  }
  sortInitiative(combat)
  combat.log.unshift(`Round ${combat.round}: initiative locked.`)
  activateNext(state, true)
}

function activateNext(state: GameState, fromStart = false) {
  const combat = state.combat
  if (!combat || combat.winnerEmpireId) return
  if (!fromStart) {
    const current = combat.ships.find((s) => s.id === combat.activeShipId)
    if (current) current.acted = true
  }
  const nextId = combat.initiativeOrder.find((id) => {
    const ship = combat.ships.find((s) => s.id === id)
    return Boolean(ship && ship.hp > 0 && !ship.acted)
  })
  if (!nextId) {
    beginRound(state)
    return
  }
  const ship = combat.ships.find((s) => s.id === nextId)!
  combat.activeShipId = ship.id
  combat.activeEmpireId = ship.empireId
  combat.selectedShipId = ship.id
  combat.targetShipId = null
  if (ship.empireId !== state.playerEmpireId) {
    runAiShip(state, ship.id)
    if (state.combat && !state.combat.winnerEmpireId) activateNext(state)
  }
}

export function startCombat(state: GameState, starId: string, attackerId: string, defenderId: string) {
  const atkFleets = state.fleets.filter((f) => f.starId === starId && f.empireId === attackerId)
  const defFleets = state.fleets.filter((f) => f.starId === starId && f.empireId === defenderId)
  const ships: CombatShip[] = []
  const taken = new Set<string>()
  const placeFleet = (fleets: Fleet[], cols: number[]) => {
    let index = 0
    for (const fleet of fleets) {
      fleet.ships.forEach((_, i) => {
        let slot = formationSlot(index, cols, COMBAT_HEIGHT)
        let guard = 0
        while (taken.has(cellKey(slot.x, slot.y)) && guard < 40) {
          index += 1
          slot = formationSlot(index, cols, COMBAT_HEIGHT)
          guard += 1
        }
        taken.add(cellKey(slot.x, slot.y))
        ships.push(combatShipFromFleet(state, fleet, i, slot.x, slot.y))
        index += 1
      })
    }
  }
  placeFleet(atkFleets, ATTACKER_COLS)
  placeFleet(defFleets, DEFENDER_COLS)
  for (const orbital of orbitalDefenders(state, starId, defenderId)) {
    if (taken.has(cellKey(orbital.x, orbital.y))) {
      for (let y = 0; y < COMBAT_HEIGHT; y += 1) {
        if (!taken.has(cellKey(ORBITAL_COL, y))) {
          orbital.y = y
          break
        }
      }
    }
    taken.add(cellKey(orbital.x, orbital.y))
    ships.push(orbital)
  }
  const obstacles = placeAsteroids(starId, taken)
  const playerInvolved = attackerId === state.playerEmpireId || defenderId === state.playerEmpireId
  const combat: CombatState = {
    starId,
    attackerEmpireId: attackerId,
    defenderEmpireId: defenderId,
    width: COMBAT_WIDTH,
    height: COMBAT_HEIGHT,
    obstacles,
    ships,
    activeEmpireId: attackerId,
    selectedShipId: ships.find((s) => s.empireId === state.playerEmpireId)?.id ?? ships[0]?.id ?? null,
    activeShipId: null,
    targetShipId: null,
    initiativeOrder: [],
    round: 0,
    log: [`Contact at ${starById(state, starId).name}.`],
    winnerEmpireId: null,
    playerInvolved,
    riftBattle: attackerId === INVADER_EMPIRE_ID || defenderId === INVADER_EMPIRE_ID,
    lastFx: null,
    fxSeq: 0,
  }
  state.combat = combat
  state.phase = playerInvolved ? 'combat' : 'galaxy'
  beginRound(state)
  if (!playerInvolved) autoResolveCombat(state)
}

export function combatSelect(state: GameState, shipId: string | null) {
  if (!state.combat) return
  state.combat.selectedShipId = shipId
}

export function combatTarget(state: GameState, shipId: string | null) {
  if (!state.combat) return
  state.combat.targetShipId = shipId
  if (shipId) state.combat.selectedShipId = state.combat.activeShipId
}

export function combatMove(state: GameState, shipId: string, x: number, y: number) {
  const combat = state.combat
  if (!combat || combat.winnerEmpireId) return
  const ship = combat.ships.find((s) => s.id === shipId)
  if (!ship || ship.id !== combat.activeShipId || ship.hp <= 0) return
  if (ship.immobilized || ship.moveLeft <= 0) {
    combat.log.unshift(`${ship.name} cannot maneuver.`)
    return
  }
  if (!inBounds(combat, x, y)) return
  const dist = combatPathCost(combat, ship.x, ship.y, x, y, ship.id)
  if (dist === 0 || dist > ship.moveLeft) return
  if (occupied(combat, x, y, ship.id)) return
  ship.x = x
  ship.y = y
  ship.moveLeft -= dist
  ship.moved = ship.moveLeft <= 0
  pushFx(combat, { kind: 'move', fromId: ship.id, toId: ship.id, damage: 0, missile: false, label: '' })
}

function fireMount(state: GameState, ship: CombatShip, target: CombatShip, mount: CombatMount) {
  const combat = state.combat
  if (!combat || mount.fired) return
  const dist = Math.abs(ship.x - target.x) + Math.abs(ship.y - target.y)
  if (dist > mount.range) return
  const shots = Math.max(1, mount.shots || mount.count || 1)
  mount.fired = true
  ship.fired = ship.mounts.every((m) => m.fired)
  if (ship.cloaked) {
    ship.cloaked = false
    combat.log.unshift(`${ship.name} dropped cloak to fire.`)
  }
  let hits = 0
  let total = 0
  let shieldedAny = false
  for (let i = 0; i < shots; i += 1) {
    if (target.hp <= 0) break
    const rng = new Rng(state.rngState)
    const hitChance = combatHitChance(ship, target, dist, mount.range, mount)
    const hit = rng.chance(hitChance)
    state.rngState = rng.state
    if (!hit) continue
    hits += 1
    let dmg = mount.damage * (ship.firstStrike ? 1.2 : 1)
    ship.firstStrike = false
    if (ship.tractor) {
      target.immobilized = true
      target.moveLeft = 0
    }
    if (target.shields > 0) {
      const absorb = Math.min(target.shields, dmg)
      target.shields -= absorb
      dmg -= absorb
      if (absorb > 0) shieldedAny = true
    }
    if (dmg <= 0) continue
    const soak = mount.armorPiercing ? target.armor * 0.5 : target.armor
    dmg = Math.max(1, dmg - soak)
    target.hp -= dmg
    total += dmg
  }
  if (ship.tractor && hits > 0) {
    combat.log.unshift(`${ship.name} locked ${target.name} in a tractor beam.`)
  }
  const attacker = empireById(state, ship.empireId)
  const fxMeta = {
    missile: mount.missile,
    weaponId: mount.id,
    mountCount: mount.count,
    shots: mount.shots,
    missileTier: missileTechTier(attacker.techs),
    fromKind: ship.unitKind,
  }
  if (hits === 0) {
    combat.log.unshift(`${ship.name} missed ${target.name} with ${mount.name}.`)
    pushFx(combat, {
      kind: 'miss',
      fromId: ship.id,
      toId: target.id,
      damage: 0,
      label: 'MISS',
      ...fxMeta,
    })
    return
  }
  if (total <= 0) {
    combat.log.unshift(`${ship.name} splashed ${target.name}'s shields with ${mount.name}.`)
    pushFx(combat, {
      kind: 'shield',
      fromId: ship.id,
      toId: target.id,
      damage: 0,
      label: 'SHIELD!',
      ...fxMeta,
    })
    return
  }
  const weapon = ship.unitKind === 'ship' || isOrbitalStationKind(ship.unitKind) || ship.unitKind === 'missileBase' ? mount.name : 'bio-plasma'
  combat.log.unshift(`${ship.name} hit ${target.name} with ${weapon} ×${hits} for ${total.toFixed(0)}.`)
  const killed = target.hp <= 0
  if (killed) {
    target.hp = 0
    combat.log.unshift(`${target.name} destroyed.`)
  }
  pushFx(combat, {
    kind: killed ? 'kill' : shieldedAny ? 'shield' : 'hit',
    fromId: ship.id,
    toId: target.id,
    damage: total,
    label: killed ? `-${total.toFixed(0)}` : shieldedAny ? 'SHIELD!' : `-${total.toFixed(0)}`,
    ...fxMeta,
  })
  checkCombatEnd(state)
}

export function combatFire(state: GameState, shipId: string, targetId: string, mountIndex?: number) {
  const combat = state.combat
  if (!combat || combat.winnerEmpireId) return
  const ship = combat.ships.find((s) => s.id === shipId)
  const target = combat.ships.find((s) => s.id === targetId)
  if (!ship || !target || ship.id !== combat.activeShipId) return
  if (ship.hp <= 0 || target.hp <= 0) return
  if (ship.empireId === target.empireId) return
  combat.targetShipId = target.id
  const mounts = ship.mounts.length > 0 ? ship.mounts : mountsFromWeapons([ship.weapon], ship.damage, ship.range)
  if (ship.mounts.length === 0) ship.mounts = mounts
  const mount =
    mountIndex !== undefined
      ? mounts[mountIndex]
      : mounts.find((m) => !m.fired && Math.abs(ship.x - target.x) + Math.abs(ship.y - target.y) <= m.range)
  if (!mount || mount.fired) return
  fireMount(state, ship, target, mount)
}

export function combatFireAll(state: GameState, shipId: string, targetId: string) {
  const combat = state.combat
  if (!combat) return
  const ship = combat.ships.find((s) => s.id === shipId)
  if (!ship) return
  for (let i = 0; i < ship.mounts.length; i += 1) {
    if (!state.combat || state.combat.winnerEmpireId) return
    combatFire(state, shipId, targetId, i)
  }
}

export function combatSpecial(state: GameState, shipId: string, targetId?: string) {
  const combat = state.combat
  if (!combat || combat.winnerEmpireId) return
  const ship = combat.ships.find((s) => s.id === shipId)
  if (!ship || ship.id !== combat.activeShipId || ship.hp <= 0) return
  if (ship.cloakReady) {
    ship.cloaked = !ship.cloaked
    combat.log.unshift(ship.cloaked ? `${ship.name} cloaked.` : `${ship.name} dropped cloak.`)
    return
  }
  if (ship.tractor && targetId) {
    const target = combat.ships.find((s) => s.id === targetId)
    if (!target || target.empireId === ship.empireId || target.hp <= 0) return
    const dist = Math.abs(ship.x - target.x) + Math.abs(ship.y - target.y)
    if (dist > TRACTOR_RANGE) return
    target.immobilized = true
    target.moveLeft = 0
    combat.log.unshift(`${ship.name} locked ${target.name} in a tractor beam.`)
    return
  }
  if (ship.repair > 0) {
    ship.hp = Math.min(ship.maxHp, ship.hp + ship.repair)
    combat.log.unshift(`${ship.name} auto-repair restored ${ship.repair} hull.`)
  }
}

export function combatWait(state: GameState) {
  const combat = state.combat
  if (!combat || combat.winnerEmpireId) return
  const ship = activeShip(combat)
  if (!ship || ship.empireId !== state.playerEmpireId) return
  combat.initiativeOrder = combat.initiativeOrder.filter((id) => id !== ship.id)
  combat.initiativeOrder.push(ship.id)
  ship.acted = false
  combat.log.unshift(`${ship.name} waits.`)
  activateNext(state, true)
}

export function combatDone(state: GameState) {
  const combat = state.combat
  if (!combat || combat.winnerEmpireId) return
  const ship = activeShip(combat)
  if (!ship || ship.empireId !== state.playerEmpireId) return
  activateNext(state)
}

function checkCombatEnd(state: GameState) {
  const combat = state.combat
  if (!combat) return
  const atk = living(combat, combat.attackerEmpireId)
  const def = living(combat, combat.defenderEmpireId)
  if (atk.length === 0 || def.length === 0) {
    combat.winnerEmpireId = atk.length > 0 ? combat.attackerEmpireId : combat.defenderEmpireId
    applyCombatResults(state)
  }
}

function applyCombatResults(state: GameState) {
  const combat = state.combat
  if (!combat || !combat.winnerEmpireId) return
  const survivors = new Set(combat.ships.filter((s) => s.hp > 0 && !isOrbitalStationKind(s.unitKind) && s.unitKind !== 'missileBase').map((s) => s.shipId))
  const hpByShip = new Map(combat.ships.map((s) => [s.shipId, s.hp]))
  for (const fleet of state.fleets) {
    if (fleet.starId !== combat.starId) continue
    if (fleet.empireId !== combat.attackerEmpireId && fleet.empireId !== combat.defenderEmpireId) continue
    fleet.ships = fleet.ships
      .filter((s) => survivors.has(s.id))
      .map((s) => ({ ...s, hp: Math.max(1, hpByShip.get(s.id) ?? s.hp) }))
  }
  state.fleets = state.fleets.filter((f) => f.ships.length > 0)
  const winner = empireById(state, combat.winnerEmpireId)
  logLine(state, `${winner.name} won the battle at ${starById(state, combat.starId).name}.`)
  const guardianFought =
    combat.attackerEmpireId === GUARDIAN_EMPIRE_ID || combat.defenderEmpireId === GUARDIAN_EMPIRE_ID
  if (guardianFought && combat.winnerEmpireId === state.playerEmpireId) grantVaultReward(state)
  const riftFought = combat.riftBattle || combat.attackerEmpireId === INVADER_EMPIRE_ID || combat.defenderEmpireId === INVADER_EMPIRE_ID
  const portalDead = combat.ships.some((s) => s.unitKind === 'rift' && s.hp <= 0)
  if (riftFought && combat.winnerEmpireId === state.playerEmpireId && (portalDead || state.crisis.portalStarId === combat.starId)) {
    grantCrisisVictory(state)
  }
  if (combat.playerInvolved && state.phase !== 'crisis') {
    state.phase = 'galaxy'
  }
  state.combat = combat.playerInvolved ? combat : null
}

export function combatEndTurn(state: GameState) {
  combatDone(state)
}

export function combatRetreat(state: GameState) {
  const combat = state.combat
  if (!combat || combat.winnerEmpireId) return
  const playerFleet = state.fleets.find((f) => f.empireId === state.playerEmpireId && f.starId === combat.starId)
  const home = state.colonies.find((c) => c.empireId === state.playerEmpireId)
  if (playerFleet && home) {
    playerFleet.starId = home.starId
    const star = starById(state, home.starId)
    playerFleet.x = star.x
    playerFleet.y = star.y
  }
  combat.winnerEmpireId = combat.attackerEmpireId === state.playerEmpireId ? combat.defenderEmpireId : combat.attackerEmpireId
  combat.log.unshift(playerFleet && home ? 'Player fleet retreated.' : 'Player withdrew from battle.')
  applyCombatResults(state)
}

export function closeCombat(state: GameState) {
  if (!state.combat) return
  if (!state.combat.winnerEmpireId) {
    state.combat.winnerEmpireId =
      state.combat.attackerEmpireId === state.playerEmpireId
        ? state.combat.defenderEmpireId
        : state.combat.attackerEmpireId
    applyCombatResults(state)
  }
  state.combat = null
  if (state.phase === 'combat' || state.phase === 'assault') state.phase = 'galaxy'
  else if (state.phase !== 'crisis' && state.phase !== 'victory' && state.phase !== 'defeat' && state.phase !== 'council') {
    state.phase = 'galaxy'
  }
}

function runAiShip(state: GameState, shipId: string) {
  const combat = state.combat
  if (!combat) return
  const ship = combat.ships.find((s) => s.id === shipId)
  if (!ship || ship.hp <= 0) return
  const foes = combat.ships.filter((s) => s.empireId !== ship.empireId && s.hp > 0)
  const target = foes.slice().sort((a, b) => a.hp - b.hp)[0]
  if (!target) return
  const dist = Math.abs(ship.x - target.x) + Math.abs(ship.y - target.y)
  if (dist > ship.range && ship.moveLeft > 0) {
    const options = combatReachable(combat, ship)
    let best: { x: number; y: number } | null = null
    let bestScore = Infinity
    for (const cell of options) {
      let remain = Infinity
      for (const adj of neighbors(target.x, target.y)) {
        remain = Math.min(remain, combatPathCost(combat, cell.x, cell.y, adj.x, adj.y, ship.id))
      }
      const manhattan = Math.abs(cell.x - target.x) + Math.abs(cell.y - target.y)
      const inRangeBonus = manhattan <= ship.range ? -40 : 0
      const score = (Number.isFinite(remain) ? remain : manhattan + 20) + inRangeBonus
      if (score < bestScore) {
        bestScore = score
        best = cell
      }
    }
    if (best) combatMove(state, ship.id, best.x, best.y)
  }
  const after = state.combat?.ships.find((s) => s.id === shipId)
  const liveTarget = state.combat?.ships.find((s) => s.id === target.id && s.hp > 0)
    ?? state.combat?.ships.filter((s) => s.empireId !== ship.empireId && s.hp > 0).sort((a, b) => a.hp - b.hp)[0]
  if (after && liveTarget) combatFireAll(state, after.id, liveTarget.id)
}

export function autoResolveCombat(state: GameState) {
  const combat = state.combat
  if (!combat) return
  const playerFight = combat.playerInvolved
  let guard = 0
  while (state.combat && !state.combat.winnerEmpireId && guard < 80) {
    guard += 1
    const current = activeShip(state.combat)
    if (!current) {
      beginRound(state)
      continue
    }
    runAiShip(state, current.id)
    if (state.combat && !state.combat.winnerEmpireId) activateNext(state)
  }
  if (state.combat && !state.combat.winnerEmpireId) {
    state.combat.winnerEmpireId = state.combat.defenderEmpireId
    applyCombatResults(state)
  }
  if (!playerFight) {
    state.combat = null
    state.phase = 'galaxy'
  }
}

function fleetBombardPower(state: GameState, fleet: Fleet) {
  const empire = empireById(state, fleet.empireId)
  return fleet.ships.reduce((sum, s) => {
    const design = empire.designs.find((d) => d.id === s.designId)
    if (design) return sum + designStats(design, empire).bombard
    return sum + (s.hullId === 'doomstar' ? 22 : s.hullId === 'titan' ? 16 : s.hullId === 'battleship' ? 10 : s.hullId === 'cruiser' ? 7 : 4)
  }, 0)
}

export function combatBombard(state: GameState) {
  const combat = state.combat
  if (!combat || combat.winnerEmpireId) return
  const selected = state.selectedPlanetId
    ? state.colonies.find((c) => c.planetId === state.selectedPlanetId && c.empireId !== state.playerEmpireId)
    : undefined
  const colony = selected ?? state.colonies.find((c) => c.starId === combat.starId && c.empireId !== state.playerEmpireId)
  if (!colony) {
    combat.log.unshift('No enemy colony in this system.')
    return
  }
  const fleet = state.fleets.find((f) => f.empireId === state.playerEmpireId && f.starId === combat.starId)
  if (!fleet) return
  let power = fleetBombardPower(state, fleet)
  if (colony.buildings.includes('planetaryShield')) {
    const soak = empireById(state, colony.empireId).techs.includes('citadelField') ? 10 : 6
    power = Math.max(1, power - soak)
    combat.log.unshift('Planetary defense shield absorbed part of the strike.')
  }
  colony.pop = Math.max(0, colony.pop - Math.max(1, Math.round(power / 6)))
  combat.log.unshift(`Orbital bombardment strikes the colony for ${power.toFixed(0)}.`)
}

export function combatInvade(state: GameState) {
  const combat = state.combat
  if (!combat || combat.winnerEmpireId) return
  const livingFoes = combat.ships.filter((s) => s.empireId !== state.playerEmpireId && s.hp > 0)
  if (livingFoes.length > 0) {
    combat.log.unshift('Clear orbital defenders before invading.')
    return
  }
  const selected = state.selectedPlanetId
    ? state.colonies.find((c) => c.planetId === state.selectedPlanetId && c.empireId !== state.playerEmpireId)
    : undefined
  const colony = selected ?? state.colonies.find((c) => c.starId === combat.starId && c.empireId !== state.playerEmpireId)
  const fleet = state.fleets.find((f) => f.empireId === state.playerEmpireId && f.starId === combat.starId)
  if (!colony || !fleet) return
  const troops = fleet.ships.filter((s) => s.hullId !== 'scout' && s.hullId !== 'colony' && s.hullId !== 'outpost').length
  if (troops <= 0) {
    combat.log.unshift('No assault-capable ships.')
    return
  }
  captureColonyWorld(state, colony, state.playerEmpireId, colony.pop)
  combat.log.unshift('Ground invasion captures the colony.')
}

function empiresEngage(state: GameState, a: string, b: string) {
  if (a === b) return false
  const ea = state.empires.find((e) => e.id === a)
  const eb = state.empires.find((e) => e.id === b)
  if (!ea || !eb) return true
  if (isHostileNpc(ea.factionId) || isHostileNpc(eb.factionId)) return true
  const blitz = (a === 'emp-p1' || a === 'emp-p2') && (b === 'emp-p1' || b === 'emp-p2')
  if (blitz) return true
  if (a === state.playerEmpireId || b === state.playerEmpireId) {
    const other = a === state.playerEmpireId ? b : a
    return hasTreaty(state, state.playerEmpireId, other, 'war')
  }
  return true
}

export function detectCombats(state: GameState) {
  const stars = new Set(state.fleets.filter((f) => f.starId && f.eta <= 0).map((f) => f.starId as string))
  for (const starId of stars) {
    const fleets = state.fleets.filter((f) => f.starId === starId && f.eta <= 0)
    const empires = [...new Set(fleets.map((f) => f.empireId))]
    if (empires.length < 2) continue
    const playerHere = empires.includes(state.playerEmpireId)
    const attacker = playerHere ? state.playerEmpireId : empires[0]!
    const defender = empires.find((id) => id !== attacker && empiresEngage(state, attacker, id))
    if (!defender) continue
    startCombat(state, starId, attacker, defender)
    if (state.phase === 'combat') return
  }
}

export { MONSTER_EMPIRE_ID }
