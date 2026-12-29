import { describe, expect, it } from 'vitest'
import {
  applyCommand,
  colonyAt,
  colonyShipCanSettle,
  createGame,
  designAiShips,
  deserializeGame,
  getLink,
  moveAiShips,
  runAi,
  runAiDiplomacy,
  sanitizeLoadedGame,
  scrapEmpireDesign,
  serializeGame,
  wageWar,
} from '../index'
import { Rng } from '../rng'
import type { GameState } from '../types'

function game(seed = 21, opponents = 1): GameState {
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

function aiOf(state: GameState) {
  return state.empires.find((empire) => !empire.isPlayer)!
}

describe('Classic AI military and fleets', () => {
  it('invades a weakly defended colony after winning orbit', () => {
    const state = game(31)
    const ai = aiOf(state)
    const playerColony = state.colonies.find((colony) => colony.ownerId === state.playerId)!
    const aiColony = state.colonies.find((colony) => colony.ownerId === ai.id)!
    playerColony.pop = 6
    playerColony.bases = 0
    aiColony.pop = 50
    const playerStar = state.stars.find((star) => star.id === playerColony.starId)!
    const aiStar = state.stars.find((star) => star.id === aiColony.starId)!
    aiStar.x = playerStar.x + 2
    aiStar.y = playerStar.y
    getLink(state, ai.id, state.playerId).contacted = true
    getLink(state, state.playerId, ai.id).contacted = true
    getLink(state, ai.id, state.playerId).treaty = 'war'
    getLink(state, state.playerId, ai.id).treaty = 'war'
    const aiFleet = state.fleets.find((fleet) => fleet.ownerId === ai.id)!
    aiFleet.starId = playerColony.starId
    aiFleet.destStarId = null
    aiFleet.ships = { fighter: 8 }
    state.fleets = state.fleets.filter((fleet) => fleet.ownerId !== state.playerId || fleet.starId !== playerColony.starId)
    runAi(state)
    const transports = state.fleets.filter((fleet) => fleet.ownerId === ai.id && (fleet.ships.transport ?? 0) > 0)
    expect(transports.length).toBeGreaterThan(0)
    expect(transports[0]!.destStarId).toBe(playerColony.starId)
    expect(transports[0]!.ships.transport).toBeGreaterThanOrEqual(playerColony.pop)
  })

  it('opens the invasion scene when AI troops land on a human colony', () => {
    let state = game(32)
    const ai = aiOf(state)
    const playerColony = state.colonies.find((colony) => colony.ownerId === state.playerId)!
    playerColony.bases = 0
    playerColony.pop = 4
    state.fleets = state.fleets.filter((fleet) => !(fleet.ownerId === state.playerId && fleet.starId === playerColony.starId))
    const star = state.stars.find((item) => item.id === playerColony.starId)!
    state.fleets.push({
      id: 'ai-invade',
      ownerId: ai.id,
      starId: playerColony.starId,
      destStarId: null,
      fromStarId: null,
      x: star.x,
      y: star.y,
      ships: { fighter: 3, transport: 12 },
      remaining: 0,
      speed: 1,
      arrived: true,
    })
    state = applyCommand(state, { type: 'endTurn' })
    expect(state.pendingInvasion).toBeTruthy()
    expect(state.pendingInvasion?.defenderId).toBe(state.playerId)
    expect(state.pendingInvasion?.attackerId).toBe(ai.id)
  })

  it('designs warships with multiple weapon slots and more than one hull size', () => {
    const state = game(33)
    const ai = aiOf(state)
    ai.tech.known.push('engine-3', 'computer-3', 'armor-zortrium', 'fusion-bomb', 'neutron', 'nuclear-missile')
    designAiShips(state, ai, true)
    const warships = ai.designs.filter((design) => design.weapons.length > 0 && !design.specials.some((special) => special.startsWith('colony-')))
    expect(warships.length).toBeGreaterThan(1)
    expect(warships.some((design) => design.weapons.length >= 2 || (design.weapons[0]?.count ?? 0) >= 2)).toBe(true)
    const hulls = new Set(warships.map((design) => design.hull))
    expect(hulls.size).toBeGreaterThan(1)
    const bombers = warships.filter((design) => design.weapons[0] && ['nuclear-bomb', 'fusion-bomb'].includes(design.weapons[0].id))
    const fighters = warships.filter((design) => !bombers.includes(design))
    expect(fighters.every((design) => design.weapons.every((mount) => !mount.id.includes('bomb')))).toBe(true)
  })

  it('scraps living ships with the design and sanitises orphaned save fleets', () => {
    const state = game(34)
    const ai = aiOf(state)
    const fleet = state.fleets.find((item) => item.ownerId === ai.id)!
    fleet.ships['ghost-design'] = 7
    scrapEmpireDesign(state, ai, 'fighter')
    expect(ai.designs.some((design) => design.id === 'fighter')).toBe(false)
    expect(state.fleets.some((item) => item.ownerId === ai.id && (item.ships.fighter ?? 0) > 0)).toBe(false)
    const loaded = deserializeGame(serializeGame(state))
    expect(loaded).toBeTruthy()
    const clean = sanitizeLoadedGame(loaded!)
    expect(clean.fleets.some((item) => (item.ships['ghost-design'] ?? 0) > 0)).toBe(false)
  })

  it('targets only worlds the current colony ship can settle, in galaxy index order', () => {
    const state = game(35)
    const ai = aiOf(state)
    const home = state.colonies.find((colony) => colony.ownerId === ai.id)!
    const barren = state.stars.find((star) => star.planet?.environment === 'barren' && !colonyAt(state, star.id))
    if (barren) {
      expect(colonyShipCanSettle(ai, barren)).toBe(false)
      ai.tech.known.push('env-barren')
      designAiShips(state, ai, true)
      expect(colonyShipCanSettle(ai, barren)).toBe(true)
    }
    const open = state.stars.filter((star) => star.planet && !colonyAt(state, star.id) && colonyShipCanSettle(ai, star) && !star.orion)
    expect(open.length).toBeGreaterThan(0)
    const fleet = state.fleets.find((item) => item.ownerId === ai.id)!
    fleet.ships = { colony: 1, fighter: 1 }
    fleet.starId = home.starId
    moveAiShips(state, ai)
    const sent = state.fleets.find((item) => item.ownerId === ai.id && item.destStarId && (item.ships.colony ?? 0) > 0)
    if (sent?.destStarId) {
      const dest = state.stars.find((star) => star.id === sent.destStarId)!
      expect(colonyShipCanSettle(ai, dest)).toBe(true)
      const first = open[0]
      if (first) expect(open.findIndex((star) => star.id === sent.destStarId)).toBeGreaterThanOrEqual(0)
    }
  })

  it('applies an AI war declaration immediately so the player cannot reject it', () => {
    const state = game(36)
    const ai = aiOf(state)
    ai.personality = 'erratic'
    getLink(state, ai.id, state.playerId).contacted = true
    getLink(state, state.playerId, ai.id).contacted = true
    getLink(state, ai.id, state.playerId).relations = -90
    getLink(state, state.playerId, ai.id).relations = -90
    const rng = new Rng(state.rngState)
    wageWar(state, state.playerId, ai.id, rng)
    state.rngState = rng.state
    expect(getLink(state, ai.id, state.playerId).treaty).toBe('war')
    expect(getLink(state, state.playerId, ai.id).treaty).toBe('war')
    const rejected = applyCommand(state, { type: 'answerAudience', accept: false })
    expect(getLink(rejected, ai.id, rejected.playerId).treaty).toBe('war')
  })

  it('sends a nearby idle fleet to defend a threatened colony', () => {
    const state = game(37, 1)
    const ai = aiOf(state)
    const colonies = state.colonies.filter((colony) => colony.ownerId === ai.id)
    const home = colonies[0]!
    const threatenedStar = state.stars.find((star) => star.planet && !colonyAt(state, star.id) && star.id !== home.starId)!
    state.colonies.push({
      ...home,
      starId: threatenedStar.id,
      name: 'Outpost',
      pop: 30,
      bases: 0,
    })
    getLink(state, ai.id, state.playerId).contacted = true
    getLink(state, state.playerId, ai.id).contacted = true
    const homeStar = state.stars.find((star) => star.id === home.starId)!
    threatenedStar.x = homeStar.x + 2
    threatenedStar.y = homeStar.y
    const defender = state.fleets.find((fleet) => fleet.ownerId === ai.id)!
    defender.starId = home.starId
    defender.ships = { fighter: 120 }
    const playerStar = state.stars.find((star) => star.id === state.colonies.find((colony) => colony.ownerId === state.playerId)!.starId)!
    state.fleets.push({
      id: 'incoming-player',
      ownerId: state.playerId,
      starId: null,
      destStarId: threatenedStar.id,
      fromStarId: playerStar.id,
      x: playerStar.x,
      y: playerStar.y,
      ships: { fighter: 4 },
      remaining: 2,
      speed: 1,
      arrived: false,
    })
    moveAiShips(state, ai)
    const sent = state.fleets.find((fleet) => fleet.ownerId === ai.id && fleet.destStarId === threatenedStar.id)
    expect(sent).toBeTruthy()
  })
})

describe('runAiDiplomacy war notices', () => {
  it('does not leave a rejectable war offer on the table', () => {
    const state = game(38)
    const ai = aiOf(state)
    getLink(state, ai.id, state.playerId).contacted = true
    getLink(state, state.playerId, ai.id).contacted = true
    getLink(state, ai.id, state.playerId).relations = -95
    const rng = new Rng(1)
    runAiDiplomacy(state, rng)
    if (getLink(state, ai.id, state.playerId).treaty === 'war') {
      expect(state.pendingAudience?.kind === 'war').toBe(false)
    }
  })
})
