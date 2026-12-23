import { generateGame } from './galaxy'
import { cancelQueue, queueBuilding, setSlider, terraformColony } from './colony'
import { colonize, moveFleet } from './fleet'
import { setResearch } from './research'
import { queueShip, saveDesign } from './ships'
import {
  autoResolveCombat,
  closeCombat,
  combatBombard,
  combatEndTurn,
  combatFire,
  combatInvade,
  combatMove,
  combatRetreat,
  combatSelect,
} from './combat'
import { assaultBombard, assaultInvade, assaultLeave, beginAssault, maybeOfferAssault } from './assault'
import { applyDiplomacy, callCouncil } from './diplomacy'
import { applyNewsChoice } from './events'
import { dismissNews } from './news'
import { cloneState } from './ids'
import { endTurn } from './turn'
import type { Command, GameState, NewGameOptions, Ship } from './types'

export function createGame(options: NewGameOptions): GameState {
  return generateGame(options)
}

export function applyCommand(state: GameState, command: Command): GameState {
  const next = cloneState(state)
  switch (command.type) {
    case 'selectStar':
      next.selectedStarId = command.starId
      break
    case 'selectFleet':
      next.selectedFleetId = command.fleetId
      break
    case 'setSlider':
      setSlider(next, command.colonyId, command.key, command.value)
      break
    case 'queueBuilding':
      queueBuilding(next, command.colonyId, command.buildingId)
      break
    case 'queueShip':
      queueShip(next, command.colonyId, command.designId)
      break
    case 'cancelQueue':
      cancelQueue(next, command.colonyId, command.index)
      break
    case 'setResearch':
      setResearch(next, command.techId)
      break
    case 'saveDesign':
      saveDesign(next, command.design)
      break
    case 'moveFleet':
      moveFleet(next, command.fleetId, command.starId)
      break
    case 'colonize':
      colonize(next, command.fleetId, command.planetId)
      break
    case 'terraform':
      terraformColony(next, command.colonyId)
      break
    case 'endTurn':
      endTurn(next)
      break
    case 'combatSelect':
      combatSelect(next, command.shipId)
      break
    case 'combatMove':
      combatMove(next, command.shipId, command.x, command.y)
      break
    case 'combatFire':
      combatFire(next, command.shipId, command.targetId)
      break
    case 'combatEndTurn':
      combatEndTurn(next)
      break
    case 'combatRetreat':
      combatRetreat(next)
      break
    case 'assaultBombard':
      assaultBombard(next)
      break
    case 'assaultInvade':
      assaultInvade(next)
      break
    case 'assaultLeave':
      assaultLeave(next)
      break
    case 'beginAssault':
      beginAssault(next, command.fleetId, command.planetId)
      break
    case 'combatAutoResolve':
      autoResolveCombat(next)
      break
    case 'combatBombard':
      combatBombard(next)
      break
    case 'combatInvade':
      combatInvade(next)
      break
    case 'diplomacy':
      applyDiplomacy(next, command.empireId, command.action)
      break
    case 'councilVote':
      callCouncil(next)
      break
    case 'dismissNews':
      dismissNews(next)
      break
    case 'newsChoice':
      applyNewsChoice(next, command.choiceId)
      break
    default:
      break
  }
  return next
}

export function dismissCombat(state: GameState): GameState {
  const next = cloneState(state)
  closeCombat(next)
  maybeOfferAssault(next)
  return next
}

export function serializeGame(state: GameState): string {
  return JSON.stringify(state)
}

function hydrateShip(ship: Ship): Ship {
  return { ...ship, unitKind: ship.unitKind ?? 'ship' }
}

export function deserializeGame(raw: string): GameState {
  const parsed = JSON.parse(raw) as GameState
  if (parsed.version !== 1 || !parsed.stars || !parsed.empires) {
    throw new Error('Unsupported save')
  }
  parsed.relations ??= {}
  parsed.treaties ??= []
  parsed.metEmpireIds ??= []
  parsed.councilCooldown ??= 0
  parsed.newsLog ??= []
  parsed.newsQueue ??= []
  parsed.pendingNews ??= null
  parsed.firedEvents ??= []
  parsed.milestones ??= []
  parsed.ancientVaultStarId ??= parsed.stars.find((s) => s.ancientVault)?.id ?? null
  parsed.guardianDefeated ??= false
  parsed.monstersSpawned ??= 0
  for (const star of parsed.stars) star.ancientVault ??= false
  for (const colony of parsed.colonies) colony.plagueTurns ??= 0
  for (const fleet of parsed.fleets) fleet.ships = fleet.ships.map(hydrateShip)
  if (parsed.combat) {
    parsed.combat.ships = parsed.combat.ships.map((ship) => ({
      ...ship,
      unitKind: ship.unitKind ?? 'ship',
      accuracy: ship.accuracy ?? 0.82,
      ecm: ship.ecm ?? 0,
      armor: ship.armor ?? 0,
    }))
  }
  if (parsed.assault) parsed.assault.planetaryShield ??= 0
  return parsed
}

export const SAVE_KEY = 'spaceforce-save-v1'
