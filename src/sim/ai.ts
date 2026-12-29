import { ENVIRONMENT_DEFS } from '../data'
import { colonyShipCanSettle, moveAiShips } from './aiFleet'
import { colonyShipId, designAiShips, newestWarships } from './aiDesign'
import { foundColony } from './colony'
import { getLink } from './diplomacy'
import { canColonize, colonyAt, empireById, raceOf, starById, starContested } from './query'
import type { GameState } from './types'

export function runAi(state: GameState): void {
  for (const empire of state.empires) {
    if (empire.isPlayer) continue
    designAiShips(state, empire)
    manageColonies(state, empire.id)
    moveAiShips(state, empire)
    tryColonize(state, empire.id)
  }
}

export function tryAiColonizeAll(state: GameState): void {
  for (const empire of state.empires) {
    if (empire.isPlayer) continue
    tryColonize(state, empire.id)
  }
}

function manageColonies(state: GameState, empireId: string): void {
  const empire = empireById(state, empireId)
  if (!empire) return
  const warships = newestWarships(empire)
  const warship = warships.find((design) => design.weapons[0] && design.weapons[0].id !== 'nuclear-bomb' && !design.weapons.every((mount) => mount.id.includes('bomb'))) ?? warships[0]
  const colonyId = colonyShipId(empire)
  const colonyShips = state.fleets
    .filter((fleet) => fleet.ownerId === empireId)
    .reduce((sum, fleet) => sum + (fleet.ships[colonyId] ?? 0) + (colonyId === 'colony' ? 0 : fleet.ships.colony ?? 0), 0)
  const expandTarget = state.stars.some((star) => !colonyAt(state, star.id) && colonyShipCanSettle(empire, star))
  const needColonyShip = expandTarget && colonyShips < 2
  const atWar = state.empires.some((other) => other.id !== empireId && getLink(state, empireId, other.id).treaty === 'war')
  for (const colony of state.colonies) {
    if (colony.ownerId !== empireId) continue
    const star = starById(state, colony.starId)
    if (!star?.planet) continue
    const developed = colony.factories >= colony.pop * 2 && colony.pop >= star.planet.maxPop * 0.8
    if (colony.justColonized || colony.pop < 20) {
      colony.sliders = { ship: 12, def: 0, ind: 54, eco: 24, tech: 10 }
      colony.buildDesignId = needColonyShip ? colonyId : warship?.id ?? 'fighter'
    } else if (!developed) {
      colony.sliders = { ship: needColonyShip ? 28 : 18, def: 6, ind: needColonyShip ? 38 : 48, eco: 14, tech: 14 }
      colony.buildDesignId = needColonyShip ? colonyId : warship?.id ?? 'fighter'
    } else if (needColonyShip) {
      colony.sliders = { ship: 36, def: 8, ind: 12, eco: 12, tech: 32 }
      colony.buildDesignId = colonyId
    } else if (atWar || empire.objective === 'militarist') {
      colony.sliders = { ship: 45, def: 12, ind: 8, eco: 10, tech: 25 }
      colony.buildDesignId = warship?.id ?? 'fighter'
    } else {
      colony.sliders = { ship: 28, def: 10, ind: 10, eco: 12, tech: 40 }
      colony.buildDesignId = warship?.id ?? 'fighter'
    }
    colony.justColonized = false
  }
  const contacted = state.empires.some((other) => other.id !== empireId && getLink(state, empireId, other.id).contacted)
  if (!contacted || empire.designs.every((design) => design.warp < 3)) {
    empire.tech.sliders = { computers: 12, construction: 14, forceFields: 10, planetology: 16, propulsion: 32, weapons: 16 }
  } else if (empire.objective === 'technologist') empire.tech.sliders = { computers: 22, construction: 12, forceFields: 12, planetology: 12, propulsion: 16, weapons: 26 }
  else if (empire.objective === 'militarist') empire.tech.sliders = { computers: 14, construction: 18, forceFields: 16, planetology: 10, propulsion: 16, weapons: 26 }
  else if (empire.objective === 'expansionist') empire.tech.sliders = { computers: 12, construction: 16, forceFields: 10, planetology: 24, propulsion: 22, weapons: 16 }
}

function tryColonize(state: GameState, empireId: string): void {
  const empire = empireById(state, empireId)
  if (!empire) return
  const colonyId = colonyShipId(empire)
  for (const fleet of state.fleets) {
    if (fleet.ownerId !== empireId || !fleet.starId) continue
    const aboard = (fleet.ships[colonyId] ?? 0) + (colonyId === 'colony' ? 0 : fleet.ships.colony ?? 0)
    if (aboard <= 0) continue
    const star = starById(state, fleet.starId)
    if (!star || colonyAt(state, star.id) || !colonyShipCanSettle(empire, star)) continue
    if (starContested(state, star.id, empireId)) continue
    foundColony(state, star.id, empireId, star.name)
    if ((fleet.ships[colonyId] ?? 0) > 0) fleet.ships[colonyId] = (fleet.ships[colonyId] ?? 1) - 1
    else fleet.ships.colony = (fleet.ships.colony ?? 1) - 1
    state.events.push({
      id: `ai-col-${state.turn}-${star.id}`,
      turn: state.turn,
      text: `${empire.name} founded a colony on ${star.name}.`,
      starId: star.id,
    })
  }
}

function fleetCanSettle(state: GameState, fleet: { ownerId: string; ships: Record<string, number> }, starId: string): boolean {
  const empire = empireById(state, fleet.ownerId)
  const star = starById(state, starId)
  if (!empire || !star?.planet) return false
  if (raceOf(empire).ignoreEnvironment || !ENVIRONMENT_DEFS[star.planet.environment].hostile) return true
  const order = ['barren', 'tundra', 'dead', 'inferno', 'toxic', 'radiated']
  const need = order.indexOf(star.planet.environment)
  for (const [designId, count] of Object.entries(fleet.ships)) {
    if (count <= 0) continue
    const design = empire.designs.find((item) => item.id === designId)
    if (!design) continue
    const reach = design.specials.find((special) => special.startsWith('colony-'))?.replace('colony-', '') ?? 'standard'
    if (reach === 'standard') continue
    if (order.indexOf(reach) >= need) return true
  }
  return false
}

export function playerColonizeReady(state: GameState): { starId: string; fleetId: string } | null {
  const player = state.playerId
  for (const fleet of state.fleets) {
    if (fleet.ownerId !== player || !fleet.starId) continue
    const empire = empireById(state, player)
    if (!empire) continue
    const hasColony = Object.entries(fleet.ships).some(([designId, count]) => {
      if (count <= 0) return false
      const design = empire.designs.find((item) => item.id === designId)
      return designId === 'colony' || Boolean(design?.specials.some((special) => special.startsWith('colony-')))
    })
    if (!hasColony) continue
    const star = starById(state, fleet.starId)
    if (!star || colonyAt(state, star.id) || !canColonize(empire, star)) continue
    if (starContested(state, star.id, player)) continue
    if (!fleetCanSettle(state, fleet, star.id)) continue
    return { starId: star.id, fleetId: fleet.id }
  }
  return null
}
