import { describe, expect, it } from 'vitest'
import { STARTING_TECH_IDS } from '../../data'
import { createGame, deserializeGame, designOptions, fieldLevel, serializeGame } from '../index'

function freshGame(seed = 3) {
  return createGame({
    seed,
    galaxySize: 'small',
    difficulty: 'average',
    opponents: 2,
    raceId: 'terran',
    color: '#f4f0e4',
    leaderName: 'Chancellor',
    homeworldName: 'Terra',
  })
}

describe('MOO1 starting technologies', () => {
  it('gives every empire Reserve Fuel Tanks and the other field-1 starters', () => {
    const state = freshGame()
    expect(STARTING_TECH_IDS).toEqual(expect.arrayContaining(['reserve', 'scanner', 'computer-1', 'shield-1', 'eco-2', 'engine-1', 'laser']))
    for (const empire of state.empires) {
      expect(empire.tech.known).toContain('reserve')
      expect(empire.tech.known).toContain('scanner')
      expect(empire.tech.tree).not.toContain('reserve')
      expect(empire.tech.tree).not.toContain('scanner')
      expect(designOptions(empire).specials).toContain('reserve-tanks')
      expect(designOptions(empire).specials).toContain('battle-scanner')
      expect(fieldLevel(empire, 'construction')).toBe(1)
    }
  })

  it('grants missing starter techs when a v3 save is loaded', () => {
    const state = freshGame(9)
    for (const empire of state.empires) {
      empire.tech.known = empire.tech.known.filter((id) => id !== 'reserve' && id !== 'scanner')
      empire.tech.tree.push('reserve', 'scanner')
      empire.tech.project.construction = 'reserve'
    }
    const loaded = deserializeGame(serializeGame(state))
    expect(loaded).toBeTruthy()
    expect(loaded!.version).toBe(3)
    for (const empire of loaded!.empires) {
      expect(empire.tech.known).toContain('reserve')
      expect(empire.tech.known).toContain('scanner')
      expect(empire.tech.tree).not.toContain('reserve')
      expect(designOptions(empire).specials).toContain('reserve-tanks')
      expect(empire.tech.project.construction).not.toBe('reserve')
    }
  })
})
