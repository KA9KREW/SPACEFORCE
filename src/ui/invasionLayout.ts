export const TROOPS_PER_ROW = 15
export const COMBAT_PAUSE_MS = 1000
export const COMBAT_BUDGET_MS = 8000

export function troopRowCount(startCount: number): number {
  return Math.max(1, Math.ceil(Math.max(0, startCount) / TROOPS_PER_ROW))
}

export function invasionRoundMs(roundCount: number): number {
  if (roundCount <= 0) return 100
  const fitted = Math.floor((COMBAT_BUDGET_MS - COMBAT_PAUSE_MS) / roundCount)
  return Math.max(20, Math.min(120, fitted))
}

export type TroopSlot = { x: number; y: number; w: number; h: number; facing: 1 | -1 }

export function troopSlot(
  index: number,
  startCount: number,
  side: 'attacker' | 'defender',
  width: number,
  height: number,
): TroopSlot {
  const rows = troopRowCount(startCount)
  const col = index % TROOPS_PER_ROW
  const row = Math.floor(index / TROOPS_PER_ROW)
  const compact = height < 420
  const h = compact ? Math.max(12, Math.min(16, height * 0.038)) : Math.max(16, Math.min(22, height * 0.028))
  const w = h * 0.78
  const xGap = w * 0.78
  const yGap = Math.max(h * 0.62, compact ? 8 : 11)
  const oddDrop = col % 2 === 1 ? 2 : 0
  const rowShift = (row & 1) * (xGap * 0.42)
  const blockH = rows * yGap
  if (side === 'attacker') {
    const x0 = width * (compact ? 0.07 : 0.08)
    const y0 = height * (compact ? 0.5 : 0.52) - blockH * 0.15
    return { x: x0 + col * xGap + rowShift, y: y0 + row * yGap + oddDrop, w, h, facing: 1 }
  }
  const x0 = width * (compact ? 0.93 : 0.92)
  const y0 = height * (compact ? 0.46 : 0.48) - blockH * 0.2
  return { x: x0 - col * xGap - rowShift, y: y0 + row * yGap + oddDrop, w, h, facing: -1 }
}

export function invasionCaptionLines(opts: {
  rebellion?: boolean
  landed: number
  sent: number
  attackerRace: string
  defenderRace: string
}): [string, string] | [string] {
  if (opts.rebellion) return [`${opts.landed} transports land to reclaim the colony`]
  return [
    `${opts.landed} out of ${opts.sent} ${opts.attackerRace} transports`,
    `penetrate ${opts.defenderRace} defenses`,
  ]
}

export function invasionResultLines(opts: {
  captured: boolean
  rebellion?: boolean
  winnerRacePlural: string
  planet: string
  factories: number
  salvage: string[]
  playerCaptured: boolean
}): string[] {
  const lines: string[] = []
  if (opts.rebellion) {
    lines.push(opts.captured ? `Imperial Troops Recapture ${opts.planet}` : `Rebel Troops Hold ${opts.planet}`)
  } else if (opts.captured) {
    lines.push(`${opts.winnerRacePlural} Capture ${opts.planet}`)
  } else {
    lines.push(`${opts.winnerRacePlural} Successfully Defend ${opts.planet}`)
  }
  if (opts.captured && !opts.rebellion && opts.factories > 0) {
    lines.push(`${opts.factories} factories captured`)
  }
  if (opts.playerCaptured && opts.salvage.length > 0) {
    lines.push('technology stolen')
    lines.push(...opts.salvage)
  }
  return lines
}
