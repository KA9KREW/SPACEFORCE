export const WALK_DELAY_MS = 500
export const WALK_MS = 2200
export const FLAG_PLANT_MS = 700
export const NAME_BOX_DELAY_MS = 300

export function colonyNameBoxVisible(opts: { namingOnly?: boolean; flagSettled: boolean }): boolean {
  return Boolean(opts.namingOnly || opts.flagSettled)
}

export function shouldAutoFocusColonyName(touchDevice: boolean): boolean {
  return !touchDevice
}

export function explorerStepPx(viewportHeight: number): number {
  return Math.max(1, Math.min(2.2, viewportHeight * (1.5 / 390)))
}

export function explorerWalkPose(
  t: number,
  viewportHeight: number,
): { xPct: number; yPx: number; leanDeg: number; facing: 1 } {
  const u = Math.max(0, Math.min(1, t))
  const step = explorerStepPx(viewportHeight)
  const walking = u > 0 && u < 1
  return {
    xPct: 20 + 14 * u,
    yPx: walking ? Math.sin(u * Math.PI * 6) * step : 0,
    leanDeg: walking ? Math.sin(u * Math.PI * 6) * 1.2 : 0,
    facing: 1,
  }
}
