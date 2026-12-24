import { BIOME_DEFS, isCivilianHull } from '../data'
import { canBuild, tickColony } from './colony'
import { colonize as playerColonize, dist, fleetFuel, fleetSpeed, revealAround, starById } from './queryHelpers'
import { availableTechs, tickResearch } from './research'
import { designStats } from './query'
import type { Empire, GameState } from './types'
import { beginAssault } from './assault'
import { hasTreaty } from './diplomacy'
import { isHostileNpc } from './techEffects'

export function runAiEmpire(state: GameState, empire: Empire) {
  if (!empire.alive || empire.isPlayer || empire.factionId === 'remnant' || empire.factionId === 'guardian' || empire.factionId === 'monster' || empire.factionId === 'invader') return
  const difficulty = state.options.difficulty
  const colonies = state.colonies.filter((c) => c.empireId === empire.id)
  for (const colony of colonies) {
    colony.sliders = { ship: 25, def: 10, ind: 25, eco: 20, tech: 20 }
    const queuedBuilding = (id: 'hydroponic' | 'factory' | 'robotic' | 'lab') =>
      colony.queue.some((item) => item.kind === 'building' && item.id === id)
    if (canBuild(state, colony, 'hydroponic') === null && !colony.buildings.includes('hydroponic') && !queuedBuilding('hydroponic')) {
      colony.queue.push({ kind: 'building', id: 'hydroponic', remaining: 40 })
    } else if (canBuild(state, colony, 'factory') === null && colony.buildings.filter((b) => b === 'factory').length < 2 && !queuedBuilding('factory')) {
      colony.queue.push({ kind: 'building', id: 'factory', remaining: 60 })
    } else if (canBuild(state, colony, 'robotic') === null && colony.buildings.filter((b) => b === 'robotic').length < 1 && !queuedBuilding('robotic')) {
      colony.queue.push({ kind: 'building', id: 'robotic', remaining: 110 })
    } else if (canBuild(state, colony, 'lab') === null && !colony.buildings.includes('lab') && !queuedBuilding('lab')) {
      colony.queue.push({ kind: 'building', id: 'lab', remaining: 50 })
    }
    const destroyer = empire.designs.find((d) => d.hullId === 'destroyer')
    const colonyShip = empire.designs.find((d) => d.hullId === 'colony')
    const hasColonyShip = state.fleets.some((f) => f.empireId === empire.id && f.ships.some((s) => s.hullId === 'colony'))
    if (!hasColonyShip && colonyShip && colony.queue.length < 2) {
      colony.queue.push({ kind: 'ship', designId: colonyShip.id, remaining: designStats(colonyShip).cost })
    } else if (destroyer && colony.queue.length < 2) {
      colony.queue.push({ kind: 'ship', designId: destroyer.id, remaining: designStats(destroyer).cost })
    }
    tickColony(state, colony)
    if (difficulty === 'hard') {
      empire.treasury += 4
      empire.research += 3
    }
  }
  if (!empire.researching) empire.researching = availableTechs(state, empire.id)[0]?.id ?? null
  tickResearch(state, empire.id)
  if (difficulty === 'easy' && state.turn % 2 === 0) return
  moveAiFleets(state, empire)
}

function moveAiFleets(state: GameState, empire: Empire) {
  const fleets = state.fleets.filter((f) => f.empireId === empire.id && f.starId && f.eta <= 0)
  for (const fleet of fleets) {
    const colonyShip = fleet.ships.find((s) => s.hullId === 'colony')
    if (colonyShip && fleet.starId) {
      const here = starById(state, fleet.starId)
      const local = here.planets.find((p) => p.kind !== 'gas' && p.kind !== 'belt' && !p.colonyId && BIOME_DEFS[p.biome].colonizable && (!BIOME_DEFS[p.biome].colonizeTech || empire.techs.includes(BIOME_DEFS[p.biome].colonizeTech!)))
      if (local) {
        aiColonize(state, fleet.id, local.id)
        continue
      }
      const target = nearestColonizable(state, empire, fleet.starId, fleetFuel(state, fleet))
      if (target) {
        sendFleet(state, fleet.id, target)
        continue
      }
    }
    const war = fleet.ships.some((s) => !isCivilianHull(s.hullId))
    if (war && fleet.starId) {
      const prey = nearestEnemyStar(state, empire, fleet.starId, fleetFuel(state, fleet))
      if (prey && state.turn > 6) sendFleet(state, fleet.id, prey)
    }
  }
}

function sendFleet(state: GameState, fleetId: string, starId: string) {
  const fleet = state.fleets.find((f) => f.id === fleetId)
  if (!fleet?.starId) return
  const from = starById(state, fleet.starId)
  const to = starById(state, starId)
  const distance = dist(from, to)
  if (distance > fleetFuel(state, fleet) + 0.01) return
  fleet.destStarId = starId
  fleet.eta = Math.max(1, Math.ceil(distance / (fleetSpeed(state, fleet) * 6)))
  fleet.starId = null
}

function nearestColonizable(state: GameState, empire: Empire, fromId: string, range: number) {
  const from = starById(state, fromId)
  let best: string | null = null
  let bestD = range
  for (const star of state.stars) {
    if (!empire.knownStars.includes(star.id) && dist(from, star) > 24) continue
    if (state.colonies.some((c) => c.starId === star.id)) continue
    if (!star.planets.some((p) => p.kind !== 'gas' && p.kind !== 'belt' && !p.colonyId && BIOME_DEFS[p.biome].colonizable && (!BIOME_DEFS[p.biome].colonizeTech || empire.techs.includes(BIOME_DEFS[p.biome].colonizeTech!)))) continue
    const d = dist(from, star)
    if (d > 0.1 && d < bestD) {
      bestD = d
      best = star.id
    }
  }
  return best
}

function nearestEnemyStar(state: GameState, empire: Empire, fromId: string, range: number) {
  const from = starById(state, fromId)
  let best: string | null = null
  let bestD = range
  for (const colony of state.colonies) {
    if (colony.empireId === empire.id) continue
    const star = starById(state, colony.starId)
    const d = dist(from, star)
    if (d > 0.1 && d < bestD) {
      bestD = d
      best = star.id
    }
  }
  return best
}

function aiColonize(state: GameState, fleetId: string, planetId: string) {
  const fleet = state.fleets.find((f) => f.id === fleetId)
  if (!fleet) return
  const prev = state.playerEmpireId
  state.playerEmpireId = fleet.empireId
  playerColonize(state, fleetId, planetId)
  state.playerEmpireId = prev
}

export function runRemnants(state: GameState) {
  const remnant = state.empires.find((e) => e.factionId === 'remnant')
  if (!remnant) return
  for (const colony of state.colonies.filter((c) => c.empireId === remnant.id)) {
    colony.pop = Math.min(colony.maxPop, colony.pop + 0.05)
  }
}

export function aiAssaultIfPresent(state: GameState) {
  for (const fleet of state.fleets) {
    if (fleet.empireId === state.playerEmpireId || !fleet.starId) continue
    if (fleet.empireId === 'guardian' || fleet.empireId === 'monsters' || fleet.empireId === 'rift-invaders') continue
    const colony = state.colonies.find((c) => c.starId === fleet.starId && c.empireId !== fleet.empireId)
    if (!colony) continue
    if (colony.empireId === state.playerEmpireId) {
      const attacker = state.empires.find((e) => e.id === fleet.empireId)
      const atWar = hasTreaty(state, state.playerEmpireId, fleet.empireId, 'war')
      if (!atWar && !(attacker && isHostileNpc(attacker.factionId))) continue
    }
    const defenders = state.fleets.some((f) => f.starId === fleet.starId && f.empireId === colony.empireId)
    if (!defenders && fleet.ships.some((s) => !isCivilianHull(s.hullId))) {
      beginAssault(state, fleet.id, colony.planetId)
    }
  }
}

export { revealAround }
