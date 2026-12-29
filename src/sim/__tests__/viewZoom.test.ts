import { describe, expect, it } from 'vitest'
import { applyCommand, createGame, deserializeGame, serializeGame } from '../index'
import {
  clampCombatZoom,
  clampGalaxyDistance,
  COMBAT_DEFAULT_ZOOM,
  COMBAT_MAX_ZOOM,
  COMBAT_MIN_ZOOM,
  galaxyCameraClip,
  GALAXY_CAMERA_FAR,
  GALAXY_CAMERA_NEAR_MIN,
  GALAXY_DEFAULT_CAMERA,
  GALAXY_MAX_DISTANCE,
  GALAXY_MIN_DISTANCE,
} from '../../render/viewZoom'

function baseGame() {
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

describe('tactical and galaxy zoom stay isolated', () => {
  it('clamps combat zoom independently of galaxy camera distance', () => {
    let combatZoom = COMBAT_DEFAULT_ZOOM
    let galaxyDistance = GALAXY_DEFAULT_CAMERA.y
    combatZoom = clampCombatZoom(combatZoom * 1.8)
    expect(combatZoom).toBeGreaterThan(COMBAT_DEFAULT_ZOOM)
    expect(galaxyDistance).toBe(GALAXY_DEFAULT_CAMERA.y)
    galaxyDistance = clampGalaxyDistance(galaxyDistance * 0.5)
    expect(galaxyDistance).toBeLessThan(GALAXY_DEFAULT_CAMERA.y)
    expect(combatZoom).toBe(clampCombatZoom(COMBAT_DEFAULT_ZOOM * 1.8))
    combatZoom = COMBAT_DEFAULT_ZOOM
    expect(combatZoom).toBe(COMBAT_DEFAULT_ZOOM)
    expect(galaxyDistance).not.toBe(combatZoom)
  })

  it('falls back to defaults when zoom or camera values are not finite', () => {
    expect(clampCombatZoom(Number.NaN)).toBe(COMBAT_DEFAULT_ZOOM)
    expect(clampCombatZoom(Number.POSITIVE_INFINITY)).toBe(COMBAT_DEFAULT_ZOOM)
    expect(clampCombatZoom(0)).toBe(COMBAT_MIN_ZOOM)
    expect(clampCombatZoom(-4)).toBe(COMBAT_MIN_ZOOM)
    expect(clampCombatZoom(99)).toBe(COMBAT_MAX_ZOOM)
    expect(clampGalaxyDistance(Number.NaN)).toBe(GALAXY_DEFAULT_CAMERA.y)
    expect(clampGalaxyDistance(0)).toBe(GALAXY_MIN_DISTANCE)
    expect(clampGalaxyDistance(-12)).toBe(GALAXY_MIN_DISTANCE)
    expect(clampGalaxyDistance(1000)).toBe(GALAXY_MAX_DISTANCE)
  })

  it('keeps galaxy near/far usable at the close-zoom floor', () => {
    const close = galaxyCameraClip(GALAXY_MIN_DISTANCE)
    expect(close.near).toBeGreaterThanOrEqual(GALAXY_CAMERA_NEAR_MIN)
    expect(close.far).toBeLessThanOrEqual(GALAXY_CAMERA_FAR)
    expect(close.far / close.near).toBeLessThan(40000)
    const wide = galaxyCameraClip(GALAXY_MAX_DISTANCE)
    expect(wide.far).toBe(GALAXY_CAMERA_FAR)
    expect(wide.near).toBeGreaterThan(close.near)
  })

  it('strips invalid saved zoom fields so a reloaded campaign can still end the turn', () => {
    const raw = JSON.parse(serializeGame(baseGame())) as Record<string, unknown>
    raw.zoom = Number.NaN
    raw.combatZoom = Number.POSITIVE_INFINITY
    raw.galaxyZoom = -2
    raw.camera = { x: Number.NaN, y: 0, z: Number.NEGATIVE_INFINITY }
    const loaded = deserializeGame(JSON.stringify(raw))
    expect(loaded).toBeTruthy()
    expect((loaded as unknown as Record<string, unknown>).zoom).toBeUndefined()
    expect((loaded as unknown as Record<string, unknown>).combatZoom).toBeUndefined()
    expect((loaded as unknown as Record<string, unknown>).galaxyZoom).toBeUndefined()
    expect((loaded as unknown as Record<string, unknown>).camera).toBeUndefined()
    const next = applyCommand(loaded!, { type: 'endTurn' })
    expect(next.turn).toBeGreaterThan(loaded!.turn)
  })
})
