import { describe, expect, it } from 'vitest'
import {
  applyCommand,
  colonyAt,
  createGame,
  dist,
  fleetVisibleTo,
  isTroopTransport,
  playerEmpire,
  scannerRange,
  starById,
  troopCount,
} from '../index'
import type { Fleet, GameState } from '../types'

function transportGame(seed = 13): GameState {
  return createGame({
    seed,
    galaxySize: 'medium',
    difficulty: 'average',
    opponents: 3,
    raceId: 'terran',
    color: '#3aa0ff',
    leaderName: 'Chancellor',
    homeworldName: 'Terra',
  })
}

function makeFleet(partial: Partial<Fleet> & Pick<Fleet, 'id' | 'ownerId' | 'ships'>): Fleet {
  return {
    starId: null,
    destStarId: null,
    fromStarId: null,
    x: 0,
    y: 0,
    remaining: 0,
    speed: 1,
    arrived: false,
    ...partial,
  }
}

describe('troop transport identity', () => {
  it('treats transport-only fleets as troop transports and mixed fleets as warships', () => {
    const transport = makeFleet({ id: 't1', ownerId: 'p1', ships: { transport: 15 } })
    const mixed = makeFleet({ id: 't2', ownerId: 'p1', ships: { fighter: 4, transport: 15 } })
    const warship = makeFleet({ id: 't3', ownerId: 'p1', ships: { fighter: 4 } })
    expect(isTroopTransport(transport)).toBe(true)
    expect(troopCount(transport)).toBe(15)
    expect(isTroopTransport(mixed)).toBe(false)
    expect(isTroopTransport(warship)).toBe(false)
  })

  it('launches invasion transports as a transport-only fleet', () => {
    const state = transportGame(17)
    const player = playerEmpire(state)
    const home = state.colonies.find((colony) => colony.ownerId === player.id)!
    const foe = state.colonies.find((colony) => colony.ownerId !== player.id)!
    const homeStar = starById(state, home.starId)!
    const foeStar = starById(state, foe.starId)!
    foeStar.x = homeStar.x + 2.2
    foeStar.y = homeStar.y
    const next = applyCommand(state, { type: 'sendTransports', fromStarId: home.starId, toStarId: foe.starId, pop: 12 })
    const fleet = next.fleets.find((item) => isTroopTransport(item) && item.ownerId === player.id)
    expect(fleet).toBeTruthy()
    expect(troopCount(fleet!)).toBe(12)
    expect(fleet!.destStarId).toBe(foe.starId)
    expect(fleet!.fromStarId).toBe(home.starId)
    expect(colonyAt(next, home.starId)?.pop).toBe(home.pop - 12)
  })

  it('keeps enemy troop transports hidden outside scanner range', () => {
    const state = transportGame(21)
    const player = playerEmpire(state)
    const home = state.colonies.find((colony) => colony.ownerId === player.id)!
    const homeStar = starById(state, home.starId)!
    const foe = state.empires.find((empire) => empire.id !== player.id)!
    const far = state.stars
      .filter((star) => dist(star, homeStar) > scannerRange(player) + 4)
      .sort((a, b) => dist(b, homeStar) - dist(a, homeStar))[0]!
    const transport = makeFleet({
      id: 'enemy-trans',
      ownerId: foe.id,
      ships: { transport: 18 },
      destStarId: far.id,
      fromStarId: state.colonies.find((colony) => colony.ownerId === foe.id)!.starId,
      x: far.x,
      y: far.y,
      remaining: 3,
    })
    state.fleets.push(transport)
    expect(fleetVisibleTo(state, player, transport)).toBe(false)

    transport.x = homeStar.x + 1.1
    transport.y = homeStar.y
    expect(fleetVisibleTo(state, player, transport)).toBe(true)
  })
})
