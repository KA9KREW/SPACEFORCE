import { researchCost } from '../data'
import { playerColonizeReady, runAi } from './ai'
import { foundColony, resolveColony } from './colony'
import { exploreArrivals, moveFleets } from './fleet'
import { colonyAt, empireById, starById } from './query'
import type { GameState } from './types'

export function endTurn(state: GameState): GameState {
  if (state.pendingColonize) return state
  const next = cloneState(state)
  next.events = []
  runAi(next)
  moveFleets(next)
  exploreArrivals(next)
  resolveColonies(next)
  advanceResearch(next)
  collectTax(next)
  applyReloc(next)
  next.turn += 1
  next.year += 1
  const pending = playerColonizeReady(next)
  if (pending) {
    next.pendingColonize = pending
    const star = starById(next, pending.starId)
    next.events.push({
      id: `col-ready-${next.turn}-${pending.starId}`,
      turn: next.turn,
      text: `Colony ship arrived at ${star?.name ?? 'a new world'}. Found a colony?`,
      starId: pending.starId,
    })
  }
  checkLastEmpire(next)
  pruneEvents(next)
  return next
}

function resolveColonies(state: GameState): void {
  for (const colony of state.colonies) {
    const notes: string[] = []
    resolveColony(state, colony, notes)
    const empire = empireById(state, colony.ownerId)
    if (empire?.isPlayer) {
      for (const text of notes) {
        state.events.push({ id: `note-${state.turn}-${colony.starId}-${text}`, turn: state.turn, text, starId: colony.starId })
      }
    }
    colony.justColonized = false
  }
}

function advanceResearch(state: GameState): void {
  const fields = ['computers', 'construction', 'forceFields', 'planetology', 'propulsion', 'weapons'] as const
  for (const empire of state.empires) {
    for (const field of fields) {
      const level = field === 'construction' ? 12 - empire.tech.construction : empire.tech[field]
      const cost = researchCost(Math.max(1, level))
      while (empire.tech.research[field] >= cost) {
        empire.tech.research[field] -= cost
        if (field === 'construction') empire.tech.construction = Math.max(2, empire.tech.construction - 1)
        else empire.tech[field] += 1
        if (empire.isPlayer) {
          state.events.push({
            id: `tech-${state.turn}-${field}-${empire.tech[field]}`,
            turn: state.turn,
            text: `${empire.name} advanced ${field} research.`,
          })
        }
      }
    }
  }
}

function collectTax(state: GameState): void {
  for (const empire of state.empires) {
    if (empire.taxRate <= 0) continue
    const gross = state.colonies
      .filter((colony) => colony.ownerId === empire.id)
      .reduce((sum, colony) => sum + colonyGrossSafe(state, colony), 0)
    empire.treasury += gross * empire.taxRate
  }
}

function colonyGrossSafe(state: GameState, colony: GameState['colonies'][number]): number {
  const empire = empireById(state, colony.ownerId)
  if (!empire) return 0
  return colony.pop * 0.5 + colony.factories
}

function applyReloc(state: GameState): void {
  for (const colony of state.colonies) {
    if (!colony.relocStarId || colony.relocStarId === colony.starId) continue
    const fleet = state.fleets.find((item) => item.ownerId === colony.ownerId && item.starId === colony.starId && !item.destStarId)
    if (!fleet) continue
    const dest = starById(state, colony.relocStarId)
    if (!dest) continue
    // Standing rally: newly built ships stay unless a later milestone adds auto-dispatch.
  }
}

function checkLastEmpire(state: GameState): void {
  const living = state.empires.filter((empire) => state.colonies.some((colony) => colony.ownerId === empire.id))
  if (living.length === 1) state.winnerId = living[0]!.id
}

function pruneEvents(state: GameState): void {
  if (state.events.length > 12) state.events = state.events.slice(-12)
}

export function acceptColonize(state: GameState, accept: boolean): GameState {
  const next = cloneState(state)
  const pending = next.pendingColonize
  if (!pending) return next
  const star = starById(next, pending.starId)
  const fleet = next.fleets.find((item) => item.id === pending.fleetId)
  next.pendingColonize = null
  if (!accept || !star || !fleet) return next
  if (colonyAt(next, star.id)) return next
  const empire = empireById(next, next.playerId)!
  foundColony(next, star.id, empire.id, star.name)
  fleet.ships.colony = Math.max(0, (fleet.ships.colony ?? 1) - 1)
  next.events.push({
    id: `founded-${next.turn}-${star.id}`,
    turn: next.turn,
    text: `Colony founded on ${star.name}.`,
    starId: star.id,
  })
  next.selectedStarId = star.id
  return next
}

export function cloneState(state: GameState): GameState {
  return JSON.parse(JSON.stringify(state)) as GameState
}
