import { describe, expect, it } from 'vitest'
import {
  applyCommand,
  applyTacticalPlanetDamage,
  canOfferOrbitalBombardment,
  colonyAt,
  createBattle,
  createGame,
  deserializeGame,
  fireAt,
  orbitalBombLosses,
  resolveBombardment,
  serializeGame,
  transportsShotDown,
} from '../index'
import { Rng } from '../rng'
import type { GameState } from '../types'

function game(seed = 11): GameState {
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

function foeColony(state: GameState) {
  return state.colonies.find((colony) => colony.ownerId !== state.playerId)!
}

describe('MOO1 bombing math', () => {
  it('converts tactical planet damage with 200 pop HP and 50 factory HP, halved while bases remain', () => {
    const open = { pop: 0, factories: 0 }
    expect(applyTacticalPlanetDamage(400, true, false, open)).toEqual({ popLost: 2, factoriesLost: 8 })
    const covered = { pop: 0, factories: 0 }
    expect(applyTacticalPlanetDamage(400, true, true, covered)).toEqual({ popLost: 1, factoriesLost: 4 })
    const beams = { pop: 0, factories: 0 }
    expect(applyTacticalPlanetDamage(400, false, false, beams)).toEqual({ popLost: 1, factoriesLost: 4 })
  })

  it('never increases population or factories and never spends orbital damage on bases', () => {
    const state = game(6)
    const colony = foeColony(state)
    colony.bases = 5
    colony.pop = 40
    colony.factories = 30
    const fleet = state.fleets.find((item) => item.ownerId === state.playerId)!
    fleet.starId = colony.starId
    fleet.ships = { fighter: 8 }
    const before = { pop: colony.pop, factories: colony.factories, bases: colony.bases }
    const report = resolveBombardment(state, colony.starId, state.playerId)
    const after = colonyAt(state, colony.starId)
    expect(report.basesLost).toBe(0)
    expect(report.basesAfter).toBe(before.bases)
    expect(after?.bases).toBe(before.bases)
    expect(report.popAfter).toBeLessThanOrEqual(before.pop)
    expect(report.factoriesAfter).toBeLessThanOrEqual(before.factories)
    expect(after?.pop ?? 0).toBeLessThanOrEqual(before.pop)
    expect(after?.factories ?? 0).toBeLessThanOrEqual(before.factories)
    expect(report.popLost).toBe(before.pop - (after?.pop ?? 0))
    expect(report.factoriesLost).toBe(before.factories - (after?.factories ?? 0))
  })

  it('uses the 1oom orbital conversion ranges', () => {
    const rng = new Rng(3)
    const lost = orbitalBombLosses(2000, 80, 60, rng)
    expect(lost.popLost).toBeGreaterThan(0)
    expect(lost.factoriesLost).toBeGreaterThan(lost.popLost)
    expect(lost.popLost).toBeLessThanOrEqual(80)
    expect(lost.factoriesLost).toBeLessThanOrEqual(60)
  })

  it('lets tactical bombs damage missile bases and still kill population and factories', () => {
    const state = game(13)
    const colony = foeColony(state)
    colony.bases = 4
    colony.pop = 50
    colony.factories = 40
    const player = state.empires[0]!
    player.tech.known.push('nuclear-bomb')
    const bomber = player.designs[0]!
    bomber.weapons = [{ id: 'nuclear-bomb', count: 4, heavy: false }]
    const fleet = state.fleets.find((item) => item.ownerId === state.playerId)!
    fleet.starId = colony.starId
    fleet.ships = { [bomber.id]: 2 }
    state.fleets = state.fleets.filter((item) => item.ownerId === state.playerId || item.starId !== colony.starId)
    createBattle(state, colony.starId, state.playerId, colony.ownerId)
    const battle = state.pendingBattle!
    const attacker = battle.stacks.find((stack) => stack.ownerId === state.playerId)!
    const planet = battle.stacks.find((stack) => stack.designId === 'planet')!
    attacker.x = planet.x - 1
    attacker.y = planet.y
    attacker.weapons = [{ id: 'nuclear-bomb', count: 8, heavy: false, ammo: 80 }]
    const basesBefore = colony.bases
    for (let i = 0; i < 80 && (colony.pop >= 50 || colony.factories >= 40); i += 1) {
      attacker.fired = false
      attacker.done = false
      attacker.weapons = [{ id: 'nuclear-bomb', count: 8, heavy: false, ammo: 80 }]
      fireAt(state, attacker.id, planet.id)
    }
    expect(colony.bases).toBeLessThan(basesBefore)
    expect(colony.pop).toBeLessThan(50)
    expect(colony.factories).toBeLessThan(40)
  })

  it('lets ship weapons fired at the planet destroy missile bases', () => {
    const state = game(17)
    const colony = foeColony(state)
    colony.bases = 3
    colony.pop = 40
    colony.factories = 20
    const fleet = state.fleets.find((item) => item.ownerId === state.playerId)!
    fleet.starId = colony.starId
    fleet.ships = { fighter: 6 }
    state.fleets = state.fleets.filter((item) => item.ownerId === state.playerId || item.starId !== colony.starId)
    createBattle(state, colony.starId, state.playerId, colony.ownerId)
    const battle = state.pendingBattle!
    const attacker = battle.stacks.find((stack) => stack.ownerId === state.playerId)!
    const planet = battle.stacks.find((stack) => stack.designId === 'planet')!
    attacker.x = planet.x - 1
    attacker.y = planet.y
    attacker.attack = 20
    attacker.weapons = [{ id: 'laser', count: 8, heavy: true, ammo: 0 }]
    for (let i = 0; i < 8; i += 1) {
      attacker.fired = false
      attacker.done = false
      fireAt(state, attacker.id, planet.id)
      const bases = state.pendingBattle?.stacks.find((stack) => stack.id === 'bases')
      const left = bases ? bases.hullHp.filter((hp) => hp > 0).length : 0
      if (left < 3) break
    }
    const bases = state.pendingBattle?.stacks.find((stack) => stack.id === 'bases')
    const left = bases ? bases.hullHp.filter((hp) => hp > 0).length : 0
    expect(left).toBeLessThan(3)
    expect(colony.bases).toBe(left)
  })
})

describe('transport attrition and landing', () => {
  it('lets undefended transports land in full', () => {
    const state = game(21)
    const colony = foeColony(state)
    colony.bases = 0
    expect(transportsShotDown(state, colony.starId, state.playerId, 20, 1)).toBe(0)
  })

  it('shoots down a share of transports with missile bases before they land', () => {
    const state = game(22)
    const colony = foeColony(state)
    colony.bases = 12
    const killed = transportsShotDown(state, colony.starId, state.playerId, 30, 1)
    expect(killed).toBeGreaterThan(0)
    expect(killed).toBeLessThanOrEqual(30)
  })

  it('invades the arrival turn even while missile bases remain', () => {
    let state = game(23)
    const colony = foeColony(state)
    colony.bases = 8
    colony.pop = 8
    const star = state.stars.find((item) => item.id === colony.starId)!
    state.fleets = state.fleets.filter((fleet) => fleet.starId !== colony.starId)
    state.fleets.push({
      id: 'player-transports',
      ownerId: state.playerId,
      starId: colony.starId,
      destStarId: null,
      fromStarId: null,
      x: star.x,
      y: star.y,
      ships: { transport: 24 },
      remaining: 0,
      speed: 1,
      arrived: true,
    })
    state = applyCommand(state, { type: 'endTurn' })
    expect(state.pendingInvasion).toBeTruthy()
    expect(state.pendingInvasion?.transportsSent).toBe(24)
    expect(state.pendingInvasion?.transportsLanded ?? 0).toBeLessThan(24)
    expect(state.pendingInvasion?.transportsLanded ?? 0).toBeGreaterThanOrEqual(0)
    expect(state.fleets.some((fleet) => fleet.ownerId === state.playerId && (fleet.ships.transport ?? 0) > 0 && fleet.starId === colony.starId)).toBe(false)
  })
})

describe('orbital bombard prompt', () => {
  it('does not offer out-of-combat bombardment while missile bases remain', () => {
    let state = game(31)
    const colony = foeColony(state)
    colony.bases = 4
    const star = state.stars.find((item) => item.id === colony.starId)!
    const fleet = state.fleets.find((item) => item.ownerId === state.playerId)!
    fleet.starId = colony.starId
    fleet.destStarId = null
    fleet.ships = { fighter: 6 }
    fleet.x = star.x
    fleet.y = star.y
    state.fleets = state.fleets.filter((item) => item.ownerId === state.playerId || item.starId !== colony.starId)
    expect(canOfferOrbitalBombardment(state, colony.starId, state.playerId)).toBe(false)
    const blocked = resolveBombardment(state, colony.starId, state.playerId)
    expect(blocked.hits).toBe(0)
    expect(colonyAt(state, colony.starId)?.bases).toBe(4)
    state = applyCommand(state, { type: 'endTurn' })
    expect(state.pendingBattle).toBeTruthy()
    expect(state.pendingBombard).toBeNull()
  })

  it('offers orbital bombardment only after bases are gone and the attacker holds orbit', () => {
    const state = game(33)
    const colony = foeColony(state)
    colony.bases = 0
    const star = state.stars.find((item) => item.id === colony.starId)!
    const fleet = state.fleets.find((item) => item.ownerId === state.playerId)!
    fleet.starId = colony.starId
    fleet.ships = { fighter: 6 }
    fleet.x = star.x
    fleet.y = star.y
    state.fleets = state.fleets.filter((item) => item.ownerId === state.playerId || item.starId !== colony.starId)
    expect(canOfferOrbitalBombardment(state, colony.starId, state.playerId)).toBe(true)
    const next = applyCommand(state, { type: 'endTurn' })
    expect(next.pendingBombard?.starId).toBe(colony.starId)
    expect(next.pendingBattle).toBeNull()
  })
})

describe('blockade battle trigger', () => {
  it('starts a tactical battle next turn when a blockaded planet finishes a missile base', () => {
    let state = game(27)
    const colony = foeColony(state)
    colony.bases = 0
    colony.baseProgress = 0
    colony.sliders = { ship: 0, def: 100, ind: 0, eco: 0, tech: 0 }
    colony.locks = { ship: true, def: true, ind: true, eco: true, tech: true }
    const star = state.stars.find((item) => item.id === colony.starId)!
    const fleet = state.fleets.find((item) => item.ownerId === state.playerId)!
    fleet.starId = colony.starId
    fleet.destStarId = null
    fleet.ships = { fighter: 6 }
    fleet.x = star.x
    fleet.y = star.y
    state.fleets = state.fleets.filter((item) => item.ownerId === state.playerId || item.starId !== colony.starId)
    state = applyCommand(state, { type: 'endTurn' })
    expect(state.pendingBombard?.starId).toBe(colony.starId)
    state = applyCommand(state, { type: 'bombard', accept: false })
    const held = colonyAt(state, colony.starId)!
    held.bases = Math.max(1, held.bases)
    for (let guard = 0; guard < 20; guard += 1) {
      if (state.pendingTech) state = applyCommand(state, { type: 'ackTech' })
      else if (state.pendingGnn) state = applyCommand(state, { type: 'ackGnn' })
      else if (state.pendingSpy) state = applyCommand(state, { type: 'ackSpy' })
      else if (state.pendingAudience) state = applyCommand(state, { type: 'closeAudience' })
      else if (state.pendingCouncil) state = applyCommand(state, { type: 'voteCouncil', candidateId: null })
      else if (state.pendingCouncilVerdict) state = applyCommand(state, { type: 'councilVerdict', accept: false })
      else break
    }
    state = applyCommand(state, { type: 'endTurn' })
    expect(state.pendingBattle).toBeTruthy()
    expect(state.pendingBattle?.stacks.some((stack) => stack.designId === 'base')).toBe(true)
    expect(state.pendingBattle?.starId).toBe(colony.starId)
  })
})

describe('save compatibility', () => {
  it('loads a v3 campaign after the combat rule changes', () => {
    const state = game(29)
    const loaded = deserializeGame(serializeGame(state))
    expect(loaded).toBeTruthy()
    expect(loaded?.version).toBe(3)
    expect(loaded?.bombardReport ?? null).toBeNull()
    const next = applyCommand(loaded!, { type: 'endTurn' })
    expect(next.turn).toBeGreaterThanOrEqual(loaded!.turn)
  })
})
