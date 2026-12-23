import { BIOME_DEFS, BUILDING_BY_ID, HULL_BY_ID, SIZE_MAX_POP } from '../data'
import type { BuildingId } from '../data'
import { colonyById, empireById, factionBonuses, governorBonus, logLine, lowGPenalty, planetById, planetYield } from './query'
import { pushSummary } from './summary'
import { techEffects } from './techEffects'
import type { Colony, GameState, SliderKey, Sliders } from './types'

export const SLIDER_KEYS: SliderKey[] = ['ship', 'def', 'ind', 'eco', 'tech']

export function defaultSliders(): Sliders {
  return { ship: 20, def: 10, ind: 25, eco: 25, tech: 20 }
}

export function rebalanceSliders(current: Sliders, key: SliderKey, value: number): Sliders {
  const next = { ...current }
  const clamped = Math.max(0, Math.min(100, Math.round(value)))
  const others = SLIDER_KEYS.filter((k) => k !== key)
  const remaining = 100 - clamped
  const otherSum = others.reduce((sum, k) => sum + current[k], 0)
  next[key] = clamped
  if (otherSum <= 0) {
    const share = Math.floor(remaining / others.length)
    let leftover = remaining - share * others.length
    for (const k of others) {
      next[k] = share + (leftover > 0 ? 1 : 0)
      leftover -= 1
    }
  } else {
    let allocated = 0
    others.forEach((k, i) => {
      if (i === others.length - 1) next[k] = remaining - allocated
      else {
        next[k] = Math.round((current[k] / otherSum) * remaining)
        allocated += next[k]
      }
    })
  }
  const total = SLIDER_KEYS.reduce((sum, k) => sum + next[k], 0)
  next.eco += 100 - total
  return next
}

export function setSlider(state: GameState, colonyId: string, key: SliderKey, value: number) {
  const colony = colonyById(state, colonyId)
  if (colony.empireId !== state.playerEmpireId) return
  colony.sliders = rebalanceSliders(colony.sliders, key, value)
}

export function canBuild(state: GameState, colony: Colony, buildingId: BuildingId): string | null {
  const empire = empireById(state, colony.empireId)
  const def = BUILDING_BY_ID[buildingId]
  if (def.unique && colony.buildings.includes(buildingId)) return 'Already built'
  if (buildingId === 'factory' && !empire.techs.includes('engineering')) return 'Requires Engineering'
  if (buildingId === 'robotic' && !empire.techs.includes('roboticWorks')) return 'Requires Robotic Works'
  if (buildingId === 'lab' && !empire.techs.includes('researchNet')) return 'Requires Research Network'
  if (buildingId === 'missile' && !empire.techs.includes('missiles')) return 'Requires Missile Rack'
  if (buildingId === 'hydroponic' && !empire.techs.includes('hydroponics')) return 'Requires Hydroponics'
  if (buildingId === 'starbase' && !empire.techs.includes('reinforcedHull')) return 'Requires Reinforced Hull'
  if (buildingId === 'planetaryShield' && !empire.techs.includes('planetaryBarrier')) return 'Requires Planetary Barrier'
  return null
}

export function queueBuilding(state: GameState, colonyId: string, buildingId: BuildingId) {
  const colony = colonyById(state, colonyId)
  if (colony.empireId !== state.playerEmpireId) return
  const reason = canBuild(state, colony, buildingId)
  if (reason) return
  colony.queue.push({ kind: 'building', id: buildingId, remaining: BUILDING_BY_ID[buildingId].cost })
}

export function cancelQueue(state: GameState, colonyId: string, index: number) {
  const colony = colonyById(state, colonyId)
  if (colony.empireId !== state.playerEmpireId) return
  colony.queue.splice(index, 1)
}

export function colonyBuildRate(state: GameState, colony: Colony) {
  const out = colonyOutput(state, colony)
  return out.industry * ((colony.sliders.ship + colony.sliders.def) / 100)
}

export function queueTurnsLeft(state: GameState, colony: Colony, index = 0): number {
  const item = colony.queue[index]
  if (!item) return 0
  const rate = colonyBuildRate(state, colony)
  if (rate <= 0.05) return 99
  let remaining = item.remaining
  if (index === 0) remaining = Math.max(0, remaining - colony.storedProd)
  return Math.max(1, Math.ceil(remaining / rate))
}

export function rushCost(colony: Colony): number {
  const item = colony.queue[0]
  if (!item) return 0
  return Math.max(4, Math.ceil(item.remaining * 2))
}

export function rushBuild(state: GameState, colonyId: string) {
  const colony = colonyById(state, colonyId)
  if (colony.empireId !== state.playerEmpireId) return
  const item = colony.queue[0]
  if (!item) return
  const empire = empireById(state, colony.empireId)
  const cost = rushCost(colony)
  if (empire.treasury < cost) return
  empire.treasury -= cost
  colony.queue.shift()
  completeItem(state, colony, item)
}

export function colonyOutput(state: GameState, colony: Colony) {
  const planet = planetById(state, colony.planetId)
  const empire = empireById(state, colony.empireId)
  const bonus = factionBonuses(empire)
  const fx = techEffects(empire)
  const gov = governorBonus(state, colony)
  const { biome, special } = planetYield(planet)
  const labs = colony.buildings.filter((b) => b === 'lab').length
  const farms = colony.buildings.filter((b) => b === 'hydroponic').length
  const factories =
    colony.factories +
    colony.buildings.filter((b) => b === 'factory').length +
    colony.buildings.filter((b) => b === 'robotic').length * 2
  const pop = Math.max(1, colony.pop)
  const plague = colony.plagueTurns > 0 ? 0.7 : 1
  const g = lowGPenalty(empire, planet)
  const industry = pop * (1 + factories * 0.35) * special.industry * bonus.industry * fx.industry * (1 + gov.industry) * plague * g
  const research = pop * (0.4 + labs * 0.35) * special.research * bonus.research * fx.research * (1 + gov.research)
  const food = pop * biome.food * bonus.food + farms * 2
  const credits = 2 + pop * 0.4 + special.credits
  return { industry, research, food, credits, factories }
}

export function tickColony(state: GameState, colony: Colony) {
  const planet = planetById(state, colony.planetId)
  const empire = empireById(state, colony.empireId)
  const bonus = factionBonuses(empire)
  const fx = techEffects(empire)
  const out = colonyOutput(state, colony)
  const shipPts = out.industry * (colony.sliders.ship / 100)
  const defPts = out.industry * (colony.sliders.def / 100)
  const indPts = out.industry * (colony.sliders.ind / 100)
  const ecoPts = out.industry * (colony.sliders.eco / 100)
  const techPts = out.research * (colony.sliders.tech / 100)

  colony.factories += indPts / 80
  colony.food += out.food + ecoPts * 0.15
  empire.treasury += out.credits
  empire.research += techPts

  const gov = governorBonus(state, colony)
  const growth =
    (0.12 + colony.food / Math.max(8, colony.maxPop * 6)) * bonus.growth * fx.growth * (1 + gov.growth) * lowGPenalty(empire, planet)
  if (colony.pop < colony.maxPop) colony.pop = Math.min(colony.maxPop, colony.pop + growth)
  colony.food = Math.max(0, colony.food - colony.pop * 0.4)

  const sub = empire.traitIds?.includes('subterranean') ? 1.2 : 1
  colony.maxPop = Math.round(
    SIZE_MAX_POP[planet.size] * (0.6 + planetYield(planet).biome.habitability * 0.4) * fx.maxPop * sub,
  )

  let prod = shipPts + defPts + colony.storedProd
  colony.storedProd = 0
  while (colony.queue.length > 0 && prod > 0) {
    const item = colony.queue[0]
    if (!item) break
    const spend = Math.min(prod, item.remaining)
    item.remaining -= spend
    prod -= spend
    if (item.remaining <= 0.01) {
      colony.queue.shift()
      completeItem(state, colony, item)
    }
  }
  colony.storedProd = prod
}

export function terraformColony(state: GameState, colonyId: string) {
  const colony = colonyById(state, colonyId)
  if (colony.empireId !== state.playerEmpireId) return
  const empire = empireById(state, colony.empireId)
  if (!empire.techs.includes('terraforming')) return
  const planet = planetById(state, colony.planetId)
  const next = BIOME_DEFS[planet.biome].terraformTo
  if (!next) return
  if (empire.treasury < 25) return
  empire.treasury -= 25
  planet.biome = next
  colony.maxPop = Math.round(SIZE_MAX_POP[planet.size] * (0.6 + BIOME_DEFS[next].habitability * 0.4) * techEffects(empire).maxPop)
  logLine(state, `${planet.name} terraformed to ${BIOME_DEFS[next].name}.`)
}

function completeItem(
  state: GameState,
  colony: Colony,
  item: Colony['queue'][number],
) {
  if (item.kind === 'building') {
    if (!colony.buildings.includes(item.id) || !BUILDING_BY_ID[item.id].unique) {
      colony.buildings.push(item.id)
    }
    if (item.id === 'factory') colony.factories += 1
    if (item.id === 'robotic') colony.factories += 2
    logLine(state, `${empireById(state, colony.empireId).name} completed ${BUILDING_BY_ID[item.id].name} at ${starName(state, colony.starId)}.`)
    if (colony.empireId === state.playerEmpireId) {
      pushSummary(state, 'build', `${BUILDING_BY_ID[item.id].name} completed on ${planetById(state, colony.planetId).name}`, {
        starId: colony.starId,
        planetId: colony.planetId,
        colonyId: colony.id,
        open: 'surface',
      })
    }
    return
  }
  spawnShip(state, colony, item.designId)
}

function starName(state: GameState, starId: string) {
  return state.stars.find((s) => s.id === starId)?.name ?? starId
}

function spawnShip(state: GameState, colony: Colony, designId: string) {
  const empire = empireById(state, colony.empireId)
  const design = empire.designs.find((d) => d.id === designId)
  if (!design) return
  let fleet = state.fleets.find((f) => f.empireId === empire.id && f.starId === colony.starId && f.eta <= 0)
  if (!fleet) {
    fleet = {
      id: `flt-${state.nextId++}`,
      name: `${empire.name} Fleet`,
      empireId: empire.id,
      starId: colony.starId,
      destStarId: null,
      x: state.stars.find((s) => s.id === colony.starId)?.x ?? 0,
      y: state.stars.find((s) => s.id === colony.starId)?.y ?? 0,
      eta: 0,
      admiralId: null,
      ships: [],
    }
    state.fleets.push(fleet)
  }
  const hull = HULL_BY_ID[design.hullId]
  const hp = hull.hp + techEffects(empire).armor
  fleet.ships.push({
    id: `shp-${state.nextId++}`,
    designId,
    hullId: design.hullId,
    hp,
    maxHp: hp,
    unitKind: 'ship',
  })
  logLine(state, `${empire.name} launched a ${design.name} at ${starName(state, colony.starId)}.`)
  if (colony.empireId === state.playerEmpireId) {
    pushSummary(state, 'ship', `${design.name} launched at ${starName(state, colony.starId)}`, {
      starId: colony.starId,
      planetId: colony.planetId,
      colonyId: colony.id,
      fleetId: fleet.id,
      open: 'fleets',
    })
  }
}
