import { playerColonizeReady, runAi } from './ai'
import { resolveBombardment } from './bombard'
import { autoResolveBattle, combatShips, createBattle } from './combat'
import { foundColony, resolveColony } from './colony'
import { exploreArrivals, moveFleets } from './fleet'
import { resolveInvasion } from './ground'
import { colonyAt, empireById, starById } from './query'
import { advanceEmpireResearch } from './research'
import { Rng } from './rng'
import type { GameState } from './types'

export function endTurn(state: GameState): GameState {
  if (blocked(state)) return state
  const next = cloneState(state)
  next.events = []
  next.settledStars = []
  runAi(next)
  moveFleets(next)
  exploreArrivals(next)
  if (openEncounters(next)) {
    next.midTurn = true
    return next
  }
  return finishTurn(next)
}

function blocked(state: GameState): boolean {
  return Boolean(state.pendingColonize || state.pendingBattle || state.pendingBombard || state.pendingInvasion || state.pendingTech || state.midTurn)
}

export function resumeTurn(state: GameState): GameState {
  if (state.pendingBattle || state.pendingBombard || state.pendingInvasion) return state
  if (!state.midTurn) return state
  if (openEncounters(state)) return state
  state.midTurn = false
  return finishTurn(state)
}

function openEncounters(state: GameState): boolean {
  const stars = new Set(state.fleets.filter((fleet) => fleet.starId).map((fleet) => fleet.starId!))
  for (const starId of stars) {
    const fleets = state.fleets.filter((fleet) => fleet.starId === starId && Object.values(fleet.ships).some((n) => n > 0))
    const owners = [...new Set(fleets.map((fleet) => fleet.ownerId))]
    if (state.settledStars.includes(starId)) continue
    const colony = colonyAt(state, starId)
    let attackerId: string | null = null
    let defenderId: string | null = null
    if (colony) {
      const hostile = fleets.find((fleet) => fleet.ownerId !== colony.ownerId && (combatShips(fleet.ships) > 0 || (fleet.ships.transport ?? 0) > 0))
      if (hostile && (combatShips(hostile.ships) > 0) && (colony.bases > 0 || fleets.some((fleet) => fleet.ownerId === colony.ownerId && combatShips(fleet.ships) > 0))) {
        attackerId = hostile.ownerId
        defenderId = colony.ownerId
      } else if (hostile && combatShips(hostile.ships) > 0 && colony.ownerId !== hostile.ownerId && colony.bases <= 0) {
        if (hostile.ownerId === state.playerId) {
          state.pendingBombard = { starId, attackerId: hostile.ownerId }
          state.settledStars.push(starId)
          return true
        }
        resolveBombardment(state, starId, hostile.ownerId)
      }
      const troops = fleets.filter((fleet) => fleet.ownerId !== colony.ownerId).reduce((sum, fleet) => sum + (fleet.ships.transport ?? 0), 0)
      const stillDefended = colonyAt(state, starId) && (colonyAt(state, starId)!.bases > 0 || fleets.some((fleet) => fleet.ownerId === colony.ownerId && combatShips(fleet.ships) > 0))
      if (troops > 0 && colonyAt(state, starId) && !stillDefended) {
        const invader = fleets.find((fleet) => (fleet.ships.transport ?? 0) > 0 && fleet.ownerId !== colony.ownerId)
        if (invader) {
          const report = resolveInvasion(state, starId, invader.ownerId, troops)
          for (const fleet of fleets) if (fleet.ownerId === invader.ownerId) fleet.ships.transport = 0
          if (invader.ownerId === state.playerId || colony.ownerId === state.playerId) {
            state.pendingInvasion = report
            return true
          }
        }
      }
    } else if (owners.length >= 2) {
      attackerId = owners.find((id) => fleets.some((fleet) => fleet.ownerId === id && fleet.arrived)) ?? owners[0]!
      defenderId = owners.find((id) => id !== attackerId) ?? null
    }
    if (attackerId && defenderId) {
      createBattle(state, starId, attackerId, defenderId)
      const playerIn = attackerId === state.playerId || defenderId === state.playerId
      if (!playerIn) autoResolveBattle(state)
      else if (state.pendingBattle) return true
      if (state.pendingBombard && state.pendingBombard.attackerId === state.playerId) {
        state.settledStars.push(state.pendingBombard.starId)
        return true
      }
      if (state.pendingBombard && state.pendingBombard.attackerId !== state.playerId) {
        resolveBombardment(state, state.pendingBombard.starId, state.pendingBombard.attackerId)
        state.pendingBombard = null
      }
    }
  }
  return Boolean(state.pendingBattle || state.pendingBombard || state.pendingInvasion)
}

function finishTurn(state: GameState): GameState {
  resolveColonies(state)
  const rng = new Rng(state.rngState)
  for (const empire of state.empires) advanceEmpireResearch(state, empire, rng)
  state.rngState = rng.state
  collectTax(state)
  state.turn += 1
  state.year += 1
  const pending = playerColonizeReady(state)
  if (pending) {
    state.pendingColonize = pending
    const star = starById(state, pending.starId)
    state.events.push({
      id: `col-ready-${state.turn}-${pending.starId}`,
      turn: state.turn,
      text: `Colony ship arrived at ${star?.name ?? 'a new world'}. Found a colony?`,
      starId: pending.starId,
    })
  }
  checkLastEmpire(state)
  pruneEvents(state)
  return state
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
