import { MISSILE_BASE_COST } from '../data'
import {
  cleanupCost,
  colonyNet,
  defOutput,
  difficultyBonus,
  ecoNeeded,
  empireById,
  factoryCost,
  growthRate,
  habitableMaxPop,
  industryOutput,
  maxFactories,
  popPurchaseCost,
  productionBudget,
  raceOf,
  shipOutput,
  starById,
  wasteGenerated,
} from './query'
import { orderFleet } from './fleet'
import { planetaryShieldClass, planetaryShieldCost, terraformBonus } from './techEffects'
import type { Colony, Empire, GameState, SliderId } from './types'
import { SLIDER_IDS } from './types'

export function defaultSliders(): Record<SliderId, number> {
  return { ship: 0, def: 0, ind: 60, eco: 20, tech: 20 }
}

export function defaultLocks(): Record<SliderId, boolean> {
  return { ship: false, def: false, ind: false, eco: false, tech: false }
}

export function rebalanceSliders(colony: Colony, slider: SliderId, value: number): void {
  const next = Math.max(0, Math.min(100, Math.round(value)))
  const locked = SLIDER_IDS.filter((id) => colony.locks[id] && id !== slider)
  const lockedSum = locked.reduce((sum, id) => sum + colony.sliders[id], 0)
  const room = Math.max(0, 100 - lockedSum)
  const applied = Math.min(next, room)
  colony.sliders[slider] = applied
  const others = SLIDER_IDS.filter((id) => id !== slider && !colony.locks[id])
  const remain = room - applied
  if (others.length === 0) {
    colony.sliders[slider] = room
    return
  }
  const current = others.reduce((sum, id) => sum + colony.sliders[id], 0)
  if (current <= 0) {
    const each = Math.floor(remain / others.length)
    let leftover = remain - each * others.length
    for (const id of others) {
      colony.sliders[id] = each + (leftover > 0 ? 1 : 0)
      leftover -= leftover > 0 ? 1 : 0
    }
    return
  }
  let assigned = 0
  others.forEach((id, index) => {
    if (index === others.length - 1) {
      colony.sliders[id] = remain - assigned
    } else {
      const share = Math.round((colony.sliders[id] / current) * remain)
      colony.sliders[id] = share
      assigned += share
    }
  })
}

export function sliderSum(colony: Colony): number {
  return SLIDER_IDS.reduce((sum, id) => sum + colony.sliders[id], 0)
}

function ensureClean(colony: Colony, needed: number, production: number): void {
  if (production <= 0) return
  const ecoSpend = (colony.sliders.eco / 100) * production
  if (ecoSpend + 0.01 >= needed) return
  const target = Math.min(100, Math.ceil((needed / production) * 100))
  rebalanceSliders(colony, 'eco', target)
}

/** MOO1 snaps Eco up to the cleanup minimum unless the Eco bar is locked. */
export function autoReserveEco(state: GameState, colony: Colony): void {
  if (colony.locks.eco) return
  const empire = empireById(state, colony.ownerId)
  if (!empire) return
  const production = productionBudget(state, colony) * difficultyBonus(state, empire)
  ensureClean(colony, ecoNeeded(colony, empire), production)
}

export function resolveColony(state: GameState, colony: Colony, events: string[]): void {
  const empire = empireById(state, colony.ownerId)
  const star = starById(state, colony.starId)
  if (!empire || !star?.planet) return
  if (colony.rebels >= Math.ceil(colony.pop * 0.5) && colony.rebels > 0) {
    events.push(`${colony.name} is in revolt and produces nothing.`)
    colony.lastGrowth = 0
    return
  }
  if (colony.plague > 0) {
    const lost = Math.max(1, Math.floor(colony.pop * (0.05 + (colony.plague % 6) * 0.01)))
    colony.pop = Math.max(1, colony.pop - lost)
    colony.plague -= 1
    events.push(`Plague on ${colony.name} killed ${lost} million.`)
  }
  const planet = star.planet
  const bonus = difficultyBonus(state, empire)
  const net = colonyNet(state, colony) * bonus
  const extra = Math.min(colony.reserve, net)
  colony.reserve -= extra
  const production = net + extra
  const needed = ecoNeeded(colony, empire)
  if (!colony.locks.eco) ensureClean(colony, needed, production)

  const ecoSpend = (colony.sliders.eco / 100) * production
  const generated = wasteGenerated(colony, empire)
  const cleanup = cleanupCost(empire)
  const cleaned = cleanup <= 0 ? generated + colony.waste : Math.min(generated + colony.waste, ecoSpend / cleanup)
  colony.waste = Math.max(0, colony.waste + generated - cleaned)
  const habitat = habitableMaxPop(colony, star, empire)
  if (colony.waste > 0 && !raceOf(empire).ignoreWaste && colony.pop > habitat) {
    const lost = colony.pop - habitat
    colony.pop = habitat
    events.push(`Pollution on ${colony.name} killed ${lost} million.`)
  }

  const cleanupSpend = cleanup <= 0 ? 0 : Math.min(ecoSpend, needed)
  let ecoLeft = Math.max(0, ecoSpend - cleanupSpend)
  const growth = growthRate(colony, star, empire)
  const grown = colony.pop * growth
  colony.popFrac += grown
  let gained = Math.floor(colony.popFrac)
  colony.popFrac -= gained
  const buyCost = popPurchaseCost(empire)
  const buyCap = Math.floor(colony.pop * 0.25)
  let bought = 0
  while (ecoLeft >= buyCost && bought < buyCap && colony.pop + gained + bought < habitat) {
    ecoLeft -= buyCost
    bought += 1
  }
  colony.pop = Math.min(habitat, colony.pop + gained + bought)
  colony.lastGrowth = gained + bought
  ecoLeft = applyTerraform(state, colony, empire, ecoLeft)
  if (ecoLeft > 0) empire.treasury += ecoLeft * 0.5

  const ind = industryOutput(state, colony, production)
  const cost = factoryCost(empire)
  const cap = maxFactories(colony, star, empire)
  colony.factoryProgress = (colony.factoryProgress ?? 0) + ind
  if (colony.factories < cap && cost > 0) {
    while (colony.factories < cap && colony.factoryProgress >= cost) {
      colony.factoryProgress -= cost
      colony.factories += 1
    }
    if (colony.factories >= cap && colony.factoryProgress > 0) {
      empire.treasury += colony.factoryProgress * 0.5
      colony.factoryProgress = 0
    }
  } else {
    empire.treasury += colony.factoryProgress * 0.5
    colony.factoryProgress = 0
  }

  let defLeft = defOutput(state, colony, production)
  const shieldClass = planetaryShieldClass(empire)
  const shieldCost = planetaryShieldCost(empire)
  if (shieldClass > colony.planetShield && shieldCost > 0 && defLeft > 0) {
    colony.shieldPaid = (colony.shieldPaid ?? 0) + defLeft
    defLeft = 0
    if (colony.shieldPaid >= shieldCost) {
      defLeft = colony.shieldPaid - shieldCost
      colony.planetShield = shieldClass
      colony.shieldPaid = 0
    }
  }
  colony.baseProgress = (colony.baseProgress ?? 0) + defLeft
  const baseCost = MISSILE_BASE_COST
  if (baseCost > 0) {
    while (colony.baseProgress >= baseCost) {
      colony.baseProgress -= baseCost
      colony.bases += 1
    }
  }

  const shipSpend = shipOutput(state, colony, production)
  const design = empire.designs.find((item) => item.id === colony.buildDesignId) ?? empire.designs[0]
  if (design && shipSpend > 0) {
    colony.shipProgress += shipSpend
    while (colony.shipProgress >= design.cost) {
      colony.shipProgress -= design.cost
      spawnShip(state, colony, design.id)
      events.push(`${colony.name} completed a ${design.name}.`)
    }
  }

  empire.tech.pending += (colony.sliders.tech / 100) * production * raceOf(empire).research * (planet.special === 'artifacts' ? 2 : 1) * bonus
}

function applyTerraform(state: GameState, colony: Colony, empire: Empire, ecoLeft: number): number {
  const star = starById(state, colony.starId)
  if (!star?.planet) return ecoLeft
  const { plus, cost } = terraformBonus(empire)
  const cap = Math.min(300, star.planet.baseMaxPop + plus)
  let left = ecoLeft
  while (plus > 0 && left >= cost && star.planet.maxPop < cap && colony.pop >= star.planet.maxPop) {
    left -= cost
    star.planet.maxPop += 1
  }
  return left
}

function spawnShip(state: GameState, colony: Colony, designId: string): void {
  let fleet = state.fleets.find((item) => item.ownerId === colony.ownerId && item.starId === colony.starId && !item.destStarId)
  if (!fleet) {
    const star = starById(state, colony.starId)!
    fleet = {
      id: `fleet-${state.fleets.length + 1}-${state.turn}`,
      ownerId: colony.ownerId,
      starId: colony.starId,
      destStarId: null,
      fromStarId: null,
      x: star.x,
      y: star.y,
      ships: {},
      remaining: 0,
      speed: 1,
      arrived: false,
    }
    state.fleets.push(fleet)
  }
  fleet.ships[designId] = (fleet.ships[designId] ?? 0) + 1
  if (colony.relocStarId && colony.relocStarId !== colony.starId) {
    orderFleet(state, fleet.id, colony.relocStarId, { [designId]: 1 })
  }
}

export function foundColony(state: Pick<GameState, 'stars' | 'colonies'>, starId: string, ownerId: string, name: string): Colony {
  const star = state.stars.find((item) => item.id === starId)
  const colony: Colony = {
    starId,
    ownerId,
    name,
    pop: 2,
    popFrac: 0,
    factories: 0,
    waste: 0,
    bases: 0,
    planetShield: 0,
    shieldPaid: 0,
    baseProgress: 0,
    factoryProgress: 0,
    sliders: defaultSliders(),
    locks: defaultLocks(),
    buildDesignId: 'colony',
    shipProgress: 0,
    relocStarId: null,
    reserve: 0,
    lastGrowth: 0,
    justColonized: true,
    rebels: 0,
    plague: 0,
  }
  state.colonies.push(colony)
  void star
  return colony
}
