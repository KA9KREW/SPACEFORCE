import { describe, expect, it } from 'vitest'
import { applyCommand, createGame } from '../index'

function baseGame() {
  return createGame({
    seed: 7,
    galaxySize: 'small',
    difficulty: 'average',
    opponents: 1,
    raceId: 'terran',
    color: '#f4f0e4',
    leaderName: 'Chancellor',
    homeworldName: 'Terra',
  })
}

describe('Technology captured notices', () => {
  it('queues a salvage notice after the player closes a capture with stolen tech', () => {
    const state = baseGame()
    const foe = state.empires[1]!
    const colony = state.colonies.find((item) => item.ownerId === foe.id)!
    state.pendingInvasion = {
      starId: colony.starId,
      attackerId: state.playerId,
      defenderId: foe.id,
      attackerTroops: 20,
      defenderTroops: 4,
      attackerLeft: 12,
      defenderLeft: 0,
      captured: true,
      salvage: ['Reserve Tanks', 'Plate II'],
      rounds: [],
    }
    const next = applyCommand(state, { type: 'ackInvasion' })
    expect(next.pendingInvasion).toBeNull()
    expect(next.pendingSalvage).toEqual({
      techs: ['Reserve Tanks', 'Plate II'],
      raceId: 'terran',
    })
    const cleared = applyCommand(next, { type: 'ackSalvage' })
    expect(cleared.pendingSalvage).toBeNull()
  })

  it('does not queue a salvage notice when the player loses the colony', () => {
    const state = baseGame()
    const playerColony = state.colonies.find((item) => item.ownerId === state.playerId)!
    const foe = state.empires[1]!
    state.pendingInvasion = {
      starId: playerColony.starId,
      attackerId: foe.id,
      defenderId: state.playerId,
      attackerTroops: 20,
      defenderTroops: 4,
      attackerLeft: 12,
      defenderLeft: 0,
      captured: true,
      salvage: ['Reserve Tanks'],
      rounds: [],
    }
    const next = applyCommand(state, { type: 'ackInvasion' })
    expect(next.pendingSalvage).toBeNull()
  })
})
