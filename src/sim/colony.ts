import { BUILDING_BY_ID, SIZE_MAX_POP, TECH_BY_ID } from '../data'
import type { BuildingId } from '../data'
import { empireMods } from './bonuses'
import { colonyById, designStats, empireById, factionBonuses, logLine, planetById, planetYield } from './query'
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
  if (def.requiredTech && !empire.techs.includes(def.requiredTech)) {
    return `Requires ${TECH_BY_ID[def.requiredTech]?.name ?? def.requiredTech}`
  }
  return null
}

export function queueBuilding(state: GameState, colonyId: string, buildingId: BuildingId) {
  const colony = colonyById(state, colonyId)
  if (colony.empireId !== state.playerEmpireId) return
  const reason = canBuild(state, colony, buildingId)
  if (reason) return
  colony.queue.push({ kind: 'building', id: buildingId, remaining: BUILDING_BY_ID[buildingId].cost })
}

export function terraformColony(state: GameState, colonyId: string) {
  const colony = colonyById(state, colonyId)
  if (colony.empireId !== state.playerEmpireId) return
  const empire = empireById(state, colony.empireId)
  if (!empire.techs.includes('terraforming')) return
  const planet = planetById(state, colony.planetId)
  if (planet.biome === 'gas' || planet.terraform >= 3) return
  if (empire.treasury < 20) return
  empire.treasury -= 20
  planet.terraform = Math.min(3, planet.terraform + 0.6 + empireMods(empire).terraform * 0.2)
  if (planet.terraform >= 1.2 && (planet.biome === 'inferno' || planet.biome === 'radiated' || planet.biome === 'toxic')) {
    planet.biome = 'barren'
  } else if (planet.terraform >= 2.2 && planet.biome !== 'terran') {
    planet.biome = planet.biome === 'barren' ? 'tundra' : 'terran'
  }
  logLine(state, `${empire.name} terraformed ${planet.name}.`)
}

export function cancelQueue(state: GameState, colonyId: string, index: number) {
  const colony = colonyById(state, colonyId)
  if (colony.empireId !== state.playerEmpireId) return
  colony.queue.splice(index, 1)
}

export function colonyOutput(state: GameState, colony: Colony) {
  const planet = planetById(state, colony.planetId)
  const empire = empireById(state, colony.empireId)
  const bonus = factionBonuses(empire)
  const { biome, special } = planetYield(planet)
  const labs = colony.buildings.filter((b) => b === 'lab').length
  const farms = colony.buildings.filter((b) => b === 'hydroponic').length
  const factories = colony.factories + colony.buildings.filter((b) => b === 'factory').length
  const robotic = colony.buildings.includes('robotic') ? 1.35 : 1
  const mods = empireMods(empire)
  const pop = Math.max(1, colony.pop)
  const plaguePenalty = colony.plague > 0 ? 0.75 : 1
  const industry = pop * (1 + factories * 0.35) * special.industry * bonus.industry * robotic * (1 + mods.industry) * plaguePenalty
  const research = pop * (0.4 + labs * 0.35) * special.research * bonus.research * (1 + mods.research)
  const food = pop * biome.food * bonus.food + farms * 2
  const credits = 2 + pop * 0.4 + special.credits
  return { industry, research, food, credits, factories }
}

export function tickColony(state: GameState, colony: Colony) {
  const planet = planetById(state, colony.planetId)
  const empire = empireById(state, colony.empireId)
  const bonus = factionBonuses(empire)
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

  const mods = empireMods(empire)
  const growth = (0.12 + colony.food / Math.max(8, colony.maxPop * 6)) * bonus.growth * (1 + mods.popGrowth)
  if (colony.pop < colony.maxPop && colony.plague <= 0) colony.pop = Math.min(colony.maxPop, colony.pop + growth)
  colony.food = Math.max(0, colony.food - colony.pop * 0.4)

  if (colony.buildings.includes('terraformer') && planet.terraform < 3) {
    planet.terraform += 0.2 + mods.terraform * 0.1
    if (planet.terraform >= 1 && planet.biome !== 'terran' && planet.biome !== 'gas') {
      planet.biome = planet.terraform >= 2.4 ? 'terran' : planet.biome === 'inferno' || planet.biome === 'radiated' ? 'barren' : planet.biome
    }
  }
  const habit = Math.min(1, planetYield(planet).biome.habitability + planet.terraform * 0.08)
  colony.maxPop = Math.round((planet.maxPop || SIZE_MAX_POP[planet.size]) * (0.6 + habit * 0.4) + planet.terraform)
  colony.maxPop = Math.max(colony.maxPop, Math.round(SIZE_MAX_POP[planet.size] * (0.6 + habit * 0.4)))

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
    logLine(state, `${empireById(state, colony.empireId).name} completed ${BUILDING_BY_ID[item.id].name} at ${starName(state, colony.starId)}.`)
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
      ships: [],
    }
    state.fleets.push(fleet)
  }
  const stats = designStats(design, empire)
  const hp = Math.round(stats.hp)
  fleet.ships.push({
    id: `shp-${state.nextId++}`,
    designId,
    hullId: design.hullId,
    hp,
    maxHp: hp,
  })
  logLine(state, `${empire.name} launched a ${design.name} at ${starName(state, colony.starId)}.`)
}
