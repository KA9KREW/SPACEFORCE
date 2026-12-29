import { describe, expect, it } from 'vitest'
import { createGame, groundEquipmentLines, groundForceParts, resolveInvasion } from '../index'
import type { GameState } from '../types'

function game(raceId: 'terran' | 'ursari' = 'terran', seed = 11): GameState {
  return createGame({
    seed,
    galaxySize: 'small',
    difficulty: 'average',
    opponents: 1,
    raceId,
    color: '#3aa0ff',
    leaderName: 'Chancellor',
    homeworldName: 'Terra',
  })
}

function foeOf(state: GameState) {
  return state.empires.find((empire) => empire.id !== state.playerId)!
}

describe('MOO1 ground force', () => {
  it('starts both sides at Titanium with no suit, shield, or hand weapon', () => {
    const state = game('terran')
    const player = groundForceParts(state, state.playerId, false)
    const foe = groundForceParts(state, foeOf(state).id, true)
    expect(player).toMatchObject({ race: 0, armor: 0, suit: 0, shield: 0, weapon: 0, defender: 0, total: 0 })
    expect(foe.defender).toBe(5)
    expect(foe.total).toBe(5)
    expect(groundEquipmentLines(state.empires[0]!)).toEqual(['Titanium Combat Armor'])
  })

  it('adds armor tier ×5 for attacker and defender', () => {
    const tiers: Array<[string, number]> = [
      ['armor-duralloy', 5],
      ['armor-zortrium', 10],
      ['armor-andrium', 15],
      ['armor-tritanium', 20],
      ['armor-adamantium', 25],
      ['armor-neutronium', 30],
    ]
    for (const [id, bonus] of tiers) {
      const state = game()
      const foe = foeOf(state)
      state.empires[0]!.tech.known.push(id)
      foe.tech.known.push(id)
      expect(groundForceParts(state, state.playerId, false).armor).toBe(bonus)
      expect(groundForceParts(state, foe.id, true).armor).toBe(bonus)
      expect(groundForceParts(state, state.playerId, false).total).toBe(bonus)
      expect(groundForceParts(state, foe.id, true).total).toBe(bonus + 5)
    }
  })

  it('uses the best battle suit and does not stack earlier suits', () => {
    const state = game()
    const foe = foeOf(state)
    state.empires[0]!.tech.known.push('suits')
    expect(groundForceParts(state, state.playerId, false).suit).toBe(10)
    state.empires[0]!.tech.known.push('exo', 'power-armor')
    expect(groundForceParts(state, state.playerId, false).suit).toBe(30)
    foe.tech.known.push('suits', 'exo')
    expect(groundForceParts(state, foe.id, true).suit).toBe(20)
    expect(groundEquipmentLines(state.empires[0]!)).toEqual(['Titanium Powered Armor'])
  })

  it('adds personal shield tier ×10 and hand-weapon bonuses for both sides', () => {
    const shields: Array<[string, number]> = [
      ['personal-shield', 10],
      ['absorb-shield', 20],
      ['barrier-shield', 30],
    ]
    const weapons: Array<[string, number]> = [
      ['hand-laser', 5],
      ['hand-ion', 10],
      ['hand-fusion', 20],
      ['hand-phasor', 25],
      ['hand-plasma', 30],
    ]
    for (const [id, bonus] of shields) {
      const state = game()
      const foe = foeOf(state)
      state.empires[0]!.tech.known.push(id)
      foe.tech.known.push(id)
      expect(groundForceParts(state, state.playerId, false).shield).toBe(bonus)
      expect(groundForceParts(state, foe.id, true).shield).toBe(bonus)
    }
    for (const [id, bonus] of weapons) {
      const state = game()
      const foe = foeOf(state)
      state.empires[0]!.tech.known.push(id)
      foe.tech.known.push(id)
      expect(groundForceParts(state, state.playerId, false).weapon).toBe(bonus)
      expect(groundForceParts(state, foe.id, true).weapon).toBe(bonus)
    }
  })

  it('applies the Ursari +25 race bonus on attack and defense', () => {
    const ursariAttack = game('ursari')
    expect(groundForceParts(ursariAttack, ursariAttack.playerId, false).race).toBe(25)
    expect(groundForceParts(ursariAttack, ursariAttack.playerId, false).total).toBe(25)
    expect(groundForceParts(ursariAttack, foeOf(ursariAttack).id, true).race).toBe(0)

    const terranAttack = game('terran', 19)
    const foe = foeOf(terranAttack)
    foe.raceId = 'ursari'
    expect(groundForceParts(terranAttack, foe.id, true).race).toBe(25)
    expect(groundForceParts(terranAttack, foe.id, true).total).toBe(30)
    expect(groundForceParts(terranAttack, terranAttack.playerId, false).total).toBe(0)
  })

  it('gives only the defender +5, including when the player is the defender', () => {
    const state = game()
    const foe = foeOf(state)
    expect(groundForceParts(state, state.playerId, true).defender).toBe(5)
    expect(groundForceParts(state, foe.id, false).defender).toBe(0)
    expect(groundForceParts(state, foe.id, false).total).toBe(0)
    expect(groundForceParts(state, state.playerId, true).total).toBe(5)
  })

  it('stacks every tech and race bonus on a fully equipped Ursari defender', () => {
    const state = game('terran', 23)
    const foe = foeOf(state)
    foe.raceId = 'ursari'
    foe.tech.known.push('armor-neutronium', 'power-armor', 'barrier-shield', 'hand-plasma')
    const parts = groundForceParts(state, foe.id, true)
    expect(parts).toMatchObject({ race: 25, armor: 30, suit: 30, shield: 30, weapon: 30, defender: 5, total: 150 })
    expect(groundEquipmentLines(foe)).toEqual(['Neutronium Powered Armor', 'Personal Barrier Shield', 'Plasma Rifle'])
  })
})

describe('tech capture rolls', () => {
  it('rolls once per captured factory at 1-in-50 and never steals more than six techs', () => {
    let maxStolen = 0
    let captures = 0
    for (let seed = 1; seed <= 40; seed += 1) {
      const state = game('terran', seed)
      const foe = foeOf(state)
      const colony = state.colonies.find((item) => item.ownerId === foe.id)!
      colony.bases = 0
      colony.pop = 1
      colony.factories = 400
      state.empires[0]!.tech.known.push('armor-neutronium', 'power-armor', 'barrier-shield', 'hand-plasma')
      foe.tech.known.push(
        'armor-duralloy',
        'suits',
        'hand-laser',
        'personal-shield',
        'computer-2',
        'ecm-1',
        'gatling',
        'laser',
      )
      const report = resolveInvasion(state, colony.starId, state.playerId, 80)
      expect(report.captured).toBe(true)
      expect(report.salvage.length).toBeLessThanOrEqual(6)
      maxStolen = Math.max(maxStolen, report.salvage.length)
      captures += 1
    }
    expect(captures).toBe(40)
    expect(maxStolen).toBeGreaterThan(0)
    expect(maxStolen).toBeLessThanOrEqual(6)
  })

  it('records landing counts, factories, gear, and both force totals on the report', () => {
    const state = game('ursari', 5)
    const foe = foeOf(state)
    const colony = state.colonies.find((item) => item.ownerId === foe.id)!
    colony.pop = 3
    colony.factories = 12
    foe.tech.known.push('armor-duralloy', 'hand-laser')
    const report = resolveInvasion(state, colony.starId, state.playerId, 18)
    expect(report.transportsSent).toBe(18)
    expect(report.transportsLanded).toBe(18)
    expect(report.factories).toBe(12)
    expect(report.attackerForce).toBe(25)
    expect(report.defenderForce).toBe(15)
    expect(report.attackerGear).toEqual(['Titanium Combat Armor'])
    expect(report.defenderGear).toEqual(['Duralloy Combat Armor', 'Hand Lasers'])
  })
})
