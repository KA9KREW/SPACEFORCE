import { describe, expect, it } from 'vitest'
import {
  invasionCaptionLines,
  invasionResultLines,
  invasionRoundMs,
  troopRowCount,
  troopSlot,
} from '../invasionLayout'

describe('invasion layout', () => {
  it('fixes row count from the starting troop total', () => {
    expect(troopRowCount(1)).toBe(1)
    expect(troopRowCount(15)).toBe(1)
    expect(troopRowCount(16)).toBe(2)
    expect(troopRowCount(40)).toBe(3)
    expect(troopRowCount(63)).toBe(5)
  })

  it('staggers odd columns and keeps later rows from jumping when troops die', () => {
    const even = troopSlot(0, 40, 'attacker', 844, 390)
    const odd = troopSlot(1, 40, 'attacker', 844, 390)
    const later = troopSlot(15, 40, 'attacker', 844, 390)
    expect(odd.y).toBe(even.y + 2)
    expect(later.y).toBeGreaterThan(even.y)
    expect(troopSlot(0, 40, 'attacker', 844, 390).y).toBe(even.y)
  })

  it('faces attackers right and defenders left', () => {
    expect(troopSlot(0, 20, 'attacker', 844, 390).facing).toBe(1)
    expect(troopSlot(0, 20, 'defender', 844, 390).facing).toBe(-1)
    expect(troopSlot(0, 20, 'attacker', 844, 390).x).toBeLessThan(troopSlot(0, 20, 'defender', 844, 390).x)
  })

  it('paces rounds between about 80 and 120 ms and stays under 8 s for big fights', () => {
    expect(invasionRoundMs(10)).toBeGreaterThanOrEqual(80)
    expect(invasionRoundMs(10)).toBeLessThanOrEqual(120)
    expect(1000 + 90 * invasionRoundMs(90)).toBeLessThanOrEqual(8000)
  })

  it('builds MOO1 captions and result lines', () => {
    expect(invasionCaptionLines({ landed: 37, sent: 37, attackerRace: 'Lumen', defenderRace: 'Lithari' })).toEqual([
      '37 out of 37 Lumen transports',
      'penetrate Lithari defenses',
    ])
    expect(invasionCaptionLines({ rebellion: true, landed: 12, sent: 12, attackerRace: 'Terran', defenderRace: 'Terran' })).toEqual([
      '12 transports land to reclaim the colony',
    ])
    expect(invasionResultLines({
      captured: true,
      winnerRacePlural: 'Lumens',
      planet: 'Kronos',
      factories: 24,
      salvage: ['Hand Lasers'],
      playerCaptured: true,
    })).toEqual(['Lumens Capture Kronos', '24 factories captured', 'technology stolen', 'Hand Lasers'])
    expect(invasionResultLines({
      captured: false,
      winnerRacePlural: 'Litharis',
      planet: 'Sinius',
      factories: 10,
      salvage: [],
      playerCaptured: false,
    })).toEqual(['Litharis Successfully Defend Sinius'])
  })
})
