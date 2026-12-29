import { describe, expect, it } from 'vitest'
import { applyCommand, createGame } from '../index'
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
  state.turn = 40
  state.year = 2339
  return state
}

function defendHome(opts: { bases?: number; playerShips?: Record<string, number>; foeShips?: Record<string, number> } = {}): GameState {
  const state = campaign()
  const home = state.colonies.find((colony) => colony.ownerId === state.playerId)!
  home.bases = opts.bases ?? 8
  const playerFleet = state.fleets.find((fleet) => fleet.ownerId === state.playerId)!
  playerFleet.ships = { ...(opts.playerShips ?? { fighter: 4 }) }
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

function playAuto(state: GameState): GameState {
  let next = state
  for (let guard = 0; guard < 800 && next.pendingBattle && !next.pendingBattle.done; guard += 1) {
    next = applyCommand(next, { type: 'combatStep' })
  }
  return next
}

describe('visible auto playback and battle reports', () => {
  it('plays an auto battle to completion, shows a report, then advances the turn', () => {
    let state = defendHome({ bases: 6, playerShips: { fighter: 5 }, foeShips: { fighter: 2 } })
    const startTurn = state.turn
    state = applyCommand(state, { type: 'endTurn' })
    expect(state.pendingBattle).toBeTruthy()
    expect(state.pendingBattleReport).toBeNull()
    state = playAuto(state)
    expect(state.pendingBattle?.done).toBe(true)
    expect(state.pendingBattleReport).toBeTruthy()
    expect(state.midTurn).toBe(true)
    expect(state.turn).toBe(startTurn)
    state = applyCommand(state, { type: 'ackBattleReport' })
    expect(state.pendingBattle).toBeNull()
    expect(state.pendingBattleReport).toBeNull()
    expect(state.turn).toBeGreaterThan(startTurn)
  })

  it('lets the player switch from auto to manual and back mid-battle', () => {
    let state = defendHome({ bases: 4, playerShips: { fighter: 6 }, foeShips: { fighter: 3 } })
    state = applyCommand(state, { type: 'endTurn' })
    expect(state.pendingBattle).toBeTruthy()
    state = applyCommand(state, { type: 'combatStep' })
    state = applyCommand(state, { type: 'combatStep' })
    expect(state.pendingBattle && !state.pendingBattle.done).toBe(true)
    state = applyCommand(state, { type: 'combatResumeAi' })
    const battle = state.pendingBattle
    expect(battle).toBeTruthy()
    const active = battle!.stacks.find((stack) => stack.id === battle!.activeId)
    if (active && active.ownerId === state.playerId && !battle!.done) {
      state = applyCommand(state, { type: 'combatDone', stackId: active.id })
    }
    state = applyCommand(state, { type: 'combatStep' })
    expect(state.pendingBattle || state.pendingBattleReport).toBeTruthy()
    state = playAuto(state)
    expect(state.pendingBattleReport).toBeTruthy()
    const startTurn = 40
    state = applyCommand(state, { type: 'ackBattleReport' })
    expect(state.turn).toBeGreaterThan(startTurn)
  })

  it('records a defender win through auto playback and then resumes the turn', () => {
    let state = defendHome({ bases: 12, playerShips: { fighter: 0 }, foeShips: { fighter: 1 } })
    state.fleets = state.fleets.filter((fleet) => fleet.ownerId !== state.playerId)
    const startTurn = state.turn
    state = applyCommand(state, { type: 'endTurn' })
    expect(state.pendingBattle?.defenderId).toBe(state.playerId)
    state = playAuto(state)
    expect(state.pendingBattleReport?.result).toBe('Victory')
    expect(state.pendingBattleReport?.planetInvolved).toBe(true)
    state = applyCommand(state, { type: 'ackBattleReport' })
    expect(state.pendingBattle).toBeNull()
    expect(state.midTurn).toBe(false)
    expect(state.turn).toBeGreaterThan(startTurn)
  })
})
