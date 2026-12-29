import { ENVIRONMENT_DEFS, MISSILE_BASE_COST } from '../data'
import {
  baseUpgradeDue,
  colonyAt,
  defOutput,
  ecoNeeded,
  factoryCost,
  factoryRefitDue,
  fittedControls,
  habitableMaxPop,
  industryOutput,
  maxFactories,
  playerEmpire,
  popPurchaseCost,
  researchOutput,
  shipOutput,
  starById,
  planetaryShieldClass,
  planetaryShieldCost,
  terraformBonus,
  knows,
  type GameState,
  type SliderId,
} from '../sim'

export type ColonySliderReadout = {
  text: string
  alert: boolean
}

function formatRate(value: number): string {
  const rounded = Math.round(value * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
}

export function previewColonyReadout(state: GameState, starId: string, slider: SliderId, budget: number): ColonySliderReadout {
  const colony = colonyAt(state, starId)!
  const empire = playerEmpire(state)
  const star = starById(state, starId)
  if (slider === 'ship') {
    const design = empire.designs.find((item) => item.id === colony.buildDesignId)
    const spend = shipOutput(state, colony, budget)
    if (!design || spend <= 0) return { text: 'none', alert: false }
    const perTurn = spend / Math.max(1, design.cost)
    if (perTurn >= 1) return { text: `${formatRate(perTurn)}/t`, alert: false }
    const left = Math.max(0, design.cost - colony.shipProgress)
    return { text: `${(left / spend).toFixed(1)} t`, alert: false }
  }
  if (slider === 'def') {
    if (baseUpgradeDue(colony, empire) > 0) return { text: 'UPGRD', alert: false }
    const shieldClass = planetaryShieldClass(empire)
    const shieldCost = planetaryShieldCost(empire)
    if (shieldClass > colony.planetShield && shieldCost > 0) return { text: 'SHIELD', alert: false }
    const spend = defOutput(state, colony, budget)
    if (spend <= 0) return { text: 'none', alert: false }
    return { text: `${formatRate(spend / MISSILE_BASE_COST)}/t`, alert: false }
  }
  if (slider === 'ind') {
    if (!star?.planet) return { text: 'none', alert: false }
    if (factoryRefitDue(colony, empire) > 0) return { text: 'REFIT', alert: false }
    if (colony.factories >= maxFactories(colony, star, empire)) return { text: 'RESERV', alert: false }
    const spend = industryOutput(state, colony, budget)
    if (colony.factories >= colony.pop * fittedControls(colony, empire)) return { text: 'MAX', alert: false }
    if (spend <= 0) return { text: 'none', alert: false }
    return { text: `${formatRate(spend / Math.max(1, factoryCost(empire, fittedControls(colony, empire))))}f`, alert: false }
  }
  if (slider === 'eco') {
    const spend = (colony.sliders.eco / 100) * budget
    const needed = ecoNeeded(colony, empire)
    if (needed > 0 && spend + 0.01 < needed) return { text: 'WASTE', alert: true }
    let left = Math.max(0, spend - needed)
    if (star?.planet) {
      const { plus, cost } = terraformBonus(empire)
      const cap = Math.min(300, star.planet.baseMaxPop + plus)
      if (plus > 0 && cost > 0 && star.planet.maxPop < cap && colony.pop >= star.planet.maxPop) {
        return { text: 'T-FORM', alert: false }
      }
      if (knows(empire, 'atmosphere') && ENVIRONMENT_DEFS[star.planet.environment].hostile) {
        return { text: 'ATMOS', alert: false }
      }
      if (!ENVIRONMENT_DEFS[star.planet.environment].hostile && !star.planet.fertile && !star.planet.gaia && knows(empire, 'soil')) {
        return { text: 'SOIL', alert: false }
      }
      if (!ENVIRONMENT_DEFS[star.planet.environment].hostile && !star.planet.gaia && knows(empire, 'gaia')) {
        return { text: 'SOIL', alert: false }
      }
    }
    const habitat = star ? habitableMaxPop(colony, star, empire) : colony.pop
    const buyCost = popPurchaseCost(empire)
    const buyCap = Math.floor(colony.pop * 0.25)
    let bought = 0
    while (left >= buyCost && bought < buyCap && colony.pop + bought < habitat) {
      left -= buyCost
      bought += 1
    }
    if (bought > 0) return { text: `+${bought} pop`, alert: false }
    return { text: 'CLEAN', alert: false }
  }
  return { text: `${Math.floor(researchOutput(state, colony, budget))} RP`, alert: false }
}

export function previewColonySlider(state: GameState, starId: string, slider: SliderId, budget: number): string {
  return previewColonyReadout(state, starId, slider, budget).text
}
