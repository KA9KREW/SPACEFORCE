import { describe, expect, it } from 'vitest'
import { colonyNameBoxVisible, explorerWalkPose, shouldAutoFocusColonyName } from '../colonyLandingUi'

describe('colony landing naming UI', () => {
  it('shows the naming box only after the flag plant settles', () => {
    expect(colonyNameBoxVisible({ flagSettled: false })).toBe(false)
    expect(colonyNameBoxVisible({ flagSettled: true })).toBe(true)
    expect(colonyNameBoxVisible({ namingOnly: true, flagSettled: false })).toBe(true)
  })

  it('does not auto-focus the name field on touch devices', () => {
    expect(shouldAutoFocusColonyName(true)).toBe(false)
    expect(shouldAutoFocusColonyName(false)).toBe(true)
  })

  it('marches the explorer right from the ship with a grounded step', () => {
    const start = explorerWalkPose(0, 390)
    const mid = explorerWalkPose(0.5, 390)
    const end = explorerWalkPose(1, 390)
    expect(start.facing).toBe(1)
    expect(end.xPct).toBeGreaterThan(start.xPct)
    expect(Math.abs(mid.yPx)).toBeLessThanOrEqual(2.2)
    expect(end.yPx).toBe(0)
  })
})
