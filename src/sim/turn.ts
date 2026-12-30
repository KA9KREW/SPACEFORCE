import { GUARDIAN_ID } from '../data'
import { playerColonizeReady, runAi, tryAiColonizeAll } from './ai'
import { compactCampaign, sanitizeOrphanShips } from './aiScrap'
import { canOfferOrbitalBombardment, resolveBombardment } from './bombard'
import { autoResolveBattle, combatShips, createBattle } from './combat'
import { autoReserveEco, foundColony, resolveColony } from './colony'
import { defaultColonyName, sanitizeColonyName } from './colonyName'
import { checkVictory, openCouncil, shouldConveneCouncil } from './council'
import { runAiDiplomacy, tickTrade, tickTreaties, tradeIncome, updateContact } from './diplomacy'
import { collectCovertCosts, resolveSpies, runAiSpies } from './espionage'
import { flushGnn, maybeDiplomaticNews, tickGnn } from './events'
import { exploreArrivals, moveFleets } from './fleet'
import { resolveInvasion, resolveRebellion } from './ground'
import { colonyAt, colonyRebelling, empireBoostedGross, empireById, refreshExplored, starById, starContested } from './query'
import { transportsShotDown } from './transports'
import { advanceEmpireResearch } from './research'
import { Rng } from './rng'
import type { GameState } from './types'

export function endTurn(state: GameState): GameState {
  if (staleMidTurn(state)) {
    const next = cloneState(state)
    return resumeTurn(next)
  }
  if (blocked(state)) return state
  const next = cloneState(state)
  next.events = []
  next.settledStars = []
  runAi(next)
  moveFleets(next)
  unloadFriendlyTransports(next)
  exploreArrivals(next)
  tryAiColonizeAll(next)
  refreshExplored(next)
  if (openEncounters(next)) {
    next.midTurn = true
    return next
  }
  return finishTurn(next)
}

export function turnBlocker(state: GameState): string | null {
  if (state.pendingColonize) return 'pendingColonize'
  if (state.pendingBattle) return 'pendingBattle'
  if (state.pendingBattleReport) return 'pendingBattleReport'
  if (state.pendingBombard) return 'pendingBombard'
  if (state.pendingInvasion) return 'pendingInvasion'
  if (state.pendingTech) return 'pendingTech'
  if (state.pendingSalvage) return 'pendingSalvage'
  if (state.pendingAudience) return 'pendingAudience'
  if (state.pendingCouncil) return 'pendingCouncil'
  if (state.pendingCouncilVerdict) return 'pendingCouncilVerdict'
  if (state.pendingGnn) return 'pendingGnn'
  if (state.pendingSpy) return 'pendingSpy'
  if (state.pendingSabotage) return 'pendingSabotage'
  if (state.pendingSteal) return 'pendingSteal'
  if (state.winnerId) return 'winnerId'
  if (state.midTurn) return 'midTurn'
  return null
}

function blocked(state: GameState): boolean {
  return turnBlocker(state) !== null
}

function encounterPending(state: GameState): boolean {
  return Boolean(state.pendingBattle || state.pendingBattleReport || state.pendingBombard || state.pendingInvasion || state.pendingSalvage)
}

function staleMidTurn(state: GameState): boolean {
  if (!state.midTurn || encounterPending(state)) return false
  return turnBlocker({ ...state, midTurn: false }) === null
}

export function resumeTurn(state: GameState): GameState {
  if (encounterPending(state)) return state
  if (!state.midTurn) return state
  if (openEncounters(state)) {
    if (encounterPending(state)) return state
  }
  state.midTurn = false
  return finishTurn(state)
}

export function sanitizeLoadedGame(state: GameState): GameState {
  sanitizeOrphanShips(state)
  compactCampaign(state)
  state.fleets = (state.fleets ?? []).filter((fleet) => fleet.ownerId === GUARDIAN_ID || Object.values(fleet.ships ?? {}).some((count) => count > 0))
  state.pendingBattleReport ??= null
  if (state.pendingBattle?.done && !state.pendingBattleReport) state.pendingBattle = null
  if (state.pendingColonize) {
    const star = state.stars.find((item) => item.id === state.pendingColonize!.starId)
    const fleet = state.fleets.find((item) => item.id === state.pendingColonize!.fleetId)
    if (!star || !fleet) state.pendingColonize = null
  }
  if (!staleMidTurn(state)) return state
  try {
    return resumeTurn(state)
  } catch (error) {
    console.error('Failed to resume a saved mid-turn campaign', error)
    state.midTurn = false
    return state
  }
}

export function resumeAfterUi(state: GameState): GameState {
  flushGnn(state)
  if (!state.pendingSpy && state.spyQueue.length > 0) state.pendingSpy = state.spyQueue.shift() ?? null
  return state
}

function hostileArmed(fleets: GameState['fleets'], ownerId: string) {
  return fleets.find((fleet) => fleet.ownerId !== ownerId && combatShips(fleet.ships) > 0)
}

function unloadFriendlyTransports(state: GameState): void {
  for (const fleet of state.fleets) {
    if (!fleet.starId) continue
    const troops = fleet.ships.transport ?? 0
    if (troops <= 0) continue
    const colony = colonyAt(state, fleet.starId)
    if (!colony || colony.ownerId !== fleet.ownerId) continue
    if (colonyRebelling(colony)) continue
    const star = starById(state, fleet.starId)
    const cap = star?.planet?.maxPop ?? colony.pop + troops
    colony.pop = Math.min(cap, colony.pop + troops)
    fleet.ships.transport = 0
  }
  state.fleets = state.fleets.filter((fleet) => fleet.ownerId === GUARDIAN_ID || Object.values(fleet.ships).some((count) => count > 0))
}

function landTransports(state: GameState, starId: string): boolean {
  const colony = colonyAt(state, starId)
  if (!colony) return false
  const fleets = state.fleets.filter((fleet) => fleet.starId === starId && (fleet.ships.transport ?? 0) > 0)
  const invaders = [...new Set(fleets.filter((fleet) => fleet.ownerId !== colony.ownerId).map((fleet) => fleet.ownerId))]
  for (const invaderId of invaders) {
    const live = colonyAt(state, starId)
    if (!live || live.ownerId === invaderId) continue
    const group = state.fleets.filter((fleet) => fleet.starId === starId && fleet.ownerId === invaderId && (fleet.ships.transport ?? 0) > 0)
    const sent = group.reduce((sum, fleet) => sum + (fleet.ships.transport ?? 0), 0)
    if (sent <= 0) continue
    const speed = Math.max(1, ...group.map((fleet) => fleet.speed || 1))
    const killed = transportsShotDown(state, starId, invaderId, sent, speed)
    const landed = Math.max(0, sent - killed)
    for (const fleet of group) fleet.ships.transport = 0
    const defenderId = live.ownerId
    const report = resolveInvasion(state, starId, invaderId, landed, sent)
    state.fleets = state.fleets.filter((fleet) => fleet.ownerId === GUARDIAN_ID || Object.values(fleet.ships).some((n) => n > 0))
    if (invaderId === state.playerId || defenderId === state.playerId) {
      state.pendingInvasion = report
      return true
    }
  }
  return landRebellion(state, starId)
}

function landRebellion(state: GameState, starId: string): boolean {
  const colony = colonyAt(state, starId)
  if (!colony || !colonyRebelling(colony)) return false
  const group = state.fleets.filter((fleet) => fleet.starId === starId && fleet.ownerId === colony.ownerId && (fleet.ships.transport ?? 0) > 0)
  const sent = group.reduce((sum, fleet) => sum + (fleet.ships.transport ?? 0), 0)
  if (sent <= 0) return false
  for (const fleet of group) fleet.ships.transport = 0
  const report = resolveRebellion(state, starId, colony.ownerId, sent, sent)
  state.fleets = state.fleets.filter((fleet) => fleet.ownerId === GUARDIAN_ID || Object.values(fleet.ships).some((n) => n > 0))
  if (colony.ownerId === state.playerId) {
    state.pendingInvasion = report
    return true
  }
  return false
}

function openEncounters(state: GameState): boolean {
  const stars = new Set(state.fleets.filter((fleet) => fleet.starId).map((fleet) => fleet.starId!))
  for (const starId of stars) {
    const fleets = state.fleets.filter((fleet) => fleet.starId === starId && Object.values(fleet.ships).some((n) => n > 0))
    const owners = [...new Set(fleets.map((fleet) => fleet.ownerId))]
    const settled = state.settledStars.includes(starId)
    if (!settled && state.guardianAlive && starId === state.ancientStarId) {
      const challenger = fleets.find((fleet) => fleet.ownerId !== GUARDIAN_ID && combatShips(fleet.ships) > 0)
      if (challenger) {
        createBattle(state, starId, challenger.ownerId, GUARDIAN_ID)
        if (challenger.ownerId === state.playerId && state.pendingBattle) return true
        if (state.pendingBattle) autoResolveBattle(state)
        state.settledStars.push(starId)
        continue
      }
    }
    const colony = colonyAt(state, starId)
    let attackerId: string | null = null
    let defenderId: string | null = null
    if (colony) {
      if (!settled) {
        const hostile = hostileArmed(fleets, colony.ownerId)
        if (hostile && (colony.bases > 0 || fleets.some((fleet) => fleet.ownerId === colony.ownerId && combatShips(fleet.ships) > 0))) {
          attackerId = hostile.ownerId
          defenderId = colony.ownerId
        } else if (hostile && canOfferOrbitalBombardment(state, starId, hostile.ownerId)) {
          if (hostile.ownerId === state.playerId) {
            state.pendingBombard = { starId, attackerId: hostile.ownerId }
            state.settledStars.push(starId)
            return true
          }
          resolveBombardment(state, starId, hostile.ownerId)
          if (!state.settledStars.includes(starId)) state.settledStars.push(starId)
        } else if (!state.settledStars.includes(starId)) {
          state.settledStars.push(starId)
        }
      }
    } else if (!settled && owners.length >= 2) {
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
    if (colonyAt(state, starId) && landTransports(state, starId)) return true
  }
  return Boolean(state.pendingBattle || state.pendingBombard || state.pendingInvasion)
}

function finishTurn(state: GameState): GameState {
  resolveColonies(state)
  const rng = new Rng(state.rngState)
  for (const empire of state.empires) advanceEmpireResearch(state, empire, rng)
  collectTax(state)
  collectCovert(state)
  updateContact(state)
  tickTrade(state, rng)
  runAiSpies(state)
  resolveSpies(state, rng)
  tickTreaties(state, rng)
  runAiDiplomacy(state, rng)
  tickGnn(state, rng)
  maybeDiplomaticNews(state, rng)
  spreadRebellion(state, rng)
  state.rngState = rng.state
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
  if (shouldConveneCouncil(state)) openCouncil(state, rng)
  state.rngState = rng.state
  flushGnn(state)
  if (!state.pendingSpy && state.spyQueue.length > 0) state.pendingSpy = state.spyQueue.shift() ?? null
  refreshExplored(state)
  checkVictory(state)
  compactCampaign(state)
  pruneEvents(state)
  return state
}

function collectCovert(state: GameState): void {
  collectCovertCosts(state)
  for (const empire of state.empires) {
    empire.treasury += tradeIncome(state, empire.id)
  }
}

function spreadRebellion(state: GameState, rng: Rng): void {
  for (const empire of state.empires) {
    const owned = state.colonies.filter((colony) => colony.ownerId === empire.id)
    const revolts = owned.filter((colony) => colony.rebels >= Math.ceil(colony.pop * 0.5) && colony.rebels > 0).length
    if (revolts <= 0) continue
    for (const colony of owned) {
      if (colony.rebels > 0) continue
      if (rng.chance(revolts * 0.01)) colony.rebels = Math.max(1, Math.floor(colony.pop / 2))
    }
  }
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
    empire.treasury += empireBoostedGross(state, empire.id) * empire.taxRate * 0.5
  }
}

function pruneEvents(state: GameState): void {
  if (state.events.length > 12) state.events = state.events.slice(-12)
}

export function acceptColonize(state: GameState, accept: boolean, name?: string): GameState {
  const next = cloneState(state)
  const pending = next.pendingColonize
  if (!pending) return next
  const star = starById(next, pending.starId)
  const fleet = next.fleets.find((item) => item.id === pending.fleetId)
  next.pendingColonize = null
  if (!accept || !star || !fleet) return next
  if (colonyAt(next, star.id) || starContested(next, star.id, next.playerId)) return next
  const empire = empireById(next, next.playerId)!
  const colonyName = sanitizeColonyName(name, defaultColonyName(star.name))
  const founded = foundColony(next, star.id, empire.id, colonyName)
  autoReserveEco(next, founded)
  fleet.ships.colony = Math.max(0, (fleet.ships.colony ?? 1) - 1)
  next.events.push({
    id: `founded-${next.turn}-${star.id}`,
    turn: next.turn,
    text: `Colony founded on ${colonyName}.`,
    starId: star.id,
  })
  next.selectedStarId = star.id
  refreshExplored(next)
  return next
}

export function cloneState(state: GameState): GameState {
  return JSON.parse(JSON.stringify(state)) as GameState
}
