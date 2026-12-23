import { COMPONENT_BY_ID, GUARDIAN_EMPIRE_ID, INVADER_EMPIRE_ID, INVADER_UNITS, MONSTER_BY_ID, MONSTER_EMPIRE_ID } from '../data'
import type { ComponentId } from '../data'
import { grantCrisisVictory } from './invaders'
import { grantVaultReward } from './monsters'
import { Rng } from './rng'
import { admiralBonus, designStats, empireById, logLine, starById } from './query'
import { techEffects } from './techEffects'
import type { CombatFx, CombatMount, CombatShip, CombatState, Fleet, GameState } from './types'

function mountsFromWeapons(ids: ComponentId[], fallbackDamage: number, fallbackRange: number): CombatMount[] {
  const weapons = ids.length > 0 ? ids : (['laser'] as ComponentId[])
  return weapons.map((id) => {
    const def = COMPONENT_BY_ID[id]
    return {
      id,
      name: def?.name ?? 'Guns',
      damage: def?.damage ?? fallbackDamage,
      range: def?.range ?? fallbackRange,
      missile: id === 'missileRack' || id === 'antimatterTorp',
      fired: false,
    }
  })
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
  if (kind === 'invader' || kind === 'rift') {
    const def = INVADER_UNITS[kind]
    return npcCombatShip(fleet, ship, x, y, def, kind === 'rift' ? 4 : 2)
  }
  if (kind !== 'ship' && kind !== 'starbase') {
    const def = MONSTER_BY_ID[kind]
    return npcCombatShip(fleet, ship, x, y, def, kind === 'guardian' ? 3 : 1)
  }
  const empire = empireById(state, fleet.empireId)
  const design = empire.designs.find((d) => d.id === ship.designId)
  const stats = design
    ? designStats(design, empire)
    : { hp: ship.maxHp, shields: 4, damage: 4, range: 3, speed: 2, armor: 0, cloak: false, repair: 0, tractor: false }
  const fx = techEffects(empire)
  const admiral = admiralBonus(state, fleet)
  const weapon = design?.weapons[0] ?? 'laser'
  const cloak = Boolean(stats.cloak)
  const move = Math.max(2, Math.round(stats.speed * (1 + admiral.speed)))
  const mounts = mountsFromWeapons(design?.weapons ?? [weapon], stats.damage, stats.range)
  return {
    id: `cbt-${ship.id}`,
    shipId: ship.id,
    empireId: fleet.empireId,
    hullId: ship.hullId,
    unitKind: 'ship',
    name: design?.name ?? ship.hullId,
    x,
    y,
    hp: ship.hp,
    maxHp: ship.maxHp,
    shields: stats.shields,
    maxShields: stats.shields,
    damage: stats.damage * (empire.factionId === 'varkhul' ? 1.25 : 1) * (1 + admiral.attack),
    range: stats.range,
    move,
    moveLeft: move,
    weapon,
    mounts,
    accuracy: fx.accuracy,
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

function starbaseShip(state: GameState, starId: string, empireId: string, index: number): CombatShip | null {
  const colony = state.colonies.find((c) => c.starId === starId && c.empireId === empireId)
  if (!colony?.buildings.includes('starbase')) return null
  const empire = empireById(state, empireId)
  const shields = 18 + (empire.techs.includes('shields2') ? 8 : 0)
  return {
    id: `cbt-base-${colony.id}-${index}`,
    shipId: `base-${colony.id}`,
    empireId,
    hullId: 'battleship',
    unitKind: 'starbase',
    name: 'Star Base',
    x: 7,
    y: Math.min(5, 2 + index),
    hp: 48,
    maxHp: 48,
    shields,
    maxShields: shields,
    damage: 10,
    range: 4,
    move: 0,
    moveLeft: 0,
    weapon: 'fusionLance',
    mounts: mountsFromWeapons(['fusionLance', 'missileRack'], 10, 4),
    accuracy: 0.8,
    ecm: 0.02,
    armor: 3,
    initiative: 6,
    moved: true,
    fired: false,
    acted: false,
    cloaked: false,
    cloakReady: false,
    repair: 2,
    tractor: false,
    immobilized: true,
    firstStrike: false,
  }
}

function living(combat: CombatState, empireId?: string) {
  return combat.ships.filter((s) => s.hp > 0 && (empireId ? s.empireId === empireId : true))
}

function occupied(combat: CombatState, x: number, y: number, ignore?: string) {
  return combat.ships.some((s) => s.hp > 0 && s.x === x && s.y === y && s.id !== ignore)
}

function pushFx(combat: CombatState, fx: Omit<CombatFx, 'seq'>) {
  combat.fxSeq += 1
  combat.lastFx = { ...fx, seq: combat.fxSeq }
}

export function combatHitChance(ship: CombatShip, target: CombatShip): number {
  const cloakPenalty = target.cloaked ? 0.28 : 0
  const firstStrike = ship.firstStrike && !ship.fired ? 0.12 : 0
  return Math.max(0.22, Math.min(0.95, ship.accuracy + firstStrike - target.ecm - cloakPenalty))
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
  let row = 0
  for (const fleet of atkFleets) {
    fleet.ships.forEach((_, i) => {
      ships.push(combatShipFromFleet(state, fleet, i, 1, Math.min(5, row)))
      row += 1
    })
  }
  row = 0
  for (const fleet of defFleets) {
    fleet.ships.forEach((_, i) => {
      ships.push(combatShipFromFleet(state, fleet, i, 6, Math.min(5, row)))
      row += 1
    })
  }
  const base = starbaseShip(state, starId, defenderId, 0)
  if (base && !ships.some((s) => s.x === base.x && s.y === base.y)) ships.push(base)
  const playerInvolved = attackerId === state.playerEmpireId || defenderId === state.playerEmpireId
  const combat: CombatState = {
    starId,
    attackerEmpireId: attackerId,
    defenderEmpireId: defenderId,
    width: 8,
    height: 6,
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
  if (x < 0 || y < 0 || x >= combat.width || y >= combat.height) return
  const dist = Math.abs(ship.x - x) + Math.abs(ship.y - y)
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
  const rng = new Rng(state.rngState)
  const hitChance = combatHitChance(ship, target)
  const hit = rng.chance(hitChance)
  state.rngState = rng.state
  mount.fired = true
  ship.fired = ship.mounts.every((m) => m.fired)
  if (ship.cloaked) {
    ship.cloaked = false
    combat.log.unshift(`${ship.name} dropped cloak to fire.`)
  }
  if (!hit) {
    combat.log.unshift(`${ship.name} missed ${target.name}.`)
    pushFx(combat, {
      kind: 'miss',
      fromId: ship.id,
      toId: target.id,
      damage: 0,
      missile: mount.missile,
      label: 'MISS',
    })
    return
  }
  let dmg = mount.damage * (ship.firstStrike ? 1.2 : 1)
  ship.firstStrike = false
  if (ship.tractor) {
    target.immobilized = true
    target.moveLeft = 0
    combat.log.unshift(`${ship.name} locked ${target.name} in a tractor beam.`)
  }
  let shielded = false
  if (target.shields > 0) {
    const absorb = Math.min(target.shields, dmg)
    target.shields -= absorb
    dmg -= absorb
    shielded = absorb > 0
  }
  if (dmg <= 0) {
    combat.log.unshift(`${ship.name} splashed ${target.name}'s shields.`)
    pushFx(combat, {
      kind: 'shield',
      fromId: ship.id,
      toId: target.id,
      damage: 0,
      missile: mount.missile,
      label: 'SHIELD!',
    })
    return
  }
  dmg = Math.max(1, dmg - target.armor)
  target.hp -= dmg
  const weapon = ship.unitKind === 'ship' || ship.unitKind === 'starbase' ? mount.name : 'bio-plasma'
  combat.log.unshift(`${ship.name} hit ${target.name} with ${weapon} for ${dmg.toFixed(0)}.`)
  const killed = target.hp <= 0
  if (killed) {
    target.hp = 0
    combat.log.unshift(`${target.name} destroyed.`)
  }
  pushFx(combat, {
    kind: killed ? 'kill' : shielded ? 'shield' : 'hit',
    fromId: ship.id,
    toId: target.id,
    damage: dmg,
    missile: mount.missile,
    label: killed ? `-${dmg.toFixed(0)}` : shielded ? 'SHIELD!' : `-${dmg.toFixed(0)}`,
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
    if (dist > Math.max(2, ship.range)) return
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
  const survivors = new Set(combat.ships.filter((s) => s.hp > 0 && s.unitKind !== 'starbase').map((s) => s.shipId))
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
  if (!playerFleet) return
  const home = state.colonies.find((c) => c.empireId === state.playerEmpireId)
  if (!home) return
  playerFleet.starId = home.starId
  const star = starById(state, home.starId)
  playerFleet.x = star.x
  playerFleet.y = star.y
  combat.winnerEmpireId = combat.attackerEmpireId === state.playerEmpireId ? combat.defenderEmpireId : combat.attackerEmpireId
  combat.log.unshift('Player fleet retreated.')
  applyCombatResults(state)
}

export function closeCombat(state: GameState) {
  if (state.combat?.winnerEmpireId) {
    state.combat = null
    if (state.phase !== 'crisis') state.phase = 'galaxy'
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
    const steps = Math.min(ship.moveLeft, dist - Math.max(1, ship.range - 1))
    let nx = ship.x
    let ny = ship.y
    for (let i = 0; i < steps; i += 1) {
      if (nx !== target.x) nx += Math.sign(target.x - nx)
      else if (ny !== target.y) ny += Math.sign(target.y - ny)
    }
    if (!occupied(combat, nx, ny, ship.id)) combatMove(state, ship.id, nx, ny)
    else {
      const altX = ship.x + Math.sign(target.x - ship.x)
      if (!occupied(combat, altX, ship.y, ship.id)) combatMove(state, ship.id, altX, ship.y)
    }
  }
  combatFireAll(state, ship.id, target.id)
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
    return sum + (s.hullId === 'battleship' ? 10 : s.hullId === 'cruiser' ? 7 : 4)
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
  const troops = fleet.ships.filter((s) => s.hullId !== 'scout' && s.hullId !== 'colony').length
  if (troops <= 0) {
    combat.log.unshift('No assault-capable ships.')
    return
  }
  colony.empireId = state.playerEmpireId
  colony.pop = Math.max(1, Math.round(colony.pop * 0.6))
  combat.log.unshift('Ground invasion captures the colony.')
}

export function detectCombats(state: GameState) {
  const stars = new Set(state.fleets.filter((f) => f.starId && f.eta <= 0).map((f) => f.starId as string))
  for (const starId of stars) {
    const fleets = state.fleets.filter((f) => f.starId === starId && f.eta <= 0)
    const empires = [...new Set(fleets.map((f) => f.empireId))]
    if (empires.length < 2) continue
    const playerHere = empires.includes(state.playerEmpireId)
    const attacker = playerHere ? state.playerEmpireId : empires[0]!
    const defender = empires.find((id) => id !== attacker) ?? empires[1]!
    startCombat(state, starId, attacker, defender)
    if (state.phase === 'combat') return
  }
}

export { MONSTER_EMPIRE_ID }
