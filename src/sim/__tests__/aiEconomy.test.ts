import { describe, expect, it } from 'vitest'
import { DIFFICULTY_AI_BONUS, RACE_OBJECTIVE_TABLE, RACE_PERSONALITY_TABLE } from '../../data'
import {
  applyCommand,
  colonyNet,
  createGame,
  deserializeGame,
  empireShipMaintenance,
  invasionTroops,
  projectCost,
  runAi,
  serializeGame,
} from '../index'
import type { GameState } from '../types'

function game(seed = 21, difficulty: GameState['difficulty'] = 'average'): GameState {
  return createGame({
    seed,
    galaxySize: 'small',
    difficulty,
    opponents: 2,
    raceId: 'terran',
    color: '#3aa0ff',
    leaderName: 'Chancellor',
    homeworldName: 'Terra',
  })
}

describe('AI parity part 2 economy and leaders', () => {
  it('uses MOO1 difficulty production multipliers', () => {
    expect(DIFFICULTY_AI_BONUS).toEqual({ simple: 1, easy: 0.8, average: 1.25, hard: 1.5, impossible: 2 })
  })

  it('charges computer players the 1oom research factor of 20 with racial grades', () => {
    const state = game(8, 'impossible')
    const ai = state.empires.find((empire) => !empire.isPlayer)!
    const player = state.empires[0]!
    player.tech.project.weapons = player.tech.project.weapons ?? 'laser'
    ai.tech.project.weapons = ai.tech.project.weapons ?? 'laser'
    const aiCost = projectCost(ai, 'impossible', 'weapons')
    const playerCost = projectCost(player, 'impossible', 'weapons')
    expect(aiCost).toBeLessThan(playerCost)
    expect(aiCost).toBeGreaterThan(0)
  })

  it('picks AI personality and objective from the 1oom race tables', () => {
    const state = game(11)
    for (const empire of state.empires.filter((item) => !item.isPlayer)) {
      expect(RACE_PERSONALITY_TABLE[empire.raceId]).toContain(empire.personality)
      expect(RACE_OBJECTIVE_TABLE[empire.raceId]).toContain(empire.objective)
    }
  })

  it('applies 2% ship maintenance, including transports, and shrinks colony net', () => {
    const state = game(14)
    const player = state.empires[0]!
    const home = state.colonies.find((colony) => colony.ownerId === player.id)!
    const fleet = state.fleets.find((item) => item.ownerId === player.id)!
    const before = empireShipMaintenance(state, player.id)
    fleet.ships.transport = 40
    expect(empireShipMaintenance(state, player.id)).toBeGreaterThan(before)
    const net = colonyNet(state, home)
    fleet.ships.fighter = 400
    expect(colonyNet(state, home)).toBeLessThan(net)
  })

  it('sizes invasions with a safety margin over defending troops', () => {
    const state = game(15)
    const ai = state.empires.find((empire) => !empire.isPlayer)!
    const needed = invasionTroops(state, ai.id, state.playerId, 20)
    expect(needed).toBeGreaterThan(20)
  })

  it('lets a v3 save without the new AI timers still load', () => {
    const state = game(16)
    const raw = JSON.parse(serializeGame(state)) as { empires: Array<Record<string, unknown>> }
    for (const empire of raw.empires) {
      delete empire.aiDesignCountdown
      delete empire.aiSliderCountdown
    }
    const loaded = deserializeGame(JSON.stringify(raw))
    expect(loaded?.version).toBe(3)
    expect(loaded?.empires.every((empire) => (empire.aiSliderCountdown ?? 0) > 0)).toBe(true)
  })

  it('sets AI tax after year 20 and keeps reserve transfers bounded', () => {
    let state = game(18, 'hard')
    for (let turn = 0; turn < 24; turn += 1) {
      state = applyCommand(state, { type: 'endTurn' })
      while (state.pendingTech) state = applyCommand(state, { type: 'ackTech' })
      while (state.pendingGnn) state = applyCommand(state, { type: 'ackGnn' })
      while (state.pendingAudience) state = applyCommand(state, { type: 'answerAudience', accept: false })
    }
    const ai = state.empires.find((empire) => !empire.isPlayer)!
    expect(ai.taxRate).toBeGreaterThan(0)
    expect(ai.taxRate).toBeLessThanOrEqual(0.2)
    const young = state.colonies.find((colony) => colony.ownerId === ai.id)
    if (young) {
      young.pop = 8
      ai.treasury = 200
      runAi(state)
      expect(young.reserve).toBeGreaterThan(0)
    }
  })
})
