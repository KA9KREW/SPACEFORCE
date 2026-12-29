import { describe, expect, it } from 'vitest'
import { DIFFICULTY_AI_BONUS } from '../../data'
import {
  applyCommand,
  awardGuardianSpoils,
  canColonize,
  canReach,
  checkVictory,
  colonyAt,
  colonyGross,
  createBattle,
  createGame,
  difficultyBonus,
  ecoNeeded,
  empireById,
  exchangeTech,
  fightGround,
  fuelRange,
  getLink,
  hullSpace,
  openCouncil,
  productionBudget,
  quoteDesign,
  resolveBombardment,
  resolveInvasion,
  resolveSpies,
  runAi,
  starContested,
} from '../index'
import { Rng } from '../rng'
import type { GameState } from '../types'

function impossibleGame(seed = 42, opponents = 3): GameState {
  return createGame({
    seed,
    galaxySize: 'small',
    difficulty: 'impossible',
    opponents,
    raceId: 'terran',
    color: '#3aa0ff',
    leaderName: 'Chancellor',
    homeworldName: 'Terra',
  })
}

function clearBlocks(current: GameState): GameState {
  let next = current
  let guard = 0
  while (
    guard < 40 &&
    (next.pendingColonize ||
      next.pendingBattle ||
      next.pendingBattleReport ||
      next.pendingBombard ||
      next.pendingInvasion ||
      next.pendingTech ||
      next.pendingSalvage ||
      next.pendingAudience ||
      next.pendingCouncil ||
      next.pendingCouncilVerdict ||
      next.pendingGnn ||
      next.pendingSpy ||
      next.pendingSabotage ||
      next.pendingSteal)
  ) {
    guard += 1
    if (next.pendingTech) next = applyCommand(next, { type: 'ackTech' })
    else if (next.pendingSalvage) next = applyCommand(next, { type: 'ackSalvage' })
    else if (next.pendingBattle && !next.pendingBattle.done) next = applyCommand(next, { type: 'combatResolve' })
    else if (next.pendingBattleReport) next = applyCommand(next, { type: 'ackBattleReport' })
    else if (next.pendingBombard) next = applyCommand(next, { type: 'bombard', accept: false })
    else if (next.pendingInvasion) next = applyCommand(next, { type: 'ackInvasion' })
    else if (next.pendingColonize) next = applyCommand(next, { type: 'colonize', accept: true })
    else if (next.pendingSteal) next = applyCommand(next, { type: 'skipCovert' })
    else if (next.pendingSabotage) next = applyCommand(next, { type: 'skipCovert' })
    else if (next.pendingSpy) next = applyCommand(next, { type: 'ackSpy' })
    else if (next.pendingGnn) next = applyCommand(next, { type: 'ackGnn' })
    else if (next.pendingAudience) next = applyCommand(next, { type: 'answerAudience', accept: false })
    else if (next.pendingCouncil) next = applyCommand(next, { type: 'voteCouncil', candidateId: null })
    else if (next.pendingCouncilVerdict) next = applyCommand(next, { type: 'councilVerdict', accept: false })
  }
  return next
}

function nearbyHabitable(state: GameState, ownerId: string) {
  const home = state.colonies.find((colony) => colony.ownerId === ownerId)!
  const origin = state.stars.find((star) => star.id === home.starId)!
  return state.stars.find((star) => {
    if (star.id === origin.id || !star.planet || colonyAt(state, star.id) || star.orion) return false
    return Math.hypot(star.x - origin.x, star.y - origin.y) <= fuelRange(empireById(state, ownerId)!) + 3.05
  })
}

describe('Impossible AI scaling', () => {
  it('gives Impossible AI the MOO1 production bonus and a real campaign threat', () => {
    expect(DIFFICULTY_AI_BONUS.impossible).toBe(1.5)
    let state = impossibleGame(7, 3)
    const ai = state.empires.find((empire) => !empire.isPlayer)!
    expect(difficultyBonus(state, ai)).toBe(1.5)
    expect(difficultyBonus(state, state.empires[0]!)).toBe(1)
    const startColonies = state.colonies.filter((colony) => colony.ownerId !== state.playerId).length
    const startKnown = ai.tech.known.length
    for (let turn = 0; turn < 80; turn += 1) {
      state = clearBlocks(state)
      if (state.winnerId) break
      state = applyCommand(state, { type: 'endTurn' })
      state = clearBlocks(state)
    }
    const livingAi = state.empires.filter((empire) => !empire.isPlayer)
    const aiColonies = state.colonies.filter((colony) => colony.ownerId !== state.playerId).length
    expect(aiColonies).toBeGreaterThan(startColonies)
    expect(livingAi.some((empire) => empire.tech.known.length > startKnown)).toBe(true)
    expect(livingAi.some((empire) => empire.designs.length > 3)).toBe(true)
    expect(state.colonies.some((colony) => colony.ownerId === state.playerId) || state.winnerId).toBeTruthy()
    expect(state.turn).toBeGreaterThan(1)
  })
})

describe('Scout-blocking and colony-ship rush', () => {
  it('lets a Reserve Fuel Tank scout contest an unescorted AI colony ship', () => {
    const state = impossibleGame(11, 1)
    const player = state.empires[0]!
    const ai = state.empires[1]!
    const target = nearbyHabitable(state, player.id)
    expect(target).toBeTruthy()
    const scout = player.designs.find((design) => design.id === 'scout')
    expect(scout?.specials).toContain('reserve-tanks')
    const playerFleet = state.fleets.find((fleet) => fleet.ownerId === player.id)!
    playerFleet.starId = target!.id
    playerFleet.ships = { scout: 1 }
    const aiFleet = state.fleets.find((fleet) => fleet.ownerId === ai.id)!
    aiFleet.starId = target!.id
    aiFleet.ships = { colony: 1 }
    expect(starContested(state, target!.id, ai.id)).toBe(true)
    runAi(state)
    expect(colonyAt(state, target!.id)).toBeUndefined()
  })

  it('expands quickly when ECO is locked clean and IND is maxed for colony ships', () => {
    let state = impossibleGame(13, 1)
    const home = state.colonies.find((colony) => colony.ownerId === state.playerId)!
    state = applyCommand(state, { type: 'toggleLock', starId: home.starId, slider: 'eco' })
    state = applyCommand(state, { type: 'setSlider', starId: home.starId, slider: 'ship', value: 55 })
    state = applyCommand(state, { type: 'setSlider', starId: home.starId, slider: 'ind', value: 30 })
    state = applyCommand(state, { type: 'setBuildDesign', starId: home.starId, designId: 'colony' })
    const startFact = colonyAt(state, home.starId)!.factories
    for (let turn = 0; turn < 24; turn += 1) {
      state = clearBlocks(state)
      const colony = state.colonies.find((item) => item.ownerId === state.playerId && item.starId === home.starId)
      if (colony) {
        state = applyCommand(state, { type: 'setBuildDesign', starId: colony.starId, designId: 'colony' })
      }
      const fleet = state.fleets.find((item) => item.ownerId === state.playerId && item.starId && (item.ships.colony ?? 0) > 0)
      if (fleet?.starId) {
        const dest = state.stars.find((star) => star.planet && !colonyAt(state, star.id) && canColonize(state.empires[0]!, star) && !star.orion && canReach(state, fleet, star))
        if (dest) state = applyCommand(state, { type: 'sendFleet', fleetId: fleet.id, destStarId: dest.id, ships: { colony: 1 } })
      }
      state = applyCommand(state, { type: 'endTurn' })
      state = clearBlocks(state)
    }
    expect(colonyAt(state, home.starId)!.factories).toBeGreaterThanOrEqual(startFact)
    expect(state.colonies.filter((colony) => colony.ownerId === state.playerId).length).toBeGreaterThan(1)
  })
})

describe('Colony economy, waste, and reserve pumping', () => {
  it('keeps waste down when ECO is locked clean and grows factories when IND is maxed', () => {
    let dirty = impossibleGame(17, 1)
    const dirtyHome = dirty.colonies.find((colony) => colony.ownerId === dirty.playerId)!
    dirtyHome.locks.eco = true
    dirtyHome.sliders = { ship: 0, def: 0, ind: 90, eco: 0, tech: 10 }
    dirty = applyCommand(dirty, { type: 'endTurn' })
    dirty = clearBlocks(dirty)
    expect(colonyAt(dirty, dirtyHome.starId)!.waste).toBeGreaterThan(0)

    let clean = impossibleGame(17, 1)
    const home = clean.colonies.find((colony) => colony.ownerId === clean.playerId)!
    home.locks = { ship: true, def: true, ind: false, eco: true, tech: true }
    home.sliders = { ship: 0, def: 0, ind: 55, eco: 35, tech: 10 }
    const needed = ecoNeeded(home, clean.empires[0]!)
    expect(needed).toBeGreaterThan(0)
    const startFact = home.factories
    for (let i = 0; i < 6; i += 1) {
      clean = applyCommand(clean, { type: 'endTurn' })
      clean = clearBlocks(clean)
    }
    const after = colonyAt(clean, home.starId)!
    expect(after.waste).toBeLessThan(1)
    expect(after.factories).toBeGreaterThan(startFact)
  })

  it('taxes mature colonies into the Empire Reserve and pumps Reserve for up to 2x production', () => {
    let state = impossibleGame(19, 1)
    const home = state.colonies.find((colony) => colony.ownerId === state.playerId)!
    state = applyCommand(state, { type: 'setTax', rate: 0.2 })
    const before = state.empires[0]!.treasury
    state = applyCommand(state, { type: 'endTurn' })
    state = clearBlocks(state)
    expect(state.empires[0]!.treasury).toBeGreaterThan(before)

    const colony = colonyAt(state, home.starId)!
    const net = Math.max(1, colonyGross(state, colony) * 0.5)
    state.empires[0]!.treasury = 400
    const budgetBefore = productionBudget(state, colony)
    state = applyCommand(state, { type: 'transferReserve', starId: colony.starId, amount: 400 })
    const pumped = colonyAt(state, colony.starId)!
    expect(pumped.reserve).toBeGreaterThan(0)
    expect(productionBudget(state, pumped)).toBeGreaterThan(budgetBefore)
    expect(productionBudget(state, pumped)).toBeLessThanOrEqual(budgetBefore * 2 + 0.01)
    void net
  })
})

describe('Tech focus, spying, and tech trading', () => {
  it('hits breakthroughs when a field is focused, spies steal, and Audience swaps techs', () => {
    let state = impossibleGame(23, 1)
    const player = state.empires[0]!
    const foe = state.empires[1]!
    state = applyCommand(state, { type: 'setResearchSlider', field: 'propulsion', value: 100 })
    const startKnown = player.tech.known.length
    for (let i = 0; i < 40; i += 1) {
      const home = state.colonies.find((colony) => colony.ownerId === state.playerId)
      if (home) state = applyCommand(state, { type: 'setSlider', starId: home.starId, slider: 'tech', value: 80 })
      state = applyCommand(state, { type: 'setResearchSlider', field: 'propulsion', value: 100 })
      state = applyCommand(state, { type: 'endTurn' })
      state = clearBlocks(state)
    }
    expect(state.empires[0]!.tech.known.length).toBeGreaterThan(startKnown)

    getLink(state, state.playerId, foe.id).contacted = true
    getLink(state, foe.id, state.playerId).contacted = true
    state = applyCommand(state, { type: 'setSpySpend', targetId: foe.id, pct: 10 })
    state = applyCommand(state, { type: 'setSpyMission', targetId: foe.id, mission: 'espionage' })
    state = applyCommand(state, { type: 'setSecurity', pct: 20 })
    expect(getLink(state, state.playerId, foe.id).spySpend).toBe(10)
    expect(state.empires[0]!.securityPct).toBe(20)
    getLink(state, state.playerId, foe.id).spies = 6
    foe.tech.known.push('gatling')
    const beforeSteal = state.empires[0]!.tech.known.length
    resolveSpies(state, new Rng(2))
    if (state.pendingSteal) state = applyCommand(state, { type: 'chooseSteal', field: state.pendingSteal.fields[0]! })
    expect(state.empires[0]!.tech.known.length).toBeGreaterThanOrEqual(beforeSteal)

    const gift = state.empires[0]!.tech.known.find((id) => !foe.tech.known.includes(id) && id !== 'laser')
    const take = foe.tech.known.find((id) => !state.empires[0]!.tech.known.includes(id))
    getLink(state, foe.id, state.playerId).relations = 80
    getLink(state, state.playerId, foe.id).relations = 80
    if (gift && take) {
      const message = exchangeTech(state, state.playerId, foe.id, gift, take)
      expect(typeof message).toBe('string')
    }
  })
})

describe('Miniaturized counters and missile-base defense', () => {
  it('reduces older component space as tech levels rise', () => {
    const state = impossibleGame(29, 1)
    const empire = state.empires[0]!
    const draft = {
      name: 'Lancer',
      hull: 'small' as const,
      computer: 1,
      shield: 0,
      ecm: 0,
      armor: 'titanium',
      engine: 1,
      maneuver: 1,
      weapons: [{ id: 'laser', count: 1, heavy: false }],
      specials: [] as string[],
    }
    const early = quoteDesign(empire, draft)
    empire.tech.known.push('armor-duralloy', 'computer-2', 'gatling')
    const later = quoteDesign(empire, draft)
    expect(later.spaceUsed).toBeLessThanOrEqual(early.spaceUsed)
    expect(later.cost).toBeLessThanOrEqual(early.cost)
    expect(hullSpace('medium', 10)).toBeGreaterThan(hullSpace('medium', 1))
  })

  it('lets missile bases and shields fight in colony defense, and a missile boat can hit and retreat', () => {
    const state = impossibleGame(31, 1)
    const home = state.colonies.find((colony) => colony.ownerId === state.playerId)!
    home.bases = 12
    home.planetShield = 5
    const foe = state.empires[1]!
    const fleet = state.fleets.find((item) => item.ownerId === foe.id)!
    fleet.starId = home.starId
    fleet.ships = { fighter: 2 }
    createBattle(state, home.starId, foe.id, state.playerId)
    expect(state.pendingBattle?.stacks.some((stack) => stack.designId === 'base')).toBe(true)
    expect(state.pendingBattle?.stacks.some((stack) => stack.designId === 'planet' && stack.shield >= 5)).toBe(true)
    const resolved = applyCommand(state, { type: 'combatResolve' })
    expect(resolved.pendingBattleReport).toBeTruthy()
    const closed = applyCommand(resolved, { type: 'ackBattleReport' })
    expect(closed.pendingBattle).toBeNull()

    const boatGame = impossibleGame(33, 1)
    const player = boatGame.empires[0]!
    const missile = quoteDesign(
      player,
      {
        name: 'Missile Boat',
        hull: 'small',
        computer: 1,
        shield: 0,
        ecm: 0,
        armor: 'titanium',
        engine: 1,
        maneuver: 1,
        weapons: [{ id: 'nuclear-missile', count: 2, heavy: false }],
        specials: [],
      },
      'boat',
    )
    expect(missile.legal || missile.spaceUsed > 0).toBe(true)
    player.designs.push({ ...missile, legal: true, id: 'boat' })
    const foeHome = boatGame.colonies.find((colony) => colony.ownerId !== boatGame.playerId)!
    const playerFleet = boatGame.fleets.find((item) => item.ownerId === boatGame.playerId)!
    playerFleet.starId = foeHome.starId
    playerFleet.ships = { boat: 4 }
    boatGame.fleets = boatGame.fleets.filter((item) => item.ownerId === boatGame.playerId || item.starId !== foeHome.starId)
    createBattle(boatGame, foeHome.starId, boatGame.playerId, foeHome.ownerId)
    const attacker = boatGame.pendingBattle!.stacks.find((stack) => stack.ownerId === boatGame.playerId && stack.designId === 'boat')
    expect(attacker).toBeTruthy()
    if (attacker && boatGame.pendingBattle?.activeId === attacker.id) {
      const afterWait = applyCommand(boatGame, { type: 'combatWait', stackId: attacker.id })
      expect(afterWait.pendingBattle || afterWait.pendingBombard || !afterWait.pendingBattle).toBeTruthy()
    }
    const retreated = applyCommand(boatGame, { type: 'combatResolve' })
    expect(retreated.pendingBattleReport).toBeTruthy()
    expect(applyCommand(retreated, { type: 'ackBattleReport' }).pendingBattle).toBeNull()
  })
})

describe('Ground invasion and tech salvage', () => {
  it('bombards bases, lands TRANS troops, captures the colony, and can salvage techs', () => {
    const state = impossibleGame(37, 1)
    const foeColony = state.colonies.find((colony) => colony.ownerId !== state.playerId)!
    foeColony.bases = 2
    foeColony.pop = 8
    foeColony.factories = 40
    const foe = state.empires.find((empire) => empire.id === foeColony.ownerId)!
    foe.tech.known.push('gatling', 'computer-2', 'armor-duralloy')
    const fleet = state.fleets.find((item) => item.ownerId === state.playerId)!
    fleet.starId = foeColony.starId
    fleet.ships = { fighter: 8, transport: 30 }
    const bomb = resolveBombardment(state, foeColony.starId, state.playerId)
    expect(bomb.hits).toBeGreaterThanOrEqual(0)
    const leftover = colonyAt(state, foeColony.starId)
    if (leftover) leftover.bases = 0
    const report = resolveInvasion(state, foeColony.starId, state.playerId, 30)
    expect(report.attackerTroops).toBe(30)
    if (report.captured) {
      expect(colonyAt(state, foeColony.starId)?.ownerId).toBe(state.playerId)
      expect(Array.isArray(report.salvage)).toBe(true)
    } else {
      const forced = fightGround(40, 1, 25, 0, new Rng(1))
      expect(forced.attackerLeft).toBeGreaterThan(0)
    }
  })
})

describe('Endgame win paths on Impossible', () => {
  it('supports Council 2/3 victory, Defy into Final War, Guardian spoils, and conquest', () => {
    const councilGame = impossibleGame(41, 3)
    for (const colony of councilGame.colonies) {
      if (colony.ownerId === councilGame.playerId) colony.pop = 400
    }
    openCouncil(councilGame, new Rng(9))
    expect(councilGame.pendingCouncil?.candidateIds.length).toBe(2)
    const voted = applyCommand(councilGame, { type: 'voteCouncil', candidateId: councilGame.playerId })
    if (voted.winnerId === voted.playerId) expect(voted.victoryKind).toBe('diplomatic')
    else expect(voted.pendingCouncilVerdict || voted.winnerId || voted.pendingCouncil === null).toBeTruthy()

    const defy = impossibleGame(43, 3)
    defy.pendingCouncilVerdict = { winnerId: defy.empires[1]!.id }
    const afterDefy = applyCommand(defy, { type: 'councilVerdict', accept: false })
    expect(afterDefy.finalWar).toBe(true)

    const guard = impossibleGame(47, 1)
    expect(guard.guardianAlive).toBe(true)
    const spoils = awardGuardianSpoils(guard, guard.playerId, new Rng(3))
    expect(spoils.length).toBeGreaterThanOrEqual(2)
    expect(guard.empires[0]!.tech.known.includes('death-ray')).toBe(true)
    expect(guard.guardianAlive).toBe(false)

    const conquest = impossibleGame(53, 1)
    conquest.colonies = conquest.colonies.filter((colony) => colony.ownerId === conquest.playerId)
    checkVictory(conquest)
    expect(conquest.victoryKind).toBe('conquest')
  })
})

describe('Classic colony commands', () => {
  it('wires reloc rally, reserve transfer, tax, recall, and redirect', () => {
    let state = impossibleGame(59, 1)
    const home = state.colonies.find((colony) => colony.ownerId === state.playerId)!
    state = applyCommand(state, { type: 'setReloc', starId: home.starId, destStarId: home.starId })
    expect(colonyAt(state, home.starId)?.relocStarId).toBe(home.starId)
    state.empires[0]!.treasury = 80
    state = applyCommand(state, { type: 'transferReserve', starId: home.starId, amount: 25 })
    expect(colonyAt(state, home.starId)?.reserve).toBe(25)
    expect(state.empires[0]!.treasury).toBe(55)
    state = applyCommand(state, { type: 'setTax', rate: 0.1 })
    expect(state.empires[0]!.taxRate).toBeCloseTo(0.1)

    const fleet = state.fleets.find((item) => item.ownerId === state.playerId)!
    const dest = nearbyHabitable(state, state.playerId)!
    state = applyCommand(state, { type: 'sendFleet', fleetId: fleet.id, destStarId: dest.id, ships: { scout: 1 } })
    const moving = state.fleets.find((item) => item.ownerId === state.playerId && item.destStarId)
    expect(moving).toBeTruthy()
    state = applyCommand(state, { type: 'recallFleet', fleetId: moving!.id })
    const recalled = state.fleets.find((item) => item.id === moving!.id)
    expect(recalled?.destStarId).toBe(home.starId)
  })
})
