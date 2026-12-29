import { describe, expect, it } from 'vitest'
import { applyCommand, createBattle, createGame, GRID_H, GRID_W, moveStack, PLANET_ROW } from '../index'
import type { GameState } from '../types'

function battleGame(seed = 11): GameState {
  return createGame({
    seed,
    galaxySize: 'small',
    difficulty: 'average',
    opponents: 1,
    raceId: 'terran',
    color: '#3aa0ff',
    leaderName: 'Chancellor',
    homeworldName: 'Terra',
  })
}

describe('MOO1 tactical combat arena', () => {
  it('uses a 10×9 grid with far-left and far-right starting columns', () => {
    expect(GRID_W).toBe(10)
    expect(GRID_H).toBe(9)
    const state = battleGame()
    const foe = state.empires[1]!
    const foeHome = state.colonies.find((colony) => colony.ownerId === foe.id)!
    const playerFleet = state.fleets.find((fleet) => fleet.ownerId === state.playerId)!
    playerFleet.starId = foeHome.starId
    playerFleet.ships = { fighter: 3, scout: 1 }
    createBattle(state, foeHome.starId, state.playerId, foe.id)
    const battle = state.pendingBattle!
    const playerStacks = battle.stacks.filter((stack) => stack.ownerId === state.playerId)
    const enemyStacks = battle.stacks.filter((stack) => stack.ownerId === foe.id && stack.designId !== 'planet' && stack.designId !== 'base')
    expect(playerStacks.length).toBeGreaterThan(0)
    expect(enemyStacks.length).toBeGreaterThan(0)
    expect(playerStacks.every((stack) => stack.x === 0)).toBe(true)
    expect(enemyStacks.every((stack) => stack.x === 9)).toBe(true)
    expect(playerStacks.every((stack) => stack.y >= 0 && stack.y <= 8)).toBe(true)
    expect(new Set(playerStacks.map((stack) => stack.y)).size).toBe(playerStacks.length)
    expect(playerStacks.some((stack) => stack.y === PLANET_ROW)).toBe(true)
  })

  it('places an enemy-owned planet on column 8, row 4 and blocks that square', () => {
    const state = battleGame(13)
    const foe = state.empires[1]!
    const foeHome = state.colonies.find((colony) => colony.ownerId === foe.id)!
    foeHome.bases = 4
    const playerFleet = state.fleets.find((fleet) => fleet.ownerId === state.playerId)!
    playerFleet.starId = foeHome.starId
    playerFleet.ships = { fighter: 2 }
    createBattle(state, foeHome.starId, state.playerId, foe.id)
    const planet = state.pendingBattle!.stacks.find((stack) => stack.designId === 'planet')
    expect(planet).toMatchObject({ x: 8, y: PLANET_ROW })
    const attacker = state.pendingBattle!.stacks.find((stack) => stack.ownerId === state.playerId)!
    attacker.x = 7
    attacker.y = PLANET_ROW
    attacker.speed = 4
    attacker.moved = false
    moveStack(state, attacker.id, 8, PLANET_ROW)
    expect(attacker.x).toBe(7)
    expect(attacker.y).toBe(PLANET_ROW)
  })

  it('places a player-owned defended planet on column 1, row 4', () => {
    const state = battleGame(17)
    const home = state.colonies.find((colony) => colony.ownerId === state.playerId)!
    home.bases = 6
    const foe = state.empires[1]!
    const fleet = state.fleets.find((item) => item.ownerId === foe.id)!
    fleet.starId = home.starId
    fleet.ships = { fighter: 2 }
    createBattle(state, home.starId, foe.id, state.playerId)
    const planet = state.pendingBattle!.stacks.find((stack) => stack.designId === 'planet')
    expect(planet).toMatchObject({ x: 1, y: PLANET_ROW, ownerId: state.playerId })
    const defenders = state.pendingBattle!.stacks.filter((stack) => stack.ownerId === state.playerId && stack.designId !== 'planet' && stack.designId !== 'base')
    expect(defenders.every((stack) => stack.x === 0)).toBe(true)
  })

  it('keeps auto-resolve and retreat commands working on the MOO1 grid', () => {
    const state = battleGame(19)
    const foe = state.empires[1]!
    const foeHome = state.colonies.find((colony) => colony.ownerId === foe.id)!
    const playerFleet = state.fleets.find((fleet) => fleet.ownerId === state.playerId)!
    playerFleet.starId = foeHome.starId
    playerFleet.ships = { fighter: 4 }
    state.fleets = state.fleets.filter((fleet) => fleet.ownerId === state.playerId || fleet.starId !== foeHome.starId)
    createBattle(state, foeHome.starId, state.playerId, foe.id)
    const resolved = applyCommand(state, { type: 'combatResolve' })
    expect(resolved.pendingBattleReport).toBeTruthy()
    const closed = applyCommand(resolved, { type: 'ackBattleReport' })
    expect(closed.pendingBattle).toBeNull()
    expect(closed.pendingBattleReport).toBeNull()
  })
})
