import { describe, expect, it } from 'vitest'
import { canReach, createGame, dist, fuelRange, playerEmpire } from '../../sim'
import {
  GALAXY_PLANET_RADIUS_COLONY,
  GALAXY_RENDER_SCALE,
  GALAXY_SHIP_SCALE,
  GALAXY_STAR_CORE,
  galaxyPlanetSunClearance,
  gameToWorld,
  parsecsToWorld,
  worldDistance,
} from '../galaxySpace'

function seededGame() {
  return createGame({
    seed: 3,
    galaxySize: 'small',
    difficulty: 'average',
    opponents: 1,
    raceId: 'terran',
    color: '#3aa0ff',
    leaderName: 'Chancellor',
    homeworldName: 'Terra',
  })
}

describe('galaxy render scale leaves gameplay distances unchanged', () => {
  it('keeps the same reachable set from the home system', () => {
    const game = seededGame()
    const player = playerEmpire(game)
    const homeFleet = game.fleets.find((fleet) => fleet.ownerId === player.id && fleet.starId)
    const home = game.stars.find((star) => star.id === homeFleet?.starId)
    expect(home).toBeTruthy()
    expect(fuelRange(player)).toBe(3)
    const reachable = game.stars.filter((star) => canReach(game, homeFleet!, star)).map((star) => star.id).sort()
    const byParsec = game.stars
      .filter((star) => {
        const nearest = Math.min(
          ...game.colonies
            .filter((colony) => colony.ownerId === player.id)
            .map((colony) => dist(game.stars.find((item) => item.id === colony.starId)!, star)),
        )
        return nearest <= fuelRange(player) + 0.05
      })
      .map((star) => star.id)
      .sort()
    expect(reachable).toEqual(byParsec)
    expect(reachable.length).toBeGreaterThan(1)
    const neighbor = game.stars
      .filter((star) => star.id !== home!.id)
      .sort((a, b) => dist(home!, a) - dist(home!, b))[0]!
    expect(dist(home!, neighbor)).toBeLessThanOrEqual(3.05)
    expect(canReach(game, homeFleet!, neighbor)).toBe(true)
    const worldHome = gameToWorld(home!, game.width, game.height)
    const worldNeighbor = gameToWorld(neighbor, game.width, game.height)
    expect(worldDistance(worldHome, worldNeighbor)).toBeCloseTo(dist(home!, neighbor) * GALAXY_RENDER_SCALE, 8)
    expect(parsecsToWorld(fuelRange(player))).toBeCloseTo(3 * GALAXY_RENDER_SCALE, 8)
  })

  it('maps every star with one scale and does not rewrite saved parsec coords', () => {
    const game = seededGame()
    const snapshot = game.stars.map((star) => ({ id: star.id, x: star.x, y: star.y }))
    for (const star of game.stars) {
      const world = gameToWorld(star, game.width, game.height)
      expect(world.x).toBeCloseTo((star.x - game.width / 2) * GALAXY_RENDER_SCALE, 8)
      expect(world.z).toBeCloseTo((star.y - game.height / 2) * GALAXY_RENDER_SCALE, 8)
    }
    expect(game.stars.map((star) => ({ id: star.id, x: star.x, y: star.y }))).toEqual(snapshot)
    expect(GALAXY_PLANET_RADIUS_COLONY).toBeLessThan(GALAXY_STAR_CORE)
    expect(GALAXY_SHIP_SCALE).toBeLessThan(GALAXY_STAR_CORE)
    expect(galaxyPlanetSunClearance()).toBeGreaterThan(0.2)
  })
})
