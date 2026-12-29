import { GUARDIAN_ID, HULL_DEFS, WEAPON_BY_ID, type HullId, type WeaponKind } from '../data'
import { guardianDefense, guardianStackHp } from './orion'
import { applyTacticalPlanetDamage, beamHitChance, chebyshev, initiativeOf, missileHitChance, raceCombatBonus, scaledDamage } from './combatMath'
import { colonyAt, designWarp, empireById, starById } from './query'
import { awardGuardianSpoils } from './orion'
import { Rng } from './rng'
import { baseHits, battleComputer, ecmLevel, shieldClass, transportHits } from './techEffects'
import type { BattleReport, BattleState, CombatStack, GameState } from './types'

export const GRID_W = 10
export const GRID_H = 9
export const PLANET_ROW = 4
const SPAWN_ROWS = [4, 5, 3, 6, 2, 7, 1, 8, 0]

function rngOf(state: GameState): Rng {
  const rng = new Rng(state.rngState)
  return rng
}

function saveRng(state: GameState, rng: Rng): void {
  state.rngState = rng.state
}

function living(stack: CombatStack): number {
  return stack.hullHp.filter((hp) => hp > 0).length
}

export function stackCount(stack: CombatStack): number {
  return living(stack)
}

function applyHits(stack: CombatStack, damage: number, stream: boolean): number {
  let left = damage
  let killed = 0
  for (let i = 0; i < stack.hullHp.length && left > 0; i += 1) {
    if (stack.hullHp[i]! <= 0) continue
    if (left >= stack.hullHp[i]!) {
      left -= stack.hullHp[i]!
      stack.hullHp[i] = 0
      killed += 1
      if (!stream) break
    } else {
      stack.hullHp[i]! -= left
      left = 0
    }
  }
  return killed
}

function designOf(state: GameState, ownerId: string, designId: string) {
  return empireById(state, ownerId)?.designs.find((design) => design.id === designId)
}

function makeGuardianStack(state: GameState, x: number, y: number, id: string): CombatStack {
  const hp = guardianStackHp(state)
  const defense = guardianDefense(state)
  return {
    id,
    ownerId: GUARDIAN_ID,
    fleetId: 'fleet-guardian',
    designId: 'guardian',
    name: 'Ancient Guardian',
    hull: 'huge',
    x,
    y,
    hullHp: [hp],
    maxHp: hp,
    shield: defense * 5,
    computer: 10,
    ecm: defense,
    maneuver: 2,
    speed: 2,
    attack: 10,
    beamDef: defense,
    missileDef: defense,
    initiative: 12,
    scanner: true,
    repair: state.difficulty === 'impossible' ? 0.3 : state.difficulty === 'hard' ? 0.15 : 0,
    specials: ['black-hole'],
    cloaked: false,
    skipTurn: false,
    weapons: [
      { id: 'death-ray', count: 1, heavy: false, ammo: 0 },
      { id: 'converter', count: 1, heavy: true, ammo: 0 },
      { id: 'cluster-x', count: 2, heavy: false, ammo: 20 },
      { id: 'plasma-torpedo', count: 2, heavy: false, ammo: 10 },
    ],
    moved: false,
    fired: false,
    done: false,
    waited: false,
    retreated: false,
  }
}

function makeShipStack(state: GameState, fleetId: string, ownerId: string, designId: string, count: number, x: number, y: number, id: string, nebula: boolean): CombatStack | null {
  if (ownerId === GUARDIAN_ID || designId === 'guardian') return makeGuardianStack(state, x, y, id)
  const empire = empireById(state, ownerId)
  if (!empire || count <= 0) return null
  const bonus = raceCombatBonus(empire.raceId)
  if (designId === 'transport') {
    const hp = transportHits(empire)
    return {
      id,
      ownerId,
      fleetId,
      designId,
      name: 'Transport',
      hull: 'small',
      x,
      y,
      hullHp: Array.from({ length: count }, () => hp),
      maxHp: hp,
      shield: 0,
      computer: 0,
      ecm: 0,
      maneuver: 1,
      speed: Math.max(1, Math.floor(designWarp(empire, 'transport') / 2)),
      attack: 0,
      beamDef: 1,
      missileDef: 1,
      initiative: 1,
      scanner: false,
      repair: 0,
      specials: [],
      cloaked: false,
      skipTurn: false,
      weapons: [],
      moved: false,
      fired: false,
      done: false,
      waited: false,
      retreated: false,
    }
  }
  const design = designOf(state, ownerId, designId)
  if (!design) return null
  const scanner = design.specials.includes('battle-scanner')
  const repair = design.specials.includes('damage-control') ? 0.3 : design.specials.includes('repair') ? 0.15 : 0
  return {
    id,
    ownerId,
    fleetId,
    designId,
    name: design.name,
    hull: design.hull,
    x,
    y,
    hullHp: Array.from({ length: count }, () => design.hp),
    maxHp: design.hp,
    shield: nebula ? 0 : design.shield,
    computer: design.computer,
    ecm: design.ecm,
    maneuver: design.maneuver,
    speed: design.speed,
    attack: design.attack + bonus.attack,
    beamDef: design.beamDef + bonus.defense,
    missileDef: design.missileDef + bonus.defense,
    initiative: initiativeOf(design.maneuver, design.computer, scanner, bonus.initiative),
    scanner,
    repair,
    specials: [...design.specials],
    cloaked: design.specials.includes('cloak'),
    skipTurn: false,
    weapons: design.weapons.map((mount) => {
      const def = WEAPON_BY_ID[mount.id]
      return { id: mount.id, count: mount.count, heavy: mount.heavy, ammo: (def?.ammo ?? 0) * mount.count }
    }),
    moved: false,
    fired: false,
    done: false,
    waited: false,
    retreated: false,
  }
}

export function createBattle(state: GameState, starId: string, attackerId: string, defenderId: string): BattleState {
  const star = starById(state, starId)
  const friendly = attackerId === state.playerId || defenderId === state.playerId ? state.playerId : attackerId
  const enemy = friendly === attackerId ? defenderId : attackerId
  const stacks: CombatStack[] = []
  let n = 0
  const place = (ownerId: string, left: boolean) => {
    const fleets = state.fleets.filter((fleet) => fleet.ownerId === ownerId && fleet.starId === starId)
    const pending: CombatStack[] = []
    for (const fleet of fleets) {
      for (const [designId, count] of Object.entries(fleet.ships)) {
        if (count <= 0) continue
        const stack = makeShipStack(state, fleet.id, ownerId, designId, count, left ? 0 : GRID_W - 1, 0, `s${n}`, Boolean(star?.inNebula))
        n += 1
        if (stack) pending.push(stack)
      }
    }
    const used = new Set<number>()
    pending.forEach((stack) => {
      const row = SPAWN_ROWS.find((candidate) => !used.has(candidate)) ?? [...Array(GRID_H).keys()].find((candidate) => !used.has(candidate)) ?? 0
      used.add(row)
      stack.x = left ? 0 : GRID_W - 1
      stack.y = row
      stacks.push(stack)
    })
  }
  place(friendly, true)
  place(enemy, false)
  const colony = colonyAt(state, starId)
  if (colony && (colony.ownerId === attackerId || colony.ownerId === defenderId)) {
    const ownerLeft = colony.ownerId === friendly
    const x = ownerLeft ? 1 : GRID_W - 2
    const y = PLANET_ROW
    if (colony.bases > 0) {
      const owner = empireById(state, colony.ownerId)!
      const hp = baseHits(owner)
      const nebula = Boolean(star?.inNebula)
      stacks.push({
        id: 'bases',
        ownerId: colony.ownerId,
        fleetId: '',
        designId: 'base',
        name: 'Missile Base',
        hull: 'base',
        x,
        y,
        hullHp: Array.from({ length: colony.bases }, () => hp),
        maxHp: hp,
        shield: nebula ? 0 : shieldClass(owner),
        computer: battleComputer(owner),
        ecm: ecmLevel(owner),
        maneuver: 0,
        speed: 0,
        attack: battleComputer(owner) + 1,
        beamDef: battleComputer(owner),
        missileDef: battleComputer(owner) + ecmLevel(owner),
        initiative: initiativeOf(0, battleComputer(owner), true, 0),
        scanner: true,
        repair: 0,
        specials: [],
        cloaked: false,
        skipTurn: false,
        weapons: [{ id: bestBaseMissile(owner), count: 3, heavy: false, ammo: 99 }],
        moved: true,
        fired: false,
        done: false,
        waited: false,
        retreated: false,
      })
    }
    stacks.push({
      id: 'planet',
      ownerId: colony.ownerId,
      fleetId: '',
      designId: 'planet',
      name: colony.name,
      hull: 'planet',
      x,
      y,
      hullHp: [99999],
      maxHp: 99999,
      shield: colony.planetShield,
      computer: 0,
      ecm: 0,
      maneuver: 0,
      speed: 0,
      attack: 0,
      beamDef: 0,
      missileDef: 1,
      initiative: -1,
      scanner: false,
      repair: 0,
      specials: [],
      cloaked: false,
      skipTurn: false,
      weapons: [],
      moved: true,
      fired: true,
      done: true,
      waited: false,
      retreated: false,
    })
  }
  const battle: BattleState = {
    starId,
    attackerId,
    defenderId,
    round: 1,
    stacks,
    missiles: [],
    log: [`Battle at ${star?.name ?? starId}.`],
    fx: [],
    activeId: null,
    done: false,
    winnerId: null,
    planetHits: 0,
    basesAtStart: colony?.bases ?? 0,
    planetPopAcc: 0,
    planetFactAcc: 0,
    popLost: 0,
    factoriesLost: 0,
    popAtStart: colony?.pop ?? 0,
    factoriesAtStart: colony?.factories ?? 0,
  }
  state.pendingBattle = battle
  pickActive(state)
  advanceAi(state)
  return battle
}

export function bestBaseMissile(owner: { tech: { known: string[] } }): string {
  const order = ['plasma-torpedo', 'zeon', 'hercular', 'pulson', 'needle', 'lance', 'heavy-rocket', 'swift-rocket', 'nuclear-missile']
  return order.find((id) => owner.tech.known.includes(id)) ?? 'nuclear-missile'
}

function activeStacks(battle: BattleState): CombatStack[] {
  return battle.stacks.filter((stack) => stackCount(stack) > 0 && !stack.retreated && stack.designId !== 'planet')
}

function pickActive(state: GameState): void {
  const battle = state.pendingBattle
  if (!battle || battle.done) return
  const ready = activeStacks(battle).filter((stack) => !stack.done && !stack.skipTurn)
  ready.sort((a, b) => {
    const ai = a.waited ? 0 : a.initiative
    const bi = b.waited ? 0 : b.initiative
    if (bi !== ai) return bi - ai
    const aPlayer = a.ownerId === state.playerId ? 1 : 0
    const bPlayer = b.ownerId === state.playerId ? 1 : 0
    return aPlayer - bPlayer
  })
  battle.activeId = ready[0]?.id ?? null
  if (!battle.activeId) endRound(state)
}

function endRound(state: GameState): void {
  const battle = state.pendingBattle
  if (!battle || battle.done) return
  const rng = rngOf(state)
  for (const missile of [...battle.missiles]) {
    const target = battle.stacks.find((stack) => stack.id === missile.targetId)
    if (!target || stackCount(target) <= 0) {
      battle.missiles = battle.missiles.filter((item) => item.id !== missile.id)
      continue
    }
    const steps = Math.max(1, Math.round(missile.speed))
    for (let i = 0; i < steps; i += 1) {
      if (missile.x < target.x) missile.x += 1
      else if (missile.x > target.x) missile.x -= 1
      if (missile.y < target.y) missile.y += 1
      else if (missile.y > target.y) missile.y -= 1
    }
    missile.ttl -= 1
    if (chebyshev(missile.x, missile.y, target.x, target.y) <= 0) {
      const chance = missileHitChance(missile.attack, target.missileDef, missile.tier)
      const roll = rng.int(1, 100)
      const hit = roll <= chance
      battle.fx.push({ kind: missile.kind, fromX: missile.x, fromY: missile.y, toX: target.x, toY: target.y, hit, weaponId: missile.weaponId })
      if (hit) hurt(state, target, missile.damage, false, missile.ownerId, missile.kind)
      battle.missiles = battle.missiles.filter((item) => item.id !== missile.id)
    } else if (missile.ttl <= 0) {
      battle.missiles = battle.missiles.filter((item) => item.id !== missile.id)
    }
  }
  for (const stack of battle.stacks) {
    if (stack.repair > 0) {
      for (let i = 0; i < stack.hullHp.length; i += 1) {
        if (stack.hullHp[i]! > 0) stack.hullHp[i] = Math.min(stack.maxHp, stack.hullHp[i]! + stack.maxHp * stack.repair)
      }
    }
    stack.moved = stack.designId === 'base'
    stack.fired = false
    stack.done = stack.designId === 'planet'
    stack.waited = false
    stack.skipTurn = false
  }
  saveRng(state, rng)
  battle.round += 1
  if (battle.round > 50) {
    for (const stack of battle.stacks) {
      if (stack.ownerId === battle.attackerId) stack.retreated = true
    }
    battle.log.push('Fifty rounds elapsed. The attacker withdraws.')
    finishBattle(state)
    return
  }
  if (checkOver(state)) return
  pickActive(state)
}

function checkOver(state: GameState): boolean {
  const battle = state.pendingBattle
  if (!battle) return true
  const attackers = activeStacks(battle).filter((stack) => stack.ownerId === battle.attackerId)
  const defenders = activeStacks(battle).filter((stack) => stack.ownerId === battle.defenderId)
  if (attackers.length === 0 || defenders.length === 0) {
    finishBattle(state)
    return true
  }
  return false
}

function basesRemain(battle: BattleState): boolean {
  const bases = battle.stacks.find((stack) => stack.id === 'bases')
  return Boolean(bases && stackCount(bases) > 0)
}

function applyColonyBombDamage(state: GameState, battle: BattleState, damage: number, bomb: boolean): void {
  const colony = colonyAt(state, battle.starId)
  if (!colony || damage <= 0) return
  battle.planetHits += damage
  const acc = { pop: battle.planetPopAcc ?? 0, factories: battle.planetFactAcc ?? 0 }
  const lost = applyTacticalPlanetDamage(damage, bomb, basesRemain(battle), acc)
  battle.planetPopAcc = acc.pop
  battle.planetFactAcc = acc.factories
  const popLost = Math.min(colony.pop, lost.popLost)
  const factoriesLost = Math.min(colony.factories, lost.factoriesLost)
  colony.pop = Math.max(0, colony.pop - popLost)
  colony.factories = Math.max(0, colony.factories - factoriesLost)
  battle.popLost = (battle.popLost ?? 0) + popLost
  battle.factoriesLost = (battle.factoriesLost ?? 0) + factoriesLost
}

function hurt(
  state: GameState,
  target: CombatStack,
  raw: number,
  stream: boolean,
  fromId: string,
  kind: WeaponKind | 'beam' = 'beam',
): void {
  const battle = state.pendingBattle
  if (!battle) return
  const shield = target.shield + (target.designId === 'base' || target.designId === 'planet' ? colonyAt(state, battle.starId)?.planetShield ?? 0 : 0)
  const damage = Math.max(0, raw - shield)
  if (damage <= 0) {
    battle.fx.push({ kind: 'shield', fromX: target.x, fromY: target.y, toX: target.x, toY: target.y, hit: true })
    return
  }
  const bomb = kind === 'bomb' || kind === 'bio'
  if (target.designId === 'planet' || (target.designId === 'base' && bomb)) {
    const bases = battle.stacks.find((stack) => stack.id === 'bases')
    if (bases && stackCount(bases) > 0) {
      const killed = applyHits(bases, damage, stream)
      const colony = colonyAt(state, battle.starId)
      if (colony) colony.bases = stackCount(bases)
      if (killed > 0) battle.fx.push({ kind: 'explode', fromX: bases.x, fromY: bases.y, toX: bases.x, toY: bases.y, hit: true })
    } else if (target.designId === 'base') {
      applyHits(target, damage, stream)
    }
    applyColonyBombDamage(state, battle, damage, bomb)
    return
  }
  const killed = applyHits(target, damage, stream)
  if (killed > 0) battle.fx.push({ kind: 'explode', fromX: target.x, fromY: target.y, toX: target.x, toY: target.y, hit: true })
  void fromId
}

function weaponRange(stack: CombatStack, weaponId: string, heavy: boolean): number {
  const def = WEAPON_BY_ID[weaponId]
  if (!def) return 0
  let range = heavy && def.allowHeavy ? def.heavyRange : def.range
  if (def.kind === 'beam' && stack.designId !== 'base') range += 0
  return range
}

export function fireAt(state: GameState, stackId: string, targetId: string): void {
  const battle = state.pendingBattle
  const stack = battle?.stacks.find((item) => item.id === stackId)
  const target = battle?.stacks.find((item) => item.id === targetId)
  if (!battle || !stack || !target || stack.fired || stack.ownerId === target.ownerId) return
  const rng = rngOf(state)
  const dist = chebyshev(stack.x, stack.y, target.x, target.y)
  for (const mount of stack.weapons) {
    const def = WEAPON_BY_ID[mount.id]
    if (!def) continue
    const range = weaponRange(stack, mount.id, mount.heavy) + (stack.weapons && stack.designId !== 'base' ? 0 : 0)
    const baseRange = stack.designId === 'base' && (def.kind === 'missile' || def.kind === 'torpedo') ? range * 2 : range
    if (dist > baseRange) continue
    if ((def.kind === 'bomb' || def.kind === 'bio') && target.designId !== 'planet' && target.designId !== 'base') continue
    const shots = def.shots * mount.count * def.volley
    for (let shot = 0; shot < shots; shot += 1) {
      if (def.ammo > 0) {
        if (mount.ammo <= 0) break
        mount.ammo -= 1
      }
      if (def.kind === 'missile' || def.kind === 'torpedo') {
        battle.missiles.push({
          id: `m${battle.missiles.length}-${battle.round}-${shot}`,
          ownerId: stack.ownerId,
          targetId: target.id,
          x: stack.x,
          y: stack.y,
          speed: def.speed + (stack.designId === 'base' ? 1 : 0),
          ttl: stack.designId === 'base' ? 3 : 2,
          damage: def.max,
          attack: stack.attack + def.tracking,
          tier: def.tier,
          kind: def.kind,
          weaponId: def.id,
        })
        battle.fx.push({ kind: def.kind, fromX: stack.x, fromY: stack.y, toX: target.x, toY: target.y, hit: true, weaponId: def.id })
        continue
      }
      const chance = beamHitChance(stack.attack + (def.kind === 'bomb' ? 0 : 0), target.designId === 'planet' ? target.missileDef : target.beamDef)
      const roll = rng.int(1, 100)
      const max = mount.heavy && def.allowHeavy ? def.heavyMax : def.max
      let dmg = scaledDamage(def.min, max, chance, roll)
      if (def.halveShield) {
        /* shield halving is applied by reducing the shield check: handled in hurt via a temporary */
      }
      battle.fx.push({ kind: def.kind === 'bomb' ? 'bomb' : 'beam', fromX: stack.x, fromY: stack.y, toX: target.x, toY: target.y, hit: dmg > 0, weaponId: def.id })
      if (dmg > 0) {
        if (def.halveShield) {
          const saved = target.shield
          target.shield = Math.floor(saved / 2)
          hurt(state, target, dmg, def.stream, stack.ownerId, def.kind)
          target.shield = saved
        } else hurt(state, target, dmg, def.stream, stack.ownerId, def.kind)
      }
    }
  }
  stack.fired = true
  stack.cloaked = false
  saveRng(state, rng)
  battle.log.push(`${stack.name} fired at ${target.name}.`)
  if (stack.moved || stack.designId === 'base') stack.done = true
  if (checkOver(state)) return
  if (stack.done) pickActive(state)
}

export function moveStack(state: GameState, stackId: string, x: number, y: number): void {
  const battle = state.pendingBattle
  const stack = battle?.stacks.find((item) => item.id === stackId)
  if (!battle || !stack || stack.moved || stack.designId === 'base' || stack.designId === 'planet') return
  if (x < 0 || y < 0 || x >= GRID_W || y >= GRID_H) return
  if (chebyshev(stack.x, stack.y, x, y) > stack.speed) return
  const planet = battle.stacks.find((item) => item.designId === 'planet')
  if (planet && planet.x === x && planet.y === y) return
  if (battle.stacks.some((item) => item.id !== stack.id && stackCount(item) > 0 && !item.retreated && item.x === x && item.y === y && item.designId !== 'planet')) return
  stack.x = x
  stack.y = y
  stack.moved = true
  if (stack.fired) stack.done = true
  if (stack.done) pickActive(state)
}

export function waitStack(state: GameState, stackId: string): void {
  const stack = state.pendingBattle?.stacks.find((item) => item.id === stackId)
  if (!stack || stack.waited) return
  stack.waited = true
  stack.done = false
  pickActive(state)
}

export function retreatStack(state: GameState, stackId: string): void {
  const battle = state.pendingBattle
  const stack = battle?.stacks.find((item) => item.id === stackId)
  if (!battle || !stack) return
  const edge = stack.ownerId === state.playerId || stack.ownerId === battle.attackerId ? 0 : GRID_W - 1
  const onEdge = stack.ownerId === battle.attackerId ? stack.x === 0 : stack.x === GRID_W - 1
  void edge
  if (!onEdge && stack.designId !== 'base') {
    battle.log.push(`${stack.name} must reach its own edge to retreat.`)
    return
  }
  stack.retreated = true
  stack.done = true
  battle.log.push(`${stack.name} retreated.`)
  if (checkOver(state)) return
  pickActive(state)
}

export function doneStack(state: GameState, stackId: string): void {
  const stack = state.pendingBattle?.stacks.find((item) => item.id === stackId)
  if (!stack) return
  stack.done = true
  pickActive(state)
}

const COMBAT_SPECIALS = ['repulsor', 'stasis', 'cloak', 'black-hole', 'pulsar', 'ion-pulsar'] as const

export function usableSpecials(stack: CombatStack): string[] {
  return stack.specials.filter((id) => (COMBAT_SPECIALS as readonly string[]).includes(id))
}

export function activateSpecial(state: GameState, stackId: string, special: string, targetId?: string): void {
  const battle = state.pendingBattle
  const stack = battle?.stacks.find((item) => item.id === stackId)
  if (!battle || !stack || stack.done || !usableSpecials(stack).includes(special)) return
  const target = targetId ? battle.stacks.find((item) => item.id === targetId) : nearestEnemy(battle, stack)
  if (special === 'cloak') {
    stack.cloaked = true
    stack.done = true
    battle.log.push(`${stack.name} cloaks.`)
    pickActive(state)
    return
  }
  if (special === 'black-hole' || special === 'pulsar' || special === 'ion-pulsar') {
    battle.missiles = battle.missiles.filter((missile) => missile.targetId !== stack.id)
    if (target && target.ownerId !== stack.ownerId) hurt(state, target, special === 'black-hole' ? 40 : 18, true, stack.ownerId)
    stack.done = true
    battle.log.push(`${stack.name} fires ${special}.`)
    if (checkOver(state)) return
    pickActive(state)
    return
  }
  if (!target || target.ownerId === stack.ownerId) return
  if (special === 'repulsor') {
    const dx = Math.sign(target.x - stack.x) || 1
    const dy = Math.sign(target.y - stack.y)
    target.x = Math.max(0, Math.min(GRID_W - 1, target.x + dx))
    target.y = Math.max(0, Math.min(GRID_H - 1, target.y + dy))
    stack.done = true
    battle.log.push(`${stack.name} repulses ${target.name}.`)
    pickActive(state)
    return
  }
  if (special === 'stasis') {
    target.skipTurn = true
    target.done = true
    stack.done = true
    battle.log.push(`${stack.name} holds ${target.name} in stasis.`)
    pickActive(state)
  }
}

function nearestEnemy(battle: BattleState, stack: CombatStack): CombatStack | null {
  const foes = activeStacks(battle).filter((item) => item.ownerId !== stack.ownerId && !item.cloaked)
  foes.sort((a, b) => chebyshev(stack.x, stack.y, a.x, a.y) - chebyshev(stack.x, stack.y, b.x, b.y))
  return foes[0] ?? battle.stacks.find((item) => item.designId === 'planet' && item.ownerId !== stack.ownerId) ?? null
}

export function aiAct(state: GameState): void {
  const battle = state.pendingBattle
  if (!battle || battle.done) return
  const stack = battle.stacks.find((item) => item.id === battle.activeId)
  if (!stack) return
  const bombsOnly = stack.weapons.length > 0 && stack.weapons.every((mount) => {
    const kind = WEAPON_BY_ID[mount.id]?.kind
    return kind === 'bomb' || kind === 'bio'
  })
  const planet = battle.stacks.find((item) => item.designId === 'planet' && item.ownerId !== stack.ownerId)
  const foe = bombsOnly && planet ? planet : nearestEnemy(battle, stack)
  if (!foe) {
    stack.done = true
    pickActive(state)
    return
  }
  const dist = chebyshev(stack.x, stack.y, foe.x, foe.y)
  const range = Math.max(1, ...stack.weapons.map((mount) => weaponRange(stack, mount.id, mount.heavy)))
  if (stack.weapons.length > 0 && dist <= range && !stack.fired) fireAt(state, stack.id, foe.id)
  const live = state.pendingBattle?.stacks.find((item) => item.id === stack.id)
  if (!live || live.done || state.pendingBattle?.done) return
  if (!live.moved && live.designId !== 'base') {
    const stepX = Math.sign(foe.x - live.x)
    const stepY = Math.sign(foe.y - live.y)
    const nx = Math.max(0, Math.min(GRID_W - 1, live.x + stepX * Math.min(live.speed, Math.abs(foe.x - live.x))))
    const ny = Math.max(0, Math.min(GRID_H - 1, live.y + stepY * Math.min(live.speed, Math.abs(foe.y - live.y))))
    moveStack(state, live.id, nx === live.x && ny === live.y ? live.x : nx, ny)
  }
  const again = state.pendingBattle?.stacks.find((item) => item.id === stack.id)
  if (again && !again.done) {
    again.done = true
    pickActive(state)
  }
}

export function advanceAi(state: GameState): void {
  let guard = 0
  while (state.pendingBattle && !state.pendingBattle.done && guard < 400) {
    guard += 1
    const battle = state.pendingBattle
    const stack = battle.stacks.find((item) => item.id === battle.activeId)
    if (!stack) break
    if (stack.ownerId === state.playerId) break
    aiAct(state)
  }
}

export function autoResolveBattle(state: GameState): void {
  let guard = 0
  while (state.pendingBattle && !state.pendingBattle.done && guard < 800) {
    guard += 1
    const battle = state.pendingBattle
    const stack = battle.stacks.find((item) => item.id === battle.activeId)
    if (!stack) {
      pickActive(state)
      continue
    }
    aiAct(state)
  }
  if (state.pendingBattle && !state.pendingBattle.done) finishBattle(state)
}

function nearestFriendly(state: GameState, ownerId: string, fromId: string): string | null {
  const from = starById(state, fromId)
  let best: string | null = null
  let bestD = Infinity
  for (const colony of state.colonies) {
    if (colony.ownerId !== ownerId) continue
    const star = starById(state, colony.starId)
    if (!star || !from) continue
    const d = Math.hypot(star.x - from.x, star.y - from.y)
    if (d < bestD) {
      bestD = d
      best = colony.starId
    }
  }
  return best
}

export function finishBattle(state: GameState): void {
  const battle = state.pendingBattle
  if (!battle) return
  const attackers = activeStacks(battle).filter((stack) => stack.ownerId === battle.attackerId)
  const defenders = activeStacks(battle).filter((stack) => stack.ownerId === battle.defenderId)
  battle.winnerId = attackers.length > 0 && defenders.length === 0 ? battle.attackerId : battle.defenderId
  battle.done = true
  const counts = new Map<string, Record<string, number>>()
  const retreated = new Map<string, Record<string, number>>()
  for (const stack of battle.stacks) {
    if (!stack.fleetId || stack.designId === 'base' || stack.designId === 'planet') continue
    const bucket = stack.retreated ? retreated : counts
    const key = stack.fleetId
    const ships = bucket.get(key) ?? {}
    ships[stack.designId] = (ships[stack.designId] ?? 0) + stackCount(stack)
    bucket.set(key, ships)
  }
  for (const fleet of state.fleets) {
    if (fleet.starId !== battle.starId) continue
    if (fleet.ownerId !== battle.attackerId && fleet.ownerId !== battle.defenderId) continue
    fleet.ships = counts.get(fleet.id) ?? {}
  }
  for (const [fleetId, ships] of retreated) {
    const source = state.fleets.find((fleet) => fleet.id === fleetId)
    const owner = source?.ownerId
    if (!owner) continue
    const dest = nearestFriendly(state, owner, battle.starId)
    if (!dest) continue
    const star = starById(state, dest)
    state.fleets.push({
      id: `retreat-${fleetId}-${state.turn}`,
      ownerId: owner,
      starId: dest,
      destStarId: null,
      fromStarId: null,
      x: star?.x ?? 0,
      y: star?.y ?? 0,
      ships,
      remaining: 0,
      speed: 1,
      arrived: false,
    })
  }
  let colony = colonyAt(state, battle.starId)
  const baseStack = battle.stacks.find((stack) => stack.id === 'bases')
  if (colony && baseStack) colony.bases = stackCount(baseStack)
  if (colony && colony.pop <= 0) {
    state.colonies = state.colonies.filter((item) => item.starId !== battle.starId)
    colony = undefined
  }
  if (battle.defenderId === GUARDIAN_ID || battle.attackerId === GUARDIAN_ID) {
    const guardianLeft = battle.stacks.some((stack) => stack.ownerId === GUARDIAN_ID && stackCount(stack) > 0 && !stack.retreated)
    if (!guardianLeft) {
      const winner = battle.winnerId && battle.winnerId !== GUARDIAN_ID ? battle.winnerId : battle.attackerId
      const rng = new Rng(state.rngState)
      awardGuardianSpoils(state, winner, rng)
      state.rngState = rng.state
    } else {
      const guardianFleet = state.fleets.find((fleet) => fleet.ownerId === GUARDIAN_ID)
      if (guardianFleet) guardianFleet.ships = { guardian: 1 }
    }
  }
  state.fleets = state.fleets.filter((fleet) => fleet.ownerId === GUARDIAN_ID || Object.values(fleet.ships).some((n) => n > 0))
  const attackerLeft = state.fleets.some((fleet) => fleet.ownerId === battle.attackerId && fleet.starId === battle.starId && combatShips(fleet.ships) > 0)
  const defenderLeft = state.fleets.some((fleet) => fleet.ownerId === battle.defenderId && fleet.starId === battle.starId && combatShips(fleet.ships) > 0)
  const basesLeft = colony?.bases ?? 0
  if (attackerLeft && !defenderLeft && colony && colony.ownerId !== battle.attackerId && basesLeft <= 0) {
    state.pendingBombard = { starId: battle.starId, attackerId: battle.attackerId }
    if (!state.settledStars.includes(battle.starId)) state.settledStars.push(battle.starId)
  }
  if (!state.settledStars.includes(battle.starId)) state.settledStars.push(battle.starId)
  const playerIn = battle.attackerId === state.playerId || battle.defenderId === state.playerId
  if (playerIn) state.pendingBattleReport = buildBattleReport(state, battle)
  else state.pendingBattle = null
  void HULL_DEFS
}

export function ackBattleReport(state: GameState): void {
  state.pendingBattleReport = null
  state.pendingBattle = null
}

function addCount(bucket: Record<string, number>, name: string, count: number): void {
  if (count <= 0) return
  bucket[name] = (bucket[name] ?? 0) + count
}

function sideReport(battle: BattleState, empireId: string): { empireId: string; lost: Record<string, number>; survived: Record<string, number> } {
  const lost: Record<string, number> = {}
  const survived: Record<string, number> = {}
  for (const stack of battle.stacks) {
    if (stack.ownerId !== empireId || stack.designId === 'base' || stack.designId === 'planet') continue
    const start = stack.hullHp.length
    const live = stack.retreated ? 0 : stackCount(stack)
    const kept = stack.retreated ? stackCount(stack) : live
    addCount(survived, stack.name, kept)
    addCount(lost, stack.name, Math.max(0, start - kept))
  }
  return { empireId, lost, survived }
}

function buildBattleReport(state: GameState, battle: BattleState): BattleReport {
  const playerId = state.playerId
  const playerStacks = battle.stacks.filter((stack) => stack.ownerId === playerId && stack.designId !== 'planet' && stack.designId !== 'base')
  const playerRetreated = playerStacks.length > 0 && playerStacks.every((stack) => stack.retreated || stackCount(stack) <= 0) && playerStacks.some((stack) => stack.retreated)
  const timeout = battle.round > 50
  let result: BattleReport['result'] = battle.winnerId === playerId ? 'Victory' : 'Defeat'
  if (playerRetreated) result = 'Retreated'
  else if (timeout) result = battle.winnerId === playerId ? 'Victory' : 'Draw'
  const basesLeft = battle.stacks.find((stack) => stack.id === 'bases')
  return {
    starId: battle.starId,
    result,
    attacker: sideReport(battle, battle.attackerId),
    defender: sideReport(battle, battle.defenderId),
    basesDestroyed: Math.max(0, (battle.basesAtStart ?? 0) - (basesLeft ? stackCount(basesLeft) : 0)),
    planetHits: battle.planetHits,
    planetInvolved: battle.stacks.some((stack) => stack.designId === 'planet'),
    popLost: battle.popLost ?? 0,
    factoriesLost: battle.factoriesLost ?? 0,
  }
}

export function combatShips(ships: Record<string, number>): number {
  return Object.entries(ships).reduce((sum, [id, n]) => sum + (id === 'transport' ? 0 : n), 0)
}

export function reachable(battle: BattleState, stack: CombatStack): { x: number; y: number }[] {
  const cells: { x: number; y: number }[] = []
  const planet = battle.stacks.find((item) => item.designId === 'planet')
  for (let y = 0; y < GRID_H; y += 1) {
    for (let x = 0; x < GRID_W; x += 1) {
      if (chebyshev(stack.x, stack.y, x, y) > stack.speed) continue
      if (planet && planet.x === x && planet.y === y) continue
      if (battle.stacks.some((item) => item.id !== stack.id && stackCount(item) > 0 && !item.retreated && item.x === x && item.y === y && item.designId !== 'planet')) continue
      cells.push({ x, y })
    }
  }
  return cells
}

export function inWeaponRange(stack: CombatStack, target: CombatStack): boolean {
  const dist = chebyshev(stack.x, stack.y, target.x, target.y)
  return stack.weapons.some((mount) => dist <= weaponRange(stack, mount.id, mount.heavy))
}

export type { HullId }
