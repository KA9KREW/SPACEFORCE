import { describe, expect, it } from 'vitest'
import {
  applyCommand,
  colonyAt,
  colonyNet,
  colonyRebelling,
  createGame,
  resolveRebellion,
  turnBlocker,
} from '../index'
import type { Colony, GameState } from '../types'

function game(seed = 41): GameState {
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

function clearBlocks(current: GameState): GameState {
  let next = current
  let guard = 0
  while (guard < 40 && turnBlocker(next)) {
    guard += 1
    const blocker = turnBlocker(next)
    if (blocker === 'pendingTech') next = applyCommand(next, { type: 'ackTech' })
    else if (blocker === 'pendingSalvage') next = applyCommand(next, { type: 'ackSalvage' })
    else if (blocker === 'pendingBattle') next = applyCommand(next, { type: 'combatResolve' })
    else if (blocker === 'pendingBattleReport') next = applyCommand(next, { type: 'ackBattleReport' })
    else if (blocker === 'pendingBombard') next = applyCommand(next, { type: 'bombard', accept: false })
    else if (blocker === 'pendingInvasion') next = applyCommand(next, { type: 'ackInvasion' })
    else if (blocker === 'pendingColonize') next = applyCommand(next, { type: 'colonize', accept: true })
    else if (blocker === 'pendingSteal' || blocker === 'pendingSabotage') next = applyCommand(next, { type: 'skipCovert' })
    else if (blocker === 'pendingSpy') next = applyCommand(next, { type: 'ackSpy' })
    else if (blocker === 'pendingAudience') next = applyCommand(next, { type: 'answerAudience', accept: false })
    else if (blocker === 'pendingGnn') next = applyCommand(next, { type: 'ackGnn' })
    else if (blocker === 'pendingCouncil') next = applyCommand(next, { type: 'voteCouncil', candidateId: null })
    else if (blocker === 'pendingCouncilVerdict') next = applyCommand(next, { type: 'councilVerdict', accept: false })
    else break
  }
  return next
}

function endTurn(state: GameState): GameState {
  return clearBlocks(applyCommand(state, { type: 'endTurn' }))
}

function playerHome(state: GameState): Colony {
  return state.colonies.find((colony) => colony.ownerId === state.playerId)!
}

function addPlayerColony(state: GameState, starId: string, pop: number): Colony {
  const home = playerHome(state)
  const colony: Colony = {
    ...home,
    starId,
    name: 'Outpost',
    pop,
    rebels: 0,
    plague: 0,
    justColonized: false,
    sliders: { ...home.sliders },
    locks: { ...home.locks },
  }
  state.colonies.push(colony)
  return colony
}

function nearbyEmptyStar(state: GameState, fromStarId: string) {
  const from = state.stars.find((star) => star.id === fromStarId)!
  const star = state.stars.find((item) => item.planet && item.id !== fromStarId && !colonyAt(state, item.id))!
  star.x = from.x + 1.2
  star.y = from.y
  return star
}

describe('colony rebellion', () => {
  it('never decreases rebels without player or AI action', () => {
    let state = game(41)
    const home = playerHome(state)
    home.rebels = 12
    const start = home.rebels
    for (let turn = 0; turn < 6; turn += 1) {
      const before = colonyAt(state, home.starId)!.rebels
      state = endTurn(state)
      const after = colonyAt(state, home.starId)
      expect(after).toBeTruthy()
      expect(after!.rebels).toBeGreaterThanOrEqual(before)
    }
    expect(colonyAt(state, home.starId)!.rebels).toBeGreaterThanOrEqual(start)

    const revolting = colonyAt(state, home.starId)!
    revolting.rebels = Math.ceil(revolting.pop * 0.5)
    const revoltStart = revolting.rebels
    expect(colonyRebelling(revolting)).toBe(true)
    expect(colonyNet(state, revolting)).toBe(0)
    for (let turn = 0; turn < 4; turn += 1) {
      const before = colonyAt(state, home.starId)!.rebels
      state = endTurn(state)
      expect(colonyAt(state, home.starId)!.rebels).toBeGreaterThanOrEqual(before)
    }
    expect(colonyAt(state, home.starId)!.rebels).toBeGreaterThanOrEqual(revoltStart)
    expect(colonyRebelling(colonyAt(state, home.starId)!)).toBe(true)
  })

  it('clears the revolt when a quell wins and lets the colony produce again', () => {
    const state = game(42)
    const home = playerHome(state)
    home.pop = 40
    const star = nearbyEmptyStar(state, home.starId)
    const colony = addPlayerColony(state, star.id, 20)
    colony.rebels = 1
    colony.bases = 8
    expect(colonyRebelling(colony)).toBe(false)
    colony.rebels = 10
    expect(colonyRebelling(colony)).toBe(true)
    expect(colonyNet(state, colony)).toBe(0)

    const report = resolveRebellion(state, colony.starId, state.playerId, 80)
    expect(report.rebellion).toBe(true)
    expect(report.captured).toBe(true)
    expect(colony.rebels).toBe(0)
    expect(colonyRebelling(colony)).toBe(false)
    expect(colony.pop).toBeGreaterThan(0)
    expect(colonyNet(state, colony)).toBeGreaterThan(0)
  })

  it('reduces rebels when a quell loses and leaves the colony in revolt', () => {
    const state = game(43)
    const home = playerHome(state)
    const star = nearbyEmptyStar(state, home.starId)
    const colony = addPlayerColony(state, star.id, 40)
    colony.rebels = 30
    const before = colony.rebels
    expect(colonyRebelling(colony)).toBe(true)

    const report = resolveRebellion(state, colony.starId, state.playerId, 1)
    expect(report.rebellion).toBe(true)
    expect(report.captured).toBe(false)
    expect(colony.rebels).toBeLessThan(before)
    expect(colony.rebels).toBeGreaterThan(0)
    expect(colonyRebelling(colony)).toBe(true)
    expect(colonyNet(state, colony)).toBe(0)
  })

  it('launches reclaim transports to a rebelling own colony and still relocates pop to a loyal one', () => {
    const state = game(44)
    const home = playerHome(state)
    home.pop = 40
    const loyalStar = nearbyEmptyStar(state, home.starId)
    const loyal = addPlayerColony(state, loyalStar.id, 10)
    const revoltStar = state.stars.find((item) => item.planet && item.id !== home.starId && item.id !== loyalStar.id && !colonyAt(state, item.id))!
    const homeStar = state.stars.find((item) => item.id === home.starId)!
    revoltStar.x = homeStar.x
    revoltStar.y = homeStar.y + 1.2
    const revolt = addPlayerColony(state, revoltStar.id, 20)
    revolt.rebels = 12

    const moved = applyCommand(state, { type: 'sendTransports', fromStarId: home.starId, toStarId: loyal.starId, pop: 5 })
    expect(colonyAt(moved, loyal.starId)?.pop).toBe(15)
    expect(moved.fleets.some((fleet) => fleet.ownerId === moved.playerId && (fleet.ships.transport ?? 0) > 0)).toBe(false)

    const launched = applyCommand(moved, { type: 'sendTransports', fromStarId: home.starId, toStarId: revolt.starId, pop: 8 })
    const fleet = launched.fleets.find((item) => item.ownerId === launched.playerId && item.destStarId === revolt.starId)
    expect(fleet?.ships.transport).toBe(8)
    expect(colonyAt(launched, revolt.starId)?.pop).toBe(20)
    expect(colonyAt(launched, revolt.starId)?.rebels).toBe(12)
  })
})
