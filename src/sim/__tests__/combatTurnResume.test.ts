import { describe, expect, it } from 'vitest'
import { applyCommand, createGame, deserializeGame, serializeGame, turnBlocker } from '../index'
import type { GameState } from '../types'

function campaign(seed = 21): GameState {
  const state = createGame({
    seed,
    galaxySize: 'small',
    difficulty: 'average',
    opponents: 1,
    raceId: 'terran',
    color: '#3aa0ff',
    leaderName: 'Chancellor',
    homeworldName: 'Terra',
  })
  state.turn = 99
  state.year = 2398
  return state
}

function living(stack: { hullHp: number[]; retreated: boolean }): boolean {
  return stack.hullHp.some((hp) => hp > 0) && !stack.retreated
}

function ackNotices(state: GameState): GameState {
  let next = state
  for (let guard = 0; guard < 40; guard += 1) {
    if (next.pendingBattle || next.pendingBombard || next.pendingInvasion) return next
    if (next.pendingTech) next = applyCommand(next, { type: 'ackTech' })
    else if (next.pendingSalvage) next = applyCommand(next, { type: 'ackSalvage' })
    else if (next.pendingSpy) next = applyCommand(next, { type: 'ackSpy' })
    else if (next.pendingSteal || next.pendingSabotage) next = applyCommand(next, { type: 'skipCovert' })
    else if (next.pendingGnn) next = applyCommand(next, { type: 'ackGnn' })
    else if (next.pendingAudience) next = applyCommand(next, { type: 'closeAudience' })
    else if (next.pendingCouncil) next = applyCommand(next, { type: 'voteCouncil', candidateId: null })
    else if (next.pendingCouncilVerdict) next = applyCommand(next, { type: 'councilVerdict', accept: false })
    else if (next.pendingColonize) next = applyCommand(next, { type: 'colonize', accept: false })
    else break
  }
  return next
}

function playBattle(state: GameState, preferRetreat = false): GameState {
  let next = state
  for (let guard = 0; guard < 500 && next.pendingBattle && !next.pendingBattle.done; guard += 1) {
    const battle = next.pendingBattle
    const active = battle.stacks.find((stack) => stack.id === battle.activeId)
    if (!active || active.ownerId !== next.playerId) {
      next = applyCommand(next, { type: 'combatAuto' })
      continue
    }
    if (preferRetreat && active.designId !== 'base' && active.designId !== 'planet') {
      const edge = battle.attackerId === next.playerId ? 0 : 9
      if (active.x !== edge) next = applyCommand(next, { type: 'combatMove', stackId: active.id, x: edge, y: active.y })
      else next = applyCommand(next, { type: 'combatRetreat', stackId: active.id })
      continue
    }
    const foe = battle.stacks.find((stack) => stack.ownerId !== next.playerId && stack.designId !== 'planet' && living(stack))
    if (foe && !active.fired && active.weapons.length > 0) {
      next = applyCommand(next, { type: 'combatFire', stackId: active.id, targetId: foe.id })
    } else {
      next = applyCommand(next, { type: 'combatDone', stackId: active.id })
    }
  }
  if (next.pendingBattleReport) next = applyCommand(next, { type: 'ackBattleReport' })
  return next
}

function defendHome(opts: { bases?: number; playerShips?: Record<string, number>; foeShips?: Record<string, number>; seed?: number }): GameState {
  const state = campaign(opts.seed ?? 21)
  const home = state.colonies.find((colony) => colony.ownerId === state.playerId)!
  home.bases = opts.bases ?? 8
  const playerFleet = state.fleets.find((fleet) => fleet.ownerId === state.playerId)!
  if (opts.playerShips) playerFleet.ships = { ...opts.playerShips }
  else playerFleet.ships = { fighter: 4 }
  if (opts.playerShips && Object.values(opts.playerShips).every((count) => count <= 0)) {
    state.fleets = state.fleets.filter((fleet) => fleet.ownerId !== state.playerId)
  }
  const foe = state.empires[1]!
  const foeHome = state.colonies.find((colony) => colony.ownerId === foe.id)!
  const foeFleet = state.fleets.find((fleet) => fleet.ownerId === foe.id)!
  foeFleet.starId = foeHome.starId
  foeFleet.ships = { ...(opts.foeShips ?? { fighter: 1 }) }
  foeFleet.destStarId = home.starId
  foeFleet.fromStarId = foeHome.starId
  foeFleet.remaining = 1
  return state
}

function attackFoe(opts: { foeShips?: Record<string, number>; playerShips?: Record<string, number>; bases?: number; seed?: number }): GameState {
  const state = campaign(opts.seed ?? 21)
  const foeHome = state.colonies.find((colony) => colony.ownerId !== state.playerId)!
  foeHome.bases = opts.bases ?? 0
  const foeFleet = state.fleets.find((fleet) => fleet.ownerId !== state.playerId && fleet.starId === foeHome.starId)
  if (foeFleet) foeFleet.ships = { ...(opts.foeShips ?? { fighter: 1 }) }
  const playerFleet = state.fleets.find((fleet) => fleet.ownerId === state.playerId)!
  playerFleet.starId = foeHome.starId
  playerFleet.destStarId = null
  playerFleet.ships = { ...(opts.playerShips ?? { fighter: 8 }) }
  return state
}

function expectTurnResumes(state: GameState, startTurn: number): GameState {
  expect(state.pendingBattle).toBeNull()
  expect(state.midTurn).toBe(false)
  const cleared = ackNotices(state)
  expect(cleared.turn).toBeGreaterThan(startTurn)
  const next = applyCommand(cleared, { type: 'endTurn' })
  expect(turnBlocker(cleared)).toBeNull()
  expect(next.turn === cleared.turn + 1 || Boolean(next.pendingBattle || next.pendingBombard || next.pendingInvasion || next.midTurn)).toBe(true)
  return cleared
}

describe('combat resolution resumes the interrupted turn', () => {
  it('advances the turn after the player defends a planet and wins with missile bases', () => {
    let state = defendHome({ bases: 10, playerShips: { fighter: 0 }, foeShips: { fighter: 1 } })
    const startTurn = state.turn
    state = applyCommand(state, { type: 'endTurn' })
    expect(state.pendingBattle?.defenderId).toBe(state.playerId)
    expect(state.pendingBattle?.stacks.some((stack) => stack.designId === 'base')).toBe(true)
    state = playBattle(state)
    expectTurnResumes(state, startTurn)
  })

  it('advances the turn after the player defends with ships and wins', () => {
    let state = defendHome({ bases: 2, playerShips: { fighter: 8 }, foeShips: { fighter: 1 } })
    const startTurn = state.turn
    state = applyCommand(state, { type: 'endTurn' })
    expect(state.pendingBattle?.defenderId).toBe(state.playerId)
    state = playBattle(state)
    expectTurnResumes(state, startTurn)
  })

  it('advances the turn after the player attacks and wins', () => {
    let state = attackFoe({ playerShips: { fighter: 10 }, foeShips: { scout: 1 }, bases: 4 })
    const startTurn = state.turn
    state = applyCommand(state, { type: 'endTurn' })
    expect(state.pendingBattle?.attackerId).toBe(state.playerId)
    state = playBattle(state)
    if (state.pendingBombard) state = applyCommand(state, { type: 'bombard', accept: false })
    expectTurnResumes(state, startTurn)
  })

  it('advances the turn after the defender loses', () => {
    let state = defendHome({ bases: 0, playerShips: { scout: 1 }, foeShips: { fighter: 16 } })
    const startTurn = state.turn
    state = applyCommand(state, { type: 'endTurn' })
    expect(state.pendingBattle?.defenderId).toBe(state.playerId)
    state = playBattle(state)
    if (state.pendingBombard) state = applyCommand(state, { type: 'bombard', accept: false })
    if (state.pendingInvasion) state = applyCommand(state, { type: 'ackInvasion' })
    expectTurnResumes(state, startTurn)
  })

  it('advances the turn after the player retreats from battle', () => {
    let state = attackFoe({ playerShips: { fighter: 3 }, foeShips: { fighter: 3 }, bases: 4 })
    const startTurn = state.turn
    state = applyCommand(state, { type: 'endTurn' })
    expect(state.pendingBattle).toBeTruthy()
    state = playBattle(state, true)
    if (state.pendingBattle && !state.pendingBattle.done) state = applyCommand(state, { type: 'combatResolve' })
    if (state.pendingBattleReport) state = applyCommand(state, { type: 'ackBattleReport' })
    if (state.pendingBombard) state = applyCommand(state, { type: 'bombard', accept: false })
    expectTurnResumes(state, startTurn)
  })

  it('advances the turn after auto-resolve, including missile-base defense', () => {
    let state = defendHome({ bases: 12, playerShips: { fighter: 2 }, foeShips: { fighter: 2 } })
    const startTurn = state.turn
    state = applyCommand(state, { type: 'endTurn' })
    expect(state.pendingBattle).toBeTruthy()
    state = applyCommand(state, { type: 'combatResolve' })
    expect(state.pendingBattleReport).toBeTruthy()
    state = applyCommand(state, { type: 'ackBattleReport' })
    if (state.pendingBombard) state = applyCommand(state, { type: 'bombard', accept: false })
    expectTurnResumes(state, startTurn)
  })

  it('advances the turn after two defensive battles in one turn', () => {
    const state = defendHome({ bases: 8, playerShips: { fighter: 4 }, foeShips: { fighter: 1 } })
    const home = state.colonies.find((colony) => colony.ownerId === state.playerId)!
    const otherStar = state.stars.find((star) => star.planet && !state.colonies.some((colony) => colony.starId === star.id))!
    state.colonies.push({ ...home, starId: otherStar.id, name: 'Outpost', bases: 6 })
    state.fleets.push({
      id: 'atk-2',
      ownerId: state.empires[1]!.id,
      starId: otherStar.id,
      destStarId: null,
      fromStarId: null,
      x: otherStar.x,
      y: otherStar.y,
      ships: { fighter: 1 },
      remaining: 0,
      speed: 2,
      arrived: true,
    })
    const startTurn = state.turn
    let next = applyCommand(state, { type: 'endTurn' })
    expect(next.pendingBattle).toBeTruthy()
    next = playBattle(next)
    if (next.pendingBattle && !next.pendingBattle.done) next = playBattle(next)
    expectTurnResumes(next, startTurn)
  })

  it('advances the turn after mutual destruction in orbit', () => {
    let state = attackFoe({ playerShips: { scout: 1 }, foeShips: { scout: 1 }, bases: 2 })
    const startTurn = state.turn
    state = applyCommand(state, { type: 'endTurn' })
    const battle = state.pendingBattle
    expect(battle).toBeTruthy()
    for (const stack of battle!.stacks) {
      if (stack.designId === 'planet') continue
      stack.hullHp = stack.hullHp.map(() => 1)
    }
    state = playBattle(state)
    if (state.pendingBombard) state = applyCommand(state, { type: 'bombard', accept: false })
    expectTurnResumes(state, startTurn)
  })

  it('saves right after a defender win, reloads, and advances the turn', () => {
    let state = defendHome({ bases: 10, playerShips: { fighter: 0 }, foeShips: { fighter: 1 } })
    const startTurn = state.turn
    state = applyCommand(state, { type: 'endTurn' })
    expect(state.pendingBattle?.defenderId).toBe(state.playerId)
    state = playBattle(state)
    expect(state.pendingBattle).toBeNull()
    expect(state.pendingBattleReport).toBeNull()
    expect(state.midTurn).toBe(false)
    const loaded = deserializeGame(serializeGame(state))
    expect(loaded).toBeTruthy()
    const cleared = ackNotices(loaded!)
    expect(cleared.turn).toBeGreaterThan(startTurn)
    const next = applyCommand(cleared, { type: 'endTurn' })
    expect(next.turn === cleared.turn && next === cleared).toBe(false)
  })

  it('recovers a stuck mid-turn save so Next Turn can continue the campaign', () => {
    let state = defendHome({ bases: 10, playerShips: { fighter: 0 }, foeShips: { fighter: 1 } })
    state = applyCommand(state, { type: 'endTurn' })
    state = playBattle(state)
    const stuck = JSON.parse(serializeGame(state)) as GameState
    stuck.midTurn = true
    stuck.pendingBattle = null
    stuck.turn = 99
    stuck.year = 2398
    stuck.fleets.push({
      id: 'empty-attacker',
      ownerId: state.empires[1]!.id,
      starId: state.colonies.find((colony) => colony.ownerId === state.playerId)!.starId,
      destStarId: null,
      fromStarId: null,
      x: 0,
      y: 0,
      ships: { fighter: 0 },
      remaining: 0,
      speed: 1,
      arrived: true,
    })
    const loaded = deserializeGame(JSON.stringify(stuck))
    expect(loaded).toBeTruthy()
    expect(loaded!.midTurn).toBe(false)
    expect(loaded!.fleets.some((fleet) => fleet.id === 'empty-attacker')).toBe(false)
    const cleared = ackNotices(loaded!)
    expect(cleared.turn).toBeGreaterThanOrEqual(99)
    const next = applyCommand(cleared, { type: 'endTurn' })
    expect(next === cleared && next.turn === cleared.turn).toBe(false)
  })
})
