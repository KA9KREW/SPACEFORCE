import {
  colonyAt,
  factoryCost,
  playerEmpire,
  type GameState,
  type SliderId,
} from '../sim'

export function previewColonySlider(state: GameState, starId: string, slider: SliderId, budget: number): string {
  const colony = colonyAt(state, starId)!
  const spend = (colony.sliders[slider] / 100) * budget
  if (slider === 'ship') {
    const design = playerEmpire(state).designs.find((item) => item.id === colony.buildDesignId)
    if (!design) return '—'
    const left = Math.max(0, design.cost - colony.shipProgress)
    const turns = spend > 0 ? Math.ceil(left / spend) : '∞'
    return `${turns}t`
  }
  if (slider === 'def') return `${Math.floor(spend / 100)}b`
  if (slider === 'ind') return `${Math.floor(spend / Math.max(1, factoryCost(playerEmpire(state))))}f`
  if (slider === 'eco') return 'clean'
  return `${Math.floor(spend)} RP`
}
