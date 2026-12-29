import { describe, expect, it } from 'vitest'
import {
  applyCommand,
  canColonize,
  colonyAt,
  createGame,
  defaultColonyName,
  playerOwnsPendingColony,
  runAi,
  sanitizeColonyName,
} from '../index'
import type { GameState } from '../types'

function landingGame(seed = 21): GameState {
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

function placeColonyShip(state: GameState, ownerId: string): { starId: string; fleetId: string } {
  const empire = state.empires.find((item) => item.id === ownerId)!
  const star = state.stars.find((item) => item.planet && !colonyAt(state, item.id) && canColonize(empire, item) && !item.orion)
  if (!star) throw new Error('no colonizable star')
  let fleet = state.fleets.find((item) => item.ownerId === ownerId && item.starId)
  if (!fleet) {
    fleet = {
      id: `fleet-${ownerId}-colony`,
      ownerId,
      starId: star.id,
      destStarId: null,
      fromStarId: null,
      x: star.x,
      y: star.y,
      ships: { colony: 1 },
      remaining: 0,
      speed: 1,
      arrived: true,
    }
    state.fleets.push(fleet)
  } else {
    fleet.starId = star.id
    fleet.destStarId = null
    fleet.x = star.x
    fleet.y = star.y
    fleet.ships = { ...fleet.ships, colony: 1 }
    fleet.arrived = true
  }
  return { starId: star.id, fleetId: fleet.id }
}

describe('colony name validation', () => {
  it('trims, caps at 11 characters, and keeps the default when empty', () => {
    expect(sanitizeColonyName('  Tyr  ', 'Helion')).toBe('Tyr')
    expect(sanitizeColonyName('Primodius-Prime', 'Helion')).toBe('Primodius-P')
    expect(sanitizeColonyName('   ', 'Vespera')).toBe('Vespera')
    expect(sanitizeColonyName('', 'Vespera')).toBe('Vespera')
    expect(sanitizeColonyName(undefined, 'Vespera')).toBe('Vespera')
    expect(defaultColonyName('  Tyr  ')).toBe('Tyr')
  })

  it('founds the player colony with the sanitized name', () => {
    const state = landingGame()
    const pending = placeColonyShip(state, state.playerId)
    state.pendingColonize = pending
    const named = applyCommand(state, { type: 'colonize', accept: true, name: '  NewHomeWorld  ' })
    expect(colonyAt(named, pending.starId)?.name).toBe('NewHomeWorl')
    const blank = applyCommand({ ...state, pendingColonize: pending }, { type: 'colonize', accept: true, name: '   ' })
    const star = blank.stars.find((item) => item.id === pending.starId)!
    expect(colonyAt(blank, pending.starId)?.name).toBe(defaultColonyName(star.name))
  })
})

describe('AI colonies skip the landing scene', () => {
  it('lets the AI found a colony without pendingColonize', () => {
    const state = landingGame(9)
    const foe = state.empires.find((empire) => !empire.isPlayer)!
    const pending = placeColonyShip(state, foe.id)
    runAi(state)
    expect(colonyAt(state, pending.starId)?.ownerId).toBe(foe.id)
    expect(state.pendingColonize).toBeNull()
    expect(playerOwnsPendingColony(state)).toBe(false)
  })

  it('only treats a player pending colony as a landing trigger', () => {
    const state = landingGame(11)
    const pending = placeColonyShip(state, state.playerId)
    state.pendingColonize = pending
    expect(playerOwnsPendingColony(state)).toBe(true)
    const foe = state.empires.find((empire) => !empire.isPlayer)!
    const fleet = state.fleets.find((item) => item.id === pending.fleetId)!
    fleet.ownerId = foe.id
    expect(playerOwnsPendingColony(state)).toBe(false)
  })
})
