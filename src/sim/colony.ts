import { BIOME_DEFS, BUILDING_BY_ID, SIZE_MAX_POP, TECH_BY_ID } from '../data'
import type { BuildingId } from '../data'
import { biomeColonizable } from './events'
import { enqueueColonize } from './fleet'
import {
  colonyById,
  colonyFoodNeed,
  designStats,
  dist,
  empireById,
  factionBonuses,
  governorBonus,
  gravityPenalty,
  logLine,
  planetById,
  planetYield,
  starById,
} from './query'
import { pushSummary } from './summary'
import { techEffects } from './techEffects'
import type { Colony, GameState, QueueItem, SliderKey, Sliders } from './types'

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
  if (def.requiredTech && !empire.techs.includes(def.requiredTech)) {
    if (!(buildingId === 'gravityGenerator' && empire.techs.includes('terraforming'))) {
      return `Requires ${TECH_BY_ID[def.requiredTech]?.name ?? def.requiredTech}`
    }
  }
  if (buildingId === 'battlestation' && !colony.buildings.includes('starbase')) return 'Requires Star Base'
  if (buildingId === 'starFortress' && !colony.buildings.includes('battlestation')) return 'Requires Battle Station'
  if (buildingId === 'colonyBase') {
    const star = starById(state, colony.starId)
    const open = star.planets.some((planet) => {
      if (planet.colonyId || planet.kind !== 'world') return false
      return biomeColonizable(planet.biome, empire.techs)
    })
    if (!open) return 'No open world in this system'
  }
  return null
}

const DEFENSE_BUILDINGS = new Set<BuildingId>([
  'missile',
  'starbase',
  'battlestation',
  'starFortress',
  'planetaryShield',
  'marineBarracks',
])

export function queueBuilding(state: GameState, colonyId: string, buildingId: BuildingId, swap = false) {
  const colony = colonyById(state, colonyId)
  if (colony.empireId !== state.playerEmpireId) return
  const reason = canBuild(state, colony, buildingId)
  if (reason) return
  const item = { kind: 'building' as const, id: buildingId, remaining: BUILDING_BY_ID[buildingId].cost }
  if (swap && colony.queue[0]?.kind === 'building') {
    colony.queue[0] = item
    return
  }
  colony.queue.push(item)
}

export function swapQueue(state: GameState, colonyId: string, buildingId: BuildingId) {
  queueBuilding(state, colonyId, buildingId, true)
}

export function cancelQueue(state: GameState, colonyId: string, index: number) {
  const colony = colonyById(state, colonyId)
  if (colony.empireId !== state.playerEmpireId) return
  colony.queue.splice(index, 1)
}

export function colonyShipRate(state: GameState, colony: Colony) {
  const out = colonyOutput(state, colony)
  return out.industry * (colony.sliders.ship / 100)
}

export function colonyIndustryRate(state: GameState, colony: Colony) {
  const out = colonyOutput(state, colony)
  return out.industry * (colony.sliders.ind / 100)
}

export function colonyDefenseRate(state: GameState, colony: Colony) {
  const out = colonyOutput(state, colony)
  return out.industry * (colony.sliders.def / 100)
}

export function colonyBuildRate(state: GameState, colony: Colony, item = colony.queue[0]) {
  if (!item) return colonyIndustryRate(state, colony)
  if (item.kind === 'ship') return colonyShipRate(state, colony)
  const industry = colonyIndustryRate(state, colony)
  return DEFENSE_BUILDINGS.has(item.id) ? industry + colonyDefenseRate(state, colony) : industry
}

function firstQueueIndex(colony: Colony, kind: QueueItem['kind']) {
  return colony.queue.findIndex((item) => item.kind === kind)
}

function storedForQueueItem(colony: Colony, item: QueueItem, index: number) {
  if (item.kind === 'ship') {
    return index === firstQueueIndex(colony, 'ship') ? (colony.storedShipProd ?? 0) : 0
  }
  if (index !== firstQueueIndex(colony, 'building')) return 0
  const defense = DEFENSE_BUILDINGS.has(item.id)
  return (colony.storedBuildProd ?? colony.storedProd ?? 0) + (defense ? (colony.storedDefProd ?? 0) : 0)
}

export function queueTurnsLeft(state: GameState, colony: Colony, index = 0): number {
  const item = colony.queue[index]
  if (!item) return 0
  const rate = colonyBuildRate(state, colony, item)
  if (rate <= 0.05) return 99
  const remaining = Math.max(0, item.remaining - storedForQueueItem(colony, item, index))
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
  const g = gravityPenalty(empire, planet, colony)
  const pollution = Math.max(0, factories - 2) * 0.06
  const pollutionMul = colony.buildings.includes('pollutionProcessor') ? 1 - pollution * 0.5 : 1 - pollution
  const morale = colony.buildings.includes('holoSimulator') ? 1.12 : 1
  const industry = pop * (1 + factories * 0.35) * special.industry * bonus.industry * fx.industry * (1 + gov.industry) * plague * g * pollutionMul * morale
  const research = pop * (0.4 + labs * 0.35) * special.research * bonus.research * fx.research * (1 + gov.research) * (colony.buildings.includes('supercomputer') ? 1.35 : 1) * (colony.buildings.includes('holoSimulator') ? 1.08 : 1)
  const food = pop * biome.food * bonus.food + farms * 2
  const credits = (2 + pop * 0.4 + special.credits) * (colony.buildings.includes('spaceport') ? 1.5 : 1)
  const need = colonyFoodNeed(colony)
  return { industry, research, food, credits, factories, gravity: g, foodNeed: need, foodNet: food - need }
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
  empire.treasury += out.credits
  empire.research += techPts

  const produced = out.food + ecoPts * 0.15
  const need = colonyFoodNeed(colony)
  const net = produced - need
  colony.food = capColonyFood(colony, colony.food + net)

  const gov = governorBonus(state, colony)
  const fed = colony.food > 0 || net >= -0.05
  const growth = fed
    ? (0.12 + colony.food / Math.max(8, colony.maxPop * 6)) * bonus.growth * fx.growth * (1 + gov.growth) * gravityPenalty(empire, planet, colony) * (colony.buildings.includes('cloningCenter') ? 1.3 : 1)
    : 0
  if (colony.pop < colony.maxPop) colony.pop = Math.min(colony.maxPop, colony.pop + growth)

  const sub = empire.traitIds?.includes('subterranean') ? 1.2 : 1
  colony.maxPop = Math.round(
    SIZE_MAX_POP[planet.size] * (0.6 + planetYield(planet).biome.habitability * 0.4) * fx.maxPop * sub,
  )

  colony.storedShipProd = (colony.storedShipProd ?? 0) + shipPts
  colony.storedBuildProd = (colony.storedBuildProd ?? colony.storedProd ?? 0) + indPts
  colony.storedDefProd = (colony.storedDefProd ?? 0) + defPts
  advanceShipQueue(state, colony)
  advanceBuildingQueue(state, colony)
  colony.storedProd = (colony.storedShipProd ?? 0) + (colony.storedBuildProd ?? 0) + (colony.storedDefProd ?? 0)
}

function capColonyFood(colony: Colony, value: number) {
  const cap = colonyFoodNeed(colony) + 4
  return Math.max(0, Math.min(cap, value))
}

function advanceShipQueue(state: GameState, colony: Colony) {
  while (colony.queue.length > 0) {
    const index = colony.queue.findIndex((item) => item.kind === 'ship')
    if (index < 0) break
    const item = colony.queue[index]
    if (!item || item.kind !== 'ship') break
    if ((colony.storedShipProd ?? 0) <= 0) break
    const spend = Math.min(colony.storedShipProd ?? 0, item.remaining)
    item.remaining -= spend
    colony.storedShipProd = (colony.storedShipProd ?? 0) - spend
    if (item.remaining <= 0.01) {
      colony.queue.splice(index, 1)
      completeItem(state, colony, item)
    } else {
      break
    }
  }
}

function advanceBuildingQueue(state: GameState, colony: Colony) {
  while (colony.queue.length > 0) {
    const index = colony.queue.findIndex((item) => item.kind === 'building')
    if (index < 0) break
    const item = colony.queue[index]
    if (!item || item.kind !== 'building') break
    const defense = DEFENSE_BUILDINGS.has(item.id)
    const pool = (colony.storedBuildProd ?? 0) + (defense ? (colony.storedDefProd ?? 0) : 0)
    if (pool <= 0) break
    const spend = Math.min(pool, item.remaining)
    item.remaining -= spend
    const fromBuild = Math.min(colony.storedBuildProd ?? 0, spend)
    colony.storedBuildProd = (colony.storedBuildProd ?? 0) - fromBuild
    if (defense) colony.storedDefProd = (colony.storedDefProd ?? 0) - (spend - fromBuild)
    if (item.remaining <= 0.01) {
      colony.queue.splice(index, 1)
      completeItem(state, colony, item)
    } else {
      break
    }
  }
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
    if (item.id === 'freighterFleet') {
      const empire = empireById(state, colony.empireId)
      empire.freighters ??= { total: 5, inUse: 0 }
      empire.freighters.total += 5
    }
    if (item.id === 'colonyBase' && colony.empireId === state.playerEmpireId) {
      enqueueColonize(state, { starId: colony.starId, fleetId: null, source: 'base' })
    } else if (item.id === 'colonyBase') {
      autoLandColonyBase(state, colony)
    }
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

function autoLandColonyBase(state: GameState, colony: Colony) {
  const empire = empireById(state, colony.empireId)
  const star = starById(state, colony.starId)
  const target = star.planets.find((planet) => planet.kind === 'world' && !planet.colonyId && biomeColonizable(planet.biome, empire.techs))
  if (!target) return
  const colonyId = `col-${state.nextId++}`
  target.colonyId = colonyId
  state.outposts = (state.outposts ?? []).filter((o) => o.planetId !== target.id)
  state.colonies.push({
    id: colonyId,
    planetId: target.id,
    starId: target.starId,
    empireId: empire.id,
    pop: 2,
    maxPop: target.maxPop,
    factories: 1,
    sliders: { ship: 15, def: 10, ind: 30, eco: 25, tech: 20 },
    buildings: [],
    queue: [],
    storedProd: 0,
    storedShipProd: 0,
    storedBuildProd: 0,
    storedDefProd: 0,
    food: 4,
    plagueTurns: 0,
    governorId: null,
    foodImport: 0,
    foodExport: 0,
  })
  logLine(state, `${empire.name} founded a colony on ${target.name} from a Colony Base.`)
}

export function tickFreighters(state: GameState) {
  state.colonistTransits ??= []
  for (const transit of state.colonistTransits) transit.eta -= 1
  const arrived = state.colonistTransits.filter((t) => t.eta <= 0)
  state.colonistTransits = state.colonistTransits.filter((t) => t.eta > 0)
  for (const transit of arrived) {
    const dest = state.colonies.find((c) => c.id === transit.toColonyId)
    if (dest) dest.pop = Math.min(dest.maxPop, dest.pop + transit.pop)
    const empire = state.empires.find((e) => e.id === transit.empireId)
    if (empire?.freighters) empire.freighters.inUse = Math.max(0, empire.freighters.inUse - transit.freighters)
    logLine(state, `Colonists arrived at ${dest ? planetById(state, dest.planetId).name : 'a colony'}.`)
  }

  for (const empire of state.empires) {
    empire.freighters ??= { total: 5, inUse: 0 }
    const reserved = state.colonistTransits.filter((t) => t.empireId === empire.id).reduce((sum, t) => sum + t.freighters, 0)
    empire.freighters.inUse = reserved
    const colonies = state.colonies.filter((c) => c.empireId === empire.id)
    for (const colony of colonies) {
      colony.foodImport = 0
      colony.foodExport = 0
    }
    const surplus = colonies
      .map((colony) => ({ colony, net: colonyOutput(state, colony).food - colonyFoodNeed(colony) }))
      .filter((row) => row.net > 0.05)
      .sort((a, b) => b.net - a.net)
    const deficit = colonies
      .map((colony) => ({ colony, net: colonyOutput(state, colony).food - colonyFoodNeed(colony) }))
      .filter((row) => row.net < -0.05)
      .sort((a, b) => a.net - b.net)
    let free = Math.max(0, empire.freighters.total - empire.freighters.inUse)
    for (const need of deficit) {
      let remaining = -need.net
      for (const give of surplus) {
        if (remaining <= 0.05 || give.net <= 0.05 || free <= 0) break
        const ship = Math.min(remaining, give.net, free)
        give.net -= ship
        remaining -= ship
        free -= Math.ceil(ship)
        give.colony.foodExport += ship
        need.colony.foodImport += ship
        give.colony.food = capColonyFood(give.colony, give.colony.food - ship)
        need.colony.food = capColonyFood(need.colony, need.colony.food + ship)
      }
    }
    empire.freighters.inUse = reserved + Math.max(0, empire.freighters.total - reserved - free)
  }
}

export function sendColonist(state: GameState, fromColonyId: string, toColonyId: string) {
  const from = colonyById(state, fromColonyId)
  const to = colonyById(state, toColonyId)
  if (from.empireId !== state.playerEmpireId || to.empireId !== state.playerEmpireId) return
  if (from.id === to.id) return
  if (from.pop < 2) {
    logLine(state, `${planetById(state, from.planetId).name} needs at least 2 population to send a colonist.`)
    return
  }
  if (to.pop >= to.maxPop) {
    logLine(state, `${planetById(state, to.planetId).name} is already at max population.`)
    return
  }
  const empire = empireById(state, from.empireId)
  empire.freighters ??= { total: 5, inUse: 0 }
  if (empire.freighters.total - empire.freighters.inUse < 1) {
    logLine(state, 'No free freighters for colonist transport.')
    return
  }
  const fromStar = starById(state, from.starId)
  const toStar = starById(state, to.starId)
  const distance = dist(fromStar, toStar)
  const eta = distance < 18 ? 2 : distance < 36 ? 3 : 4
  from.pop -= 1
  empire.freighters.inUse += 1
  state.colonistTransits ??= []
  state.colonistTransits.push({
    id: `trn-${state.nextId++}`,
    empireId: empire.id,
    fromColonyId: from.id,
    toColonyId: to.id,
    pop: 1,
    eta,
    freighters: 1,
  })
  logLine(state, `Colonist underway from ${planetById(state, from.planetId).name} to ${planetById(state, to.planetId).name} (${eta}t).`)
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
  const hp = Math.round(designStats(design, empire).hp)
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
