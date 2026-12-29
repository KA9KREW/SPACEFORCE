import { describe, expect, it } from 'vitest'
import { MAX_DESIGNS, WEAPON_BY_ID } from '../../data'
import {
  createGame,
  designAiShips,
  designCombatValue,
  designRoleOf,
  pickWeaponVsShield,
  weaponBeatsShield,
} from '../index'
import type { GameState } from '../types'

function game(seed = 41): GameState {
  return createGame({
    seed,
    galaxySize: 'small',
    difficulty: 'impossible',
    opponents: 1,
    raceId: 'terran',
    color: '#3aa0ff',
    leaderName: 'Chancellor',
    homeworldName: 'Terra',
  })
}

describe('Guide-driven AI ship design', () => {
  it('picks a weapon that can beat the target shield instead of a weaker gun', () => {
    const laser = WEAPON_BY_ID.laser!
    const fusion = WEAPON_BY_ID['fusion-beam']!
    expect(weaponBeatsShield(laser, 7)).toBe(false)
    expect(weaponBeatsShield(fusion, 7)).toBe(true)
    expect(pickWeaponVsShield(['laser', 'fusion-beam'], 7, (weapon) => weapon.level)).toBe('fusion-beam')
  })

  it('waits out the redesign interval, then upgrades when the new design is 15% better', () => {
    const state = game(42)
    const ai = state.empires.find((empire) => !empire.isPlayer)!
    designAiShips(state, ai, true)
    const beforeWarp = Math.max(...ai.designs.map((design) => design.warp))
    const beforeCreated = ai.aiDesignsCreated ?? 0
    ai.aiDesignCountdown = 12
    ai.tech.known.push('engine-4', 'computer-5', 'armor-zortrium', 'shield-5', 'fusion-beam')
    designAiShips(state, ai)
    expect(ai.aiDesignsCreated ?? 0).toBe(beforeCreated)
    ai.aiDesignCountdown = 1
    designAiShips(state, ai)
    expect(Math.max(...ai.designs.map((design) => design.warp))).toBeGreaterThan(beforeWarp)
    expect(ai.designs.some((design) => design.computer >= 5 || design.armor === 'zortrium' || design.weapons.some((mount) => mount.id === 'fusion-beam'))).toBe(true)
    expect(ai.designs.length).toBeLessThanOrEqual(MAX_DESIGNS)
  })

  it('scraps an obsolete design when all six slots are full and a better role design exists', () => {
    const state = game(43)
    const ai = state.empires.find((empire) => !empire.isPlayer)!
    designAiShips(state, ai, true)
    while (ai.designs.length < MAX_DESIGNS) {
      const filler = { ...ai.designs.find((design) => design.weapons.length > 0)!, id: `old-${ai.designs.length}`, name: 'Obsolete Hull', designedYear: 1 }
      ai.designs.push(filler)
    }
    expect(ai.designs.length).toBe(MAX_DESIGNS)
    const weakest = [...ai.designs].filter((design) => designRoleOf(design) !== 'colony').sort((a, b) => designCombatValue(a) - designCombatValue(b))[0]!
    ai.tech.known.push('engine-5', 'computer-7', 'armor-andrium', 'shield-7', 'phasor', 'neutron')
    ai.aiDesignCountdown = 1
    designAiShips(state, ai)
    expect(ai.designs.length).toBeLessThanOrEqual(MAX_DESIGNS)
    expect(ai.designs.some((design) => design.id === weakest.id && designCombatValue(design) === designCombatValue(weakest))).toBe(false)
    expect((ai.aiDesignsScrapped ?? 0) + (ai.aiDesignsCreated ?? 0)).toBeGreaterThan(0)
    for (const fleet of state.fleets) {
      if (fleet.ownerId !== ai.id) continue
      for (const designId of Object.keys(fleet.ships)) {
        if (designId === 'transport') continue
        expect(ai.designs.some((design) => design.id === designId)).toBe(true)
      }
    }
  })
})
