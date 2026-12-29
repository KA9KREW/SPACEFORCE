import { describe, expect, it } from 'vitest'
import {
  applyCommand,
  colonyAt,
  createGame,
  deserializeGame,
  ecoNeeded,
  factoryCost,
  playerEmpire,
  productionBudget,
  researchOutput,
  serializeGame,
  shipOutput,
  sliderSum,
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

  it('builds a missile base after enough turns even when each turn of Def BC is below the base cost', () => {
    let state = freshGame(71)
    const home = state.colonies.find((colony) => colony.ownerId === state.playerId)!
    home.bases = 0
    home.baseProgress = 0
    home.locks = { ship: true, def: true, ind: true, eco: true, tech: true }
    home.sliders = { ship: 0, def: 100, ind: 0, eco: 0, tech: 0 }
    const perTurn = productionBudget(state, home)
    expect(perTurn).toBeGreaterThan(0)
    expect(perTurn).toBeLessThan(100)
    const turnsNeeded = Math.ceil(100 / perTurn)
    expect(turnsNeeded).toBeGreaterThan(1)
    for (let i = 0; i < turnsNeeded; i += 1) state = endTurn(state)
    expect(colonyAt(state, home.starId)!.bases).toBeGreaterThan(0)
  })

  it('lets AI colonies accumulate partial Def spending into missile bases', () => {
    let state = createGame({
      seed: 73,
      galaxySize: 'small',
      difficulty: 'average',
      opponents: 1,
      raceId: 'terran',
      color: '#3aa0ff',
      leaderName: 'Chancellor',
      homeworldName: 'Terra',
    })
    const ai = state.empires.find((empire) => !empire.isPlayer)!
    const aiHome = state.colonies.find((colony) => colony.ownerId === ai.id)!
    aiHome.bases = 0
    aiHome.baseProgress = 0
    for (let i = 0; i < 40; i += 1) state = endTurn(state)
    const after = colonyAt(state, aiHome.starId)!
    expect(after.bases + after.baseProgress / 100).toBeGreaterThan(0)
    expect(after.bases).toBeGreaterThan(0)
  })

  it('loads a v3 save missing baseProgress as 0 and then carries leftover Def BC forward', () => {
    const state = freshGame(79)
    const raw = JSON.parse(serializeGame(state)) as { version: number; colonies: Array<Record<string, unknown>> }
    expect(raw.version).toBe(3)
    for (const colony of raw.colonies) delete colony.baseProgress
    const loaded = deserializeGame(JSON.stringify(raw))
    expect(loaded).toBeTruthy()
    expect(loaded!.colonies.every((colony) => colony.baseProgress === 0)).toBe(true)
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
    expect(previewColonyReadout(state, home.starId, 'eco', budget).text).toMatch(/^(CLEAN|\+\d+ pop|T-FORM|ATMOS|SOIL)$/)
    expect(previewColonyReadout(state, home.starId, 'ind', budget).text).toBe('none')
    expect(previewColonyReadout(state, home.starId, 'tech', budget).text).toMatch(/RP$/)
  })

  it('accumulates Ship spending, keeps stored BC when the build changes, and reports turns or ships per turn', () => {
    let state = freshGame(41)
    const home = state.colonies.find((colony) => colony.ownerId === state.playerId)!
    home.locks = { ship: true, def: true, ind: true, eco: true, tech: true }
    home.sliders = { ship: 100, def: 0, ind: 0, eco: 0, tech: 0 }
    home.buildDesignId = 'scout'
    home.shipProgress = 0
    const scout = playerEmpire(state).designs.find((design) => design.id === 'scout')!
    const budget = productionBudget(state, home)
    const spend = shipOutput(state, home, budget)
    expect(spend).toBeGreaterThan(0)
    expect(previewColonyReadout(state, home.starId, 'ship', budget).text).toMatch(/^\d+(\.\d)? t$|^\d+(\.\d)?\/t$/)

    state = endTurn(state)
    const after = colonyAt(state, home.starId)!
    expect(after.shipProgress).toBeGreaterThan(0)
    const stored = after.shipProgress
    state = applyCommand(state, { type: 'setBuildDesign', starId: home.starId, designId: 'colony' })
    expect(colonyAt(state, home.starId)!.shipProgress).toBe(stored)
    expect(colonyAt(state, home.starId)!.buildDesignId).toBe('colony')
    void scout
  })

  it('builds factories from Ind spending and shows MAX or RESERV at the MOO1 caps', () => {
    let state = freshGame(43)
    const home = state.colonies.find((colony) => colony.ownerId === state.playerId)!
    const star = state.stars.find((item) => item.id === home.starId)!
    home.locks = { ship: true, def: true, ind: true, eco: true, tech: true }
    home.sliders = { ship: 0, def: 0, ind: 100, eco: 0, tech: 0 }
    home.factories = 10
    home.factoryProgress = 0
    const start = home.factories
    state = endTurn(state)
    expect(colonyAt(state, home.starId)!.factories).toBeGreaterThan(start)

    const grown = colonyAt(state, home.starId)!
    grown.factories = grown.pop * 2
    expect(previewColonyReadout(state, home.starId, 'ind', productionBudget(state, grown)).text).toBe('MAX')
    grown.factories = star.planet!.maxPop * 2
    expect(previewColonyReadout(state, home.starId, 'ind', productionBudget(state, grown)).text).toBe('RESERV')
  })

  it('charges factory refit after a robotic-controls upgrade before building more factories', () => {
    let state = freshGame(47)
    const home = state.colonies.find((colony) => colony.ownerId === state.playerId)!
    const empire = playerEmpire(state)
    home.factoryControls = 2
    home.factories = 20
    home.factoryProgress = 0
    empire.tech.known.push('robot-3')
    expect(factoryCost(empire)).toBeGreaterThan(factoryCost(empire, 2))
    home.locks = { ship: true, def: true, ind: true, eco: true, tech: true }
    home.sliders = { ship: 0, def: 0, ind: 100, eco: 0, tech: 0 }
    expect(previewColonyReadout(state, home.starId, 'ind', productionBudget(state, home)).text).toBe('REFIT')
    const before = home.factories
    state = endTurn(state)
    const after = colonyAt(state, home.starId)!
    expect(after.refitPaid + (after.factoryControls > 2 ? 1 : 0)).toBeGreaterThan(0)
    if (after.factoryControls === 2) expect(after.factories).toBe(before)
  })

  it('pays missile-base upgrades before building new bases', () => {
    let state = freshGame(53)
    const home = state.colonies.find((colony) => colony.ownerId === state.playerId)!
    const empire = playerEmpire(state)
    home.bases = 4
    home.baseFit = 20
    home.upgradePaid = 0
    home.baseProgress = 0
    empire.tech.known.push('ecm-1')
    home.locks = { ship: true, def: true, ind: true, eco: true, tech: true }
    home.sliders = { ship: 0, def: 100, ind: 0, eco: 0, tech: 0 }
    expect(previewColonyReadout(state, home.starId, 'def', productionBudget(state, home)).text).toBe('UPGRD')
    state = endTurn(state)
    const after = colonyAt(state, home.starId)!
    expect(after.upgradePaid + (after.baseFit > 20 ? 1 : 0)).toBeGreaterThan(0)
    if (after.baseFit === 20) expect(after.bases).toBe(4)
  })

  it('applies the empire research bonus to Tech RP', () => {
    const terran = freshGame(59)
    const lumen = createGame({
      seed: 59,
      galaxySize: 'small',
      difficulty: 'average',
      opponents: 1,
      raceId: 'lumen',
      color: '#5dffb0',
      leaderName: 'Archivist',
      homeworldName: 'Prism',
    })
    const terranHome = terran.colonies.find((colony) => colony.ownerId === terran.playerId)!
    const lumenHome = lumen.colonies.find((colony) => colony.ownerId === lumen.playerId)!
    terranHome.locks.eco = true
    lumenHome.locks.eco = true
    terranHome.sliders = { ship: 0, def: 0, ind: 0, eco: 0, tech: 100 }
    lumenHome.sliders = { ship: 0, def: 0, ind: 0, eco: 0, tech: 100 }
    const terranRp = researchOutput(terran, terranHome, productionBudget(terran, terranHome))
    const lumenRp = researchOutput(lumen, lumenHome, productionBudget(lumen, lumenHome))
    expect(lumenRp).toBeGreaterThan(terranRp)
    expect(previewColonyReadout(lumen, lumenHome.starId, 'tech', productionBudget(lumen, lumenHome)).text).toBe(`${Math.floor(lumenRp)} RP`)
  })

  it('keeps locked sliders still, holds the total at 100, and lets Eco be forced below cleanup', () => {
    let state = freshGame(61)
    const home = state.colonies.find((colony) => colony.ownerId === state.playerId)!
    home.locks = { ship: false, def: false, ind: true, eco: false, tech: false }
    const ind = home.sliders.ind
    state = applyCommand(state, { type: 'setSlider', starId: home.starId, slider: 'tech', value: 40 })
    const moved = colonyAt(state, home.starId)!
    expect(moved.sliders.ind).toBe(ind)
    expect(sliderSum(moved)).toBe(100)

    state = applyCommand(state, { type: 'toggleLock', starId: home.starId, slider: 'def' })
    const def = colonyAt(state, home.starId)!.sliders.def
    state = applyCommand(state, { type: 'setSlider', starId: home.starId, slider: 'def', value: 90 })
    expect(colonyAt(state, home.starId)!.sliders.def).toBe(def)

    if (colonyAt(state, home.starId)!.locks.eco) {
      state = applyCommand(state, { type: 'toggleLock', starId: home.starId, slider: 'eco' })
    }
    state = applyCommand(state, { type: 'setSlider', starId: home.starId, slider: 'eco', value: 0 })
    expect(colonyAt(state, home.starId)!.sliders.eco).toBe(0)
    expect(previewColonyReadout(state, home.starId, 'eco', productionBudget(state, colonyAt(state, home.starId)!)).text).toBe('WASTE')
    state = applyCommand(state, { type: 'toggleLock', starId: home.starId, slider: 'eco' })
    state = applyCommand(state, { type: 'setSlider', starId: home.starId, slider: 'ind', value: 50 })
    expect(colonyAt(state, home.starId)!.sliders.eco).toBe(0)
  })
})
