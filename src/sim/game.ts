import { generateGame } from './galaxy'
import { rebalanceSliders } from './colony'
import { orderFleet } from './fleet'
import { acceptColonize, cloneState, endTurn } from './turn'
import { colonyAt, empireById, starById } from './query'
import type { Command, GameState, NewGameOptions } from './types'

export function createGame(options: NewGameOptions): GameState {
  return generateGame(options)
}

export function applyCommand(state: GameState, command: Command): GameState {
  if (command.type === 'endTurn') return endTurn(state)
  if (command.type === 'colonize') return acceptColonize(state, command.accept)
  const next = cloneState(state)
  switch (command.type) {
    case 'selectStar':
      next.selectedStarId = command.starId
      return next
    case 'setSlider': {
      const colony = colonyAt(next, command.starId)
      if (colony && colony.ownerId === next.playerId) rebalanceSliders(colony, command.slider, command.value)
      return next
    }
    case 'toggleLock': {
      const colony = colonyAt(next, command.starId)
      if (colony && colony.ownerId === next.playerId) colony.locks[command.slider] = !colony.locks[command.slider]
      return next
    }
    case 'setBuildDesign': {
      const colony = colonyAt(next, command.starId)
      const empire = empireById(next, next.playerId)
      if (colony && empire?.designs.some((design) => design.id === command.designId)) colony.buildDesignId = command.designId
      return next
    }
    case 'setReloc': {
      const colony = colonyAt(next, command.starId)
      if (colony && colony.ownerId === next.playerId) colony.relocStarId = command.destStarId
      return next
    }
    case 'sendFleet':
      orderFleet(next, command.fleetId, command.destStarId, command.ships)
      return next
    case 'sendTransports': {
      const from = colonyAt(next, command.fromStarId)
      const to = colonyAt(next, command.toStarId)
      if (!from || !to || from.ownerId !== next.playerId || to.ownerId !== next.playerId) return next
      const moving = Math.max(0, Math.min(from.pop - 1, Math.floor(command.pop)))
      from.pop -= moving
      to.pop += moving
      const dest = starById(next, to.starId)
      if (dest?.planet && to.pop > dest.planet.maxPop) {
        from.pop += to.pop - dest.planet.maxPop
        to.pop = dest.planet.maxPop
      }
      return next
    }
    case 'transferReserve': {
      const colony = colonyAt(next, command.starId)
      const empire = empireById(next, next.playerId)
      if (!colony || !empire || colony.ownerId !== empire.id) return next
      const amount = Math.max(0, Math.min(empire.treasury, Math.floor(command.amount)))
      empire.treasury -= amount
      colony.reserve += amount
      return next
    }
    case 'setTax': {
      const empire = empireById(next, next.playerId)
      if (empire) empire.taxRate = Math.max(0, Math.min(0.2, command.rate))
      return next
    }
    default:
      return next
  }
}

export function serializeGame(state: GameState): string {
  return JSON.stringify(state)
}

export function deserializeGame(raw: string): GameState | null {
  try {
    const parsed = JSON.parse(raw) as GameState
    if (parsed?.version !== 1 || !Array.isArray(parsed.stars) || !Array.isArray(parsed.empires)) return null
    return parsed
  } catch {
    return null
  }
}

export const SAVE_KEY = 'spaceforce-moo1-save-v1'
