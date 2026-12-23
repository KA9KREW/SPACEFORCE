import { COMPONENT_BY_ID, GUARDIAN_EMPIRE_ID, INVADER_EMPIRE_ID, INVADER_UNITS, MONSTER_BY_ID, MONSTER_EMPIRE_ID } from '../data'
import { grantCrisisVictory } from './invaders'
import { grantVaultReward } from './monsters'
import { Rng } from './rng'
import { admiralBonus, designStats, empireById, logLine, starById } from './query'
import { techEffects } from './techEffects'
import type { CombatShip, CombatState, Fleet, GameState } from './types'

function npcCombatShip(
  fleet: Fleet,
  ship: Fleet['ships'][number],
  x: number,
  y: number,
  def: { name: string; shields: number; damage: number; range: number; move: number },
  armor: number,
): CombatShip {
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
    move: def.move,
    weapon: 'plasma',
    accuracy: 0.78,
    ecm: 0.04,
    armor,
    moved: false,
    fired: false,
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
  if (kind !== 'ship') {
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
    move: Math.max(2, Math.round(stats.speed * (1 + admiral.speed))),
    weapon,
    accuracy: fx.accuracy,
    ecm: fx.ecm + admiral.defense * 0.25,
    armor: stats.armor + Math.round(admiral.defense * 4),
    moved: false,
    fired: false,
    cloaked: cloak,
    cloakReady: cloak,
    repair: stats.repair ?? 0,
    tractor: Boolean(stats.tractor),
    immobilized: false,
    firstStrike: cloak,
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
    log: [`Contact at ${starById(state, starId).name}.`],
    winnerEmpireId: null,
    playerInvolved,
    riftBattle: attackerId === INVADER_EMPIRE_ID || defenderId === INVADER_EMPIRE_ID,
  }
  state.combat = combat
  state.phase = playerInvolved ? 'combat' : 'galaxy'
  if (!playerInvolved) autoResolveCombat(state)
}

function occupied(combat: CombatState, x: number, y: number, ignore?: string) {
  return combat.ships.some((s) => s.hp > 0 && s.x === x && s.y === y && s.id !== ignore)
}

export function combatSelect(state: GameState, shipId: string | null) {
  if (!state.combat) return
  state.combat.selectedShipId = shipId
}

export function combatMove(state: GameState, shipId: string, x: number, y: number) {
  const combat = state.combat
  if (!combat || combat.winnerEmpireId) return
  const ship = combat.ships.find((s) => s.id === shipId)
  if (!ship || ship.empireId !== combat.activeEmpireId || ship.moved || ship.hp <= 0) return
  if (ship.immobilized || ship.move <= 0) {
    combat.log.unshift(`${ship.name} is held by a tractor lock.`)
    return
  }
  if (x < 0 || y < 0 || x >= combat.width || y >= combat.height) return
  const dist = Math.abs(ship.x - x) + Math.abs(ship.y - y)
  if (dist === 0 || dist > ship.move) return
  if (occupied(combat, x, y, ship.id)) return
  ship.x = x
  ship.y = y
  ship.moved = true
}

export function combatFire(state: GameState, shipId: string, targetId: string) {
  const combat = state.combat
  if (!combat || combat.winnerEmpireId) return
  const ship = combat.ships.find((s) => s.id === shipId)
  const target = combat.ships.find((s) => s.id === targetId)
  if (!ship || !target || ship.empireId !== combat.activeEmpireId) return
  if (ship.fired || ship.hp <= 0 || target.hp <= 0) return
  if (ship.empireId === target.empireId) return
  const dist = Math.abs(ship.x - target.x) + Math.abs(ship.y - target.y)
  if (dist > ship.range) return
  const rng = new Rng(state.rngState)
  const cloakPenalty = target.cloaked ? 0.28 : 0
  const firstStrike = ship.firstStrike && !ship.fired ? 0.12 : 0
  const hitChance = Math.max(0.22, Math.min(0.95, ship.accuracy + firstStrike - target.ecm - cloakPenalty))
  const hit = rng.chance(hitChance)
  state.rngState = rng.state
  ship.fired = true
  if (ship.cloaked) {
    ship.cloaked = false
    combat.log.unshift(`${ship.name} dropped cloak to fire.`)
  }
  if (!hit) {
    combat.log.unshift(`${ship.name} missed ${target.name}.`)
    return
  }
  let dmg = ship.damage * (ship.firstStrike ? 1.2 : 1)
  ship.firstStrike = false
  if (ship.tractor) {
    target.immobilized = true
    target.move = Math.max(0, target.move - 2)
    combat.log.unshift(`${ship.name} locked ${target.name} in a tractor beam.`)
  }
  if (target.shields > 0) {
    const absorb = Math.min(target.shields, dmg)
    target.shields -= absorb
    dmg -= absorb
  }
  dmg = Math.max(1, dmg - target.armor)
  target.hp -= dmg
  const weapon = ship.unitKind === 'ship' ? (COMPONENT_BY_ID[ship.weapon]?.name ?? 'guns') : 'bio-plasma'
  combat.log.unshift(`${ship.name} hit ${target.name} with ${weapon} for ${dmg.toFixed(0)}.`)
  if (target.hp <= 0) {
    target.hp = 0
    combat.log.unshift(`${target.name} destroyed.`)
  }
  checkCombatEnd(state)
}

function living(combat: CombatState, empireId: string) {
  return combat.ships.filter((s) => s.empireId === empireId && s.hp > 0)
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
  const survivors = new Set(combat.ships.filter((s) => s.hp > 0).map((s) => s.shipId))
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
  const combat = state.combat
  if (!combat || combat.winnerEmpireId) return
  for (const ship of combat.ships) {
    if (ship.empireId === combat.activeEmpireId) {
      ship.moved = false
      ship.fired = false
      ship.shields = Math.min(ship.maxShields, ship.shields + 2)
      if (ship.repair > 0 && ship.hp > 0) {
        ship.hp = Math.min(ship.maxHp, ship.hp + ship.repair)
        combat.log.unshift(`${ship.name} regenerated ${ship.repair} hull.`)
      }
    } else if (ship.hp > 0) {
      ship.immobilized = false
      if (ship.cloakReady) ship.cloaked = true
    }
  }
  combat.activeEmpireId =
    combat.activeEmpireId === combat.attackerEmpireId ? combat.defenderEmpireId : combat.attackerEmpireId
  if (combat.activeEmpireId !== state.playerEmpireId) runAiCombat(state)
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

function runAiCombat(state: GameState) {
  const combat = state.combat
  if (!combat) return
  const mine = living(combat, combat.activeEmpireId)
  const foes = combat.ships.filter((s) => s.empireId !== combat.activeEmpireId && s.hp > 0)
  for (const ship of mine) {
    const target = foes.slice().sort((a, b) => a.hp - b.hp)[0]
    if (!target) break
    const dist = Math.abs(ship.x - target.x) + Math.abs(ship.y - target.y)
    if (dist > ship.range) {
      const stepX = ship.x + Math.sign(target.x - ship.x)
      const stepY = dist > 1 && stepX === ship.x ? ship.y + Math.sign(target.y - ship.y) : ship.y
      combatMove(state, ship.id, stepX, stepY)
    }
    combatFire(state, ship.id, target.id)
  }
  if (state.combat && !state.combat.winnerEmpireId) combatEndTurn(state)
}

export function autoResolveCombat(state: GameState) {
  const combat = state.combat
  if (!combat) return
  const playerFight = combat.playerInvolved
  let guard = 0
  while (state.combat && !state.combat.winnerEmpireId && guard < 40) {
    guard += 1
    if (state.combat.activeEmpireId === state.playerEmpireId) {
      const mine = living(state.combat, state.playerEmpireId)
      const foes = state.combat.ships.filter((s) => s.empireId !== state.playerEmpireId && s.hp > 0)
      for (const ship of mine) {
        const target = foes.slice().sort((a, b) => a.hp - b.hp)[0]
        if (!target) break
        const dist = Math.abs(ship.x - target.x) + Math.abs(ship.y - target.y)
        if (dist > ship.range) {
          const stepX = ship.x + Math.sign(target.x - ship.x)
          const stepY = dist > 1 && stepX === ship.x ? ship.y + Math.sign(target.y - ship.y) : ship.y
          combatMove(state, ship.id, stepX, stepY)
        }
        combatFire(state, ship.id, target.id)
      }
      if (state.combat && !state.combat.winnerEmpireId) combatEndTurn(state)
    } else {
      runAiCombat(state)
    }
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
