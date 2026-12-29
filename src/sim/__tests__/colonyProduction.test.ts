import { describe, expect, it } from 'vitest'
import {
  applyCommand,
  colonyAt,
  createGame,
  ecoNeeded,
  playerEmpire,
  productionBudget,
  turnBlocker,
} from '../index'
import { previewColonyReadout } from '../../ui/colonyPreview'
import type { GameState } from '../types'

function freshGame(seed = 17): GameState {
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

describe('Colony defense, ecology, and slider production', () => {
  it('builds missile bases within two turns when Def is 100% and production is under the 100 BC base cost', () => {
    let state = freshGame()
    const home = state.colonies.find((colony) => colony.ownerId === state.playerId)!
    home.pop = 41
    home.factories = 82
    home.bases = 0
    home.baseProgress = 0
    home.locks = { ship: true, def: true, ind: true, eco: true, tech: true }
    home.sliders = { ship: 0, def: 100, ind: 0, eco: 0, tech: 0 }
    const budget = productionBudget(state, home)
    expect(budget).toBeGreaterThan(40)
    expect(budget).toBeLessThan(100)

    state = endTurn(state)
    const afterOne = colonyAt(state, home.starId)!
    expect(afterOne.bases + afterOne.baseProgress / 100).toBeGreaterThan(0)

    state = endTurn(state)
    const afterTwo = colonyAt(state, home.starId)!
    expect(afterTwo.bases).toBeGreaterThan(0)
  })

  it('accumulates leftover Def spending instead of discarding a partial base each turn', () => {
    let state = freshGame(19)
    const home = state.colonies.find((colony) => colony.ownerId === state.playerId)!
    home.bases = 0
    home.baseProgress = 0
    home.locks.eco = true
    home.sliders = { ship: 0, def: 100, ind: 0, eco: 0, tech: 0 }
    const budget = productionBudget(state, home)
    expect(budget).toBeLessThan(100)
    state = endTurn(state)
    const after = colonyAt(state, home.starId)!
    expect(after.bases).toBe(0)
    expect(after.baseProgress).toBeGreaterThan(0)
    expect(after.baseProgress).toBeLessThan(100)
  })

  it('auto-reserves Eco for cleanup when Def is maxed, unless Eco is locked', () => {
    let state = freshGame(23)
    const home = colonyAt(state, state.colonies.find((colony) => colony.ownerId === state.playerId)!.starId)!
    const needed = ecoNeeded(home, playerEmpire(state))
    expect(needed).toBeGreaterThan(0)
    state = applyCommand(state, { type: 'setSlider', starId: home.starId, slider: 'def', value: 100 })
    const unlocked = colonyAt(state, home.starId)!
    expect(unlocked.sliders.eco).toBeGreaterThan(0)
    expect((unlocked.sliders.eco / 100) * productionBudget(state, unlocked)).toBeGreaterThanOrEqual(needed - 0.5)

    unlocked.locks.eco = true
    unlocked.sliders = { ship: 0, def: 100, ind: 0, eco: 0, tech: 0 }
    const lockedReadout = previewColonyReadout(state, home.starId, 'eco', productionBudget(state, unlocked))
    expect(lockedReadout.text).toBe('WASTE')
    expect(lockedReadout.alert).toBe(true)
  })

  it('lets pollution shrink population when Eco is locked at zero', () => {
    let state = freshGame(29)
    const home = state.colonies.find((colony) => colony.ownerId === state.playerId)!
    const star = state.stars.find((item) => item.id === home.starId)!
    home.pop = star.planet!.maxPop
    home.locks.eco = true
    home.sliders = { ship: 0, def: 0, ind: 80, eco: 0, tech: 20 }
    const startPop = home.pop
    state = endTurn(state)
    const after = colonyAt(state, home.starId)!
    expect(after.waste).toBeGreaterThan(0)
    expect(after.pop).toBeLessThan(startPop)
  })

  it('auto-reserves starting Eco so a fresh colony is not already in WASTE', () => {
    const state = freshGame(37)
    const home = state.colonies.find((colony) => colony.ownerId === state.playerId)!
    const needed = ecoNeeded(home, playerEmpire(state))
    expect(needed).toBeGreaterThan(0)
    expect((home.sliders.eco / 100) * productionBudget(state, home)).toBeGreaterThanOrEqual(needed - 0.5)
    expect(previewColonyReadout(state, home.starId, 'eco', productionBudget(state, home)).text).not.toBe('WASTE')
  })

  it('shows MOO1 slider readouts for idle Ship, partial Def, and clean Eco', () => {
    const state = freshGame(31)
    const home = state.colonies.find((colony) => colony.ownerId === state.playerId)!
    home.locks.eco = true
    home.sliders = { ship: 0, def: 100, ind: 0, eco: 0, tech: 0 }
    const budget = productionBudget(state, home)
    expect(previewColonyReadout(state, home.starId, 'ship', budget).text).toBe('none')
    expect(previewColonyReadout(state, home.starId, 'def', budget).text).toMatch(/^\d+(\.\d)?\/t$/)
    expect(previewColonyReadout(state, home.starId, 'eco', budget).text).toBe('WASTE')

    home.sliders = { ship: 0, def: 0, ind: 0, eco: 40, tech: 60 }
    expect(previewColonyReadout(state, home.starId, 'eco', budget).text).toMatch(/^(CLEAN|\+\d+ pop|T-FORM)$/)
    expect(previewColonyReadout(state, home.starId, 'ind', budget).text).toBe('none')
    expect(previewColonyReadout(state, home.starId, 'tech', budget).text).toMatch(/RP$/)
  })
})
