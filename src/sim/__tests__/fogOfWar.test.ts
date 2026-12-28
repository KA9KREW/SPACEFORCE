import { describe, expect, it } from 'vitest'
import {
  applyCommand,
  colonyAt,
  createGame,
  dist,
  explored,
  fleetDestIntel,
  fleetVisibleTo,
  playerEmpire,
  scannerRange,
  snapshotStarIntel,
  starById,
  starInLiveScan,
  visibleColonyOwner,
  visibleFleets,
} from '../index'
import type { GameState } from '../types'

function fogGame(seed = 7): GameState {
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

function aiHomes(state: GameState) {
  return state.colonies.filter((colony) => colony.ownerId !== state.playerId)
}

describe('MOO1 fog of war and scanner visibility', () => {
  it('hides unscouted AI homeworlds and ownership on turn 1', () => {
    const state = fogGame()
    const player = playerEmpire(state)
    expect(state.turn).toBe(1)
    expect(scannerRange(player)).toBe(3.2)
    for (const colony of aiHomes(state)) {
      const star = starById(state, colony.starId)!
      expect(explored(player, star.id)).toBe(false)
      expect(visibleColonyOwner(state, player, star.id)).toBeNull()
      expect(starInLiveScan(state, player, star.id)).toBe(false)
    }
    const home = state.colonies.find((colony) => colony.ownerId === player.id)!
    expect(explored(player, home.starId)).toBe(true)
    expect(visibleColonyOwner(state, player, home.starId)).toBe(player.id)
  })

  it('hides AI fleets in transit outside scanner range and reveals them inside it', () => {
    const state = fogGame(11)
    const player = playerEmpire(state)
    const home = state.colonies.find((colony) => colony.ownerId === player.id)!
    const homeStar = starById(state, home.starId)!
    const aiFleet = state.fleets.find((fleet) => fleet.ownerId !== player.id)!
    const far = state.stars
      .filter((star) => dist(star, homeStar) > scannerRange(player) + 4)
      .sort((a, b) => dist(b, homeStar) - dist(a, homeStar))[0]
    expect(far).toBeTruthy()
    aiFleet.starId = null
    aiFleet.destStarId = far!.id
    aiFleet.fromStarId = aiFleet.fromStarId ?? aiHomes(state)[0]!.starId
    aiFleet.x = far!.x
    aiFleet.y = far!.y
    aiFleet.remaining = 3
    expect(fleetVisibleTo(state, player, aiFleet)).toBe(false)
    expect(visibleFleets(state, player).some((fleet) => fleet.id === aiFleet.id)).toBe(false)
    expect(fleetDestIntel(state, player, aiFleet)).toBeNull()

    aiFleet.x = homeStar.x + 1.2
    aiFleet.y = homeStar.y
    expect(inRangeNow(state, aiFleet)).toBe(true)
    expect(fleetVisibleTo(state, player, aiFleet)).toBe(true)
    expect(visibleFleets(state, player).some((fleet) => fleet.id === aiFleet.id)).toBe(true)
  })

  it('reveals more space after Deep Space Scanner increases range', () => {
    const state = fogGame(19)
    const player = playerEmpire(state)
    const home = state.colonies.find((colony) => colony.ownerId === player.id)!
    const homeStar = starById(state, home.starId)!
    const aiFleet = state.fleets.find((fleet) => fleet.ownerId !== player.id)!
    aiFleet.starId = null
    aiFleet.destStarId = homeStar.id
    aiFleet.fromStarId = aiHomes(state)[0]!.starId
    aiFleet.x = homeStar.x + 4.2
    aiFleet.y = homeStar.y
    aiFleet.remaining = 2
    expect(scannerRange(player)).toBe(3.2)
    expect(fleetVisibleTo(state, player, aiFleet)).toBe(false)

    player.tech.known.push('scan-deep')
    expect(scannerRange(player)).toBe(5)
    expect(fleetVisibleTo(state, player, aiFleet)).toBe(true)
  })

  it('scouting a star charts it and records last-seen colony intel', () => {
    const state = fogGame(23)
    const player = playerEmpire(state)
    const target = aiHomes(state)[0]!
    expect(explored(player, target.starId)).toBe(false)
    const fleet = state.fleets.find((item) => item.ownerId === player.id)!
    fleet.starId = target.starId
    fleet.destStarId = null
    const star = starById(state, target.starId)!
    fleet.x = star.x
    fleet.y = star.y
    if (!player.explored.includes(target.starId)) player.explored.push(target.starId)
    snapshotStarIntel(state, player, target.starId)
    expect(explored(player, target.starId)).toBe(true)
    expect(visibleColonyOwner(state, player, target.starId)).toBe(target.ownerId)
    expect(player.intel[target.starId]?.ownerId).toBe(target.ownerId)

    fleet.starId = state.colonies.find((colony) => colony.ownerId === player.id)!.starId
    const home = starById(state, fleet.starId)!
    fleet.x = home.x
    fleet.y = home.y
    expect(starInLiveScan(state, player, target.starId)).toBe(false)
    expect(visibleColonyOwner(state, player, target.starId)).toBe(target.ownerId)
  })

  it('keeps last-scouted ownership until the star is scanned again', () => {
    const state = fogGame(29)
    const player = playerEmpire(state)
    const foe = aiHomes(state)[0]!
    const other = aiHomes(state)[1]!
    const lastOwner = foe.ownerId
    player.explored.push(foe.starId)
    snapshotStarIntel(state, player, foe.starId)
    expect(visibleColonyOwner(state, player, foe.starId)).toBe(lastOwner)
    foe.ownerId = other.ownerId
    expect(starInLiveScan(state, player, foe.starId)).toBe(false)
    expect(visibleColonyOwner(state, player, foe.starId)).toBe(lastOwner)
  })

  it('reveals destination intel with Hyperspace Communications', () => {
    const state = fogGame(31)
    const player = playerEmpire(state)
    const home = state.colonies.find((colony) => colony.ownerId === player.id)!
    const homeStar = starById(state, home.starId)!
    const aiFleet = state.fleets.find((fleet) => fleet.ownerId !== player.id)!
    aiFleet.starId = null
    aiFleet.destStarId = homeStar.id
    aiFleet.x = homeStar.x + 1
    aiFleet.y = homeStar.y
    aiFleet.remaining = 2
    expect(fleetVisibleTo(state, player, aiFleet)).toBe(true)
    expect(fleetDestIntel(state, player, aiFleet)?.destStarId).toBe(homeStar.id)
    aiFleet.destStarId = aiHomes(state)[0]!.starId
    expect(fleetDestIntel(state, player, aiFleet)).toBeNull()
    player.tech.known.push('relay')
    expect(fleetDestIntel(state, player, aiFleet)?.destStarId).toBe(aiFleet.destStarId)
  })

  it('does not leak AI colony ownership through applyCommand selectStar', () => {
    const state = fogGame(37)
    const foe = aiHomes(state)[0]!
    const next = applyCommand(state, { type: 'selectStar', starId: foe.starId })
    const player = playerEmpire(next)
    expect(visibleColonyOwner(next, player, foe.starId)).toBeNull()
    expect(colonyAt(next, foe.starId)?.ownerId).toBe(foe.ownerId)
  })
})

function inRangeNow(state: GameState, fleet: { x: number; y: number }): boolean {
  const player = playerEmpire(state)
  const home = state.colonies.find((colony) => colony.ownerId === player.id)!
  const star = starById(state, home.starId)!
  return dist(star, fleet) <= scannerRange(player) + 0.05
}

