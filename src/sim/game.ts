import { generateGame } from './galaxy'
import { cancelQueue, queueBuilding, rushBuild, sendColonist, setSlider, swapQueue, terraformColony } from './colony'
import { colonize, dismissColonize, establishOutpost, landColonyBase, moveFleet, moveShips, openColonize, scanPlayerColonizePrompts, splitFleet } from './fleet'
import { setResearch } from './research'
import { deleteDesign, normalizeDesign, queueShip, refitFleet, saveDesign } from './ships'
import {
  autoResolveCombat,
  closeCombat,
  combatBombard,
  combatDone,
  combatEndTurn,
  combatFire,
  combatFireAll,
  combatInvade,
  combatMove,
  combatRetreat,
  combatSelect,
  combatSpecial,
  combatTarget,
  combatWait,
} from './combat'
import { assaultBombard, assaultInvade, assaultLeave, beginAssault, maybeOfferAssault } from './assault'
import { applyDiplomacy, callCouncil, proposeTechTrade } from './diplomacy'
import { applyNewsChoice } from './events'
import { hireSpy, hydrateEspionage, setCounterIntel, setSpyAssignment, setSpyDefense, setSpyNetwork } from './espionage'
import { assignAdmiral, assignGovernor, dismissLeader, emptyCrisis, hireLeader, makeLeaderPool } from './leaders'
import { dismissTechCutscene, skipTechCutscenes } from './cutscenes'
import { dismissStellarCinema, fireStellarConverter } from './stellar'
import { dismissNews } from './news'
import { dismissSummary } from './summary'
import { cloneState } from './ids'
import { endTurn } from './turn'
import { bonusesFromTraits, FACTION_BY_ID, factionPortraitId, isSpeciesPortraitId } from '../data'
import type { Command, GameState, NewGameOptions, Planet, Ship } from './types'

export function createGame(options: NewGameOptions): GameState {
  return generateGame({
    ...options,
    crisisEnabled: options.crisisEnabled !== false,
  })
}

export function applyCommand(state: GameState, command: Command): GameState {
  const next = cloneState(state)
  switch (command.type) {
    case 'selectStar':
      next.selectedStarId = command.starId
      if (command.starId) {
        const star = next.stars.find((s) => s.id === command.starId)
        const keep = star?.planets.some((p) => p.id === next.selectedPlanetId)
        if (!keep) next.selectedPlanetId = star?.planets[0]?.id ?? null
      }
      break
    case 'selectPlanet':
      next.selectedPlanetId = command.planetId
      break
    case 'selectFleet':
      next.selectedFleetId = command.fleetId
      break
    case 'splitFleet':
      splitFleet(next, command.fleetId, command.shipIds)
      break
    case 'moveShips':
      moveShips(next, command.fleetId, command.shipIds, command.starId)
      break
    case 'setSlider':
      setSlider(next, command.colonyId, command.key, command.value)
      break
    case 'queueBuilding':
      queueBuilding(next, command.colonyId, command.buildingId, command.swap)
      break
    case 'swapQueue':
      swapQueue(next, command.colonyId, command.buildingId)
      break
    case 'queueShip':
      queueShip(next, command.colonyId, command.designId)
      break
    case 'cancelQueue':
      cancelQueue(next, command.colonyId, command.index)
      break
    case 'rushBuild':
      rushBuild(next, command.colonyId)
      break
    case 'setResearch':
      setResearch(next, command.techId)
      break
    case 'saveDesign':
      saveDesign(next, command.design)
      break
    case 'deleteDesign':
      deleteDesign(next, command.designId)
      break
    case 'moveFleet':
      moveFleet(next, command.fleetId, command.starId)
      break
    case 'colonize':
      colonize(next, command.fleetId, command.planetId, command.name)
      break
    case 'establishOutpost':
      establishOutpost(next, command.fleetId, command.planetId)
      break
    case 'openColonize':
      openColonize(next, command.starId)
      break
    case 'dismissColonize':
      dismissColonize(next)
      break
    case 'landColonyBase':
      landColonyBase(next, command.starId, command.planetId, command.name)
      break
    case 'sendColonist':
      sendColonist(next, command.fromColonyId, command.toColonyId)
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
    case 'combatTarget':
      combatTarget(next, command.shipId)
      break
    case 'combatMove':
      combatMove(next, command.shipId, command.x, command.y)
      break
    case 'combatFire':
      combatFire(next, command.shipId, command.targetId, command.mountIndex)
      break
    case 'combatFireAll':
      combatFireAll(next, command.shipId, command.targetId)
      break
    case 'combatSpecial':
      combatSpecial(next, command.shipId, command.targetId)
      break
    case 'combatWait':
      combatWait(next)
      break
    case 'combatDone':
      combatDone(next)
      break
    case 'combatEndTurn':
      combatEndTurn(next)
      break
    case 'dismissSummary':
      dismissSummary(next)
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
      if (next.phase === 'galaxy') scanPlayerColonizePrompts(next)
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
    case 'fireStellarConverter':
      fireStellarConverter(next, command.fleetId, command.planetId)
      break
    case 'dismissStellarCinema':
      dismissStellarCinema(next)
      break
    case 'diplomacy':
      applyDiplomacy(next, command.empireId, command.action)
      break
    case 'proposeTechTrade':
      proposeTechTrade(next, command.offer)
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
    case 'setCounterIntel':
      setCounterIntel(next, command.value)
      break
    case 'setSpyNetwork':
      setSpyNetwork(next, command.targetEmpireId, command.strength, command.mission)
      break
    case 'hireSpy':
      hireSpy(next)
      break
    case 'setSpyDefense':
      setSpyDefense(next, command.value)
      break
    case 'setSpyAssignment':
      setSpyAssignment(next, command.targetEmpireId, command.spies, command.mode)
      break
    case 'hireLeader':
      hireLeader(next, command.leaderId)
      break
    case 'dismissLeader':
      dismissLeader(next, command.leaderId)
      break
    case 'assignAdmiral':
      assignAdmiral(next, command.leaderId, command.fleetId)
      break
    case 'assignGovernor':
      assignGovernor(next, command.leaderId, command.colonyId)
      break
    case 'refitFleet':
      refitFleet(next, command.fleetId, command.designId)
      break
    case 'dismissTechCutscene':
      dismissTechCutscene(next)
      break
    case 'skipTechCutscenes':
      skipTechCutscenes(next)
      break
    default:
      break
  }
  return next
}

export function dismissCombat(state: GameState): GameState {
  const next = cloneState(state)
  const starId = next.combat?.starId ?? null
  const winner = next.combat?.winnerEmpireId ?? null
  closeCombat(next)
  if (winner === next.playerEmpireId && starId) {
    const colony = next.colonies.find((c) => c.starId === starId && c.empireId !== next.playerEmpireId)
    const fleet = next.fleets.find((f) => f.empireId === next.playerEmpireId && f.starId === starId)
    if (colony && fleet) {
      next.selectedStarId = starId
      next.selectedPlanetId = colony.planetId
      beginAssault(next, fleet.id, colony.planetId)
      return next
    }
  }
  maybeOfferAssault(next)
  if (next.phase === 'galaxy') scanPlayerColonizePrompts(next)
  return next
}

export function serializeGame(state: GameState): string {
  return JSON.stringify(state)
}

function hydrateShip(ship: Ship): Ship {
  return { ...ship, unitKind: ship.unitKind ?? 'ship' }
}

function hydratePlanet(planet: Planet, index: number): Planet {
  const kind = planet.kind ?? (planet.biome === 'gas' ? 'gas' : planet.biome === 'asteroid' ? 'belt' : 'world')
  return {
    ...planet,
    kind,
    orbit: planet.orbit ?? index,
    gravity: planet.gravity ?? 'normal',
  }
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
  parsed.lastMajorEventTurn ??= 0
  parsed.eventCooldown ??= 0
  parsed.turnSummary ??= []
  parsed.milestones ??= []
  parsed.ancientVaultStarId ??= parsed.stars.find((s) => s.ancientVault)?.id ?? null
  parsed.guardianDefeated ??= false
  parsed.monstersSpawned ??= 0
  parsed.selectedPlanetId ??= parsed.stars.find((s) => s.id === parsed.selectedStarId)?.planets[0]?.id ?? null
  parsed.espionage = hydrateEspionage(parsed.espionage)
  parsed.diplomacyNote ??= null
  parsed.leaders ??= makeLeaderPool()
  parsed.options.crisisEnabled ??= true
  if (parsed.options.customRace) {
    parsed.options.customRace.portraitId = isSpeciesPortraitId(parsed.options.customRace.portraitId)
      ? parsed.options.customRace.portraitId
      : 'custom'
  }
  parsed.crisis ??= emptyCrisis(parsed.options.crisisEnabled)
  parsed.outposts ??= []
  parsed.pendingColonizeStarId ??= null
  parsed.pendingColonize ??= parsed.pendingColonizeStarId
    ? { starId: parsed.pendingColonizeStarId, fleetId: null, source: 'ship' }
    : null
  parsed.pendingColonizeQueue ??= []
  parsed.colonistTransits ??= []
  parsed.pendingTechCutscene ??= null
  if (parsed.pendingTechCutscene) parsed.pendingTechCutscene.sabotageDetail ??= null
  parsed.techCutsceneQueue ??= []
  parsed.techCutsceneQueue = parsed.techCutsceneQueue.map((scene) => ({ ...scene, sabotageDetail: scene.sabotageDetail ?? null }))
  parsed.pendingStellarCinema ??= null
  parsed.dismissedAssaultPlanetIds ??= []
  for (const star of parsed.stars) {
    star.ancientVault ??= false
    star.riftPortal ??= false
    star.planets = star.planets.map((planet, index) => hydratePlanet(planet, index))
  }
  for (const colony of parsed.colonies) {
    colony.plagueTurns ??= 0
    colony.governorId ??= null
    colony.foodImport ??= 0
    colony.foodExport ??= 0
    colony.storedShipProd ??= 0
    colony.storedBuildProd ??= colony.storedProd ?? 0
    colony.storedDefProd ??= 0
  }
  for (const empire of parsed.empires) {
    empire.designs = (empire.designs ?? []).map((design) => normalizeDesign(design))
    empire.traitIds ??= []
    empire.freighters ??= { total: 5, inUse: 0 }
    empire.freighters.total ??= 5
    empire.freighters.inUse ??= 0
    if (!empire.bonuses) {
      if (empire.factionId === 'custom') empire.bonuses = bonusesFromTraits(empire.traitIds)
      else if (empire.factionId in FACTION_BY_ID) empire.bonuses = { ...FACTION_BY_ID[empire.factionId as keyof typeof FACTION_BY_ID].bonuses }
      else empire.bonuses = { growth: 1, industry: 1, research: 1, combat: 1, diplomacy: 1, food: 1 }
    }
    empire.portraitId = factionPortraitId(
      empire.factionId,
      empire.portraitId ?? (empire.factionId === 'custom' ? parsed.options.customRace?.portraitId : undefined),
    )
  }
  for (const fleet of parsed.fleets) {
    fleet.ships = fleet.ships.map(hydrateShip)
    fleet.admiralId ??= null
    fleet.splitHold ??= false
  }
  if (parsed.combat) {
    parsed.combat.riftBattle ??= false
    parsed.combat.activeShipId ??= parsed.combat.selectedShipId
    parsed.combat.targetShipId ??= null
    parsed.combat.initiativeOrder ??= parsed.combat.ships.map((s) => s.id)
    parsed.combat.round ??= 1
    parsed.combat.lastFx ??= null
    parsed.combat.fxSeq ??= 0
    parsed.combat.obstacles ??= []
    parsed.combat.ships = parsed.combat.ships.map((ship) => ({
      ...ship,
      unitKind: ship.unitKind ?? 'ship',
      accuracy: ship.accuracy ?? 0.82,
      ecm: ship.ecm ?? 0,
      armor: ship.armor ?? 0,
      cloaked: ship.cloaked ?? false,
      cloakReady: ship.cloakReady ?? false,
      repair: ship.repair ?? 0,
      tractor: ship.tractor ?? false,
      immobilized: ship.immobilized ?? false,
      firstStrike: ship.firstStrike ?? false,
      moveLeft: ship.moveLeft ?? ship.move,
      mounts: (ship.mounts ?? []).map((mount) => ({
        ...mount,
        count: mount.count ?? 1,
        shots: mount.shots ?? mount.count ?? 1,
        mods: mount.mods ?? [],
        armorPiercing: mount.armorPiercing ?? false,
        pointDefense: mount.pointDefense ?? false,
        arc360: mount.arc360 ?? false,
        autoFire: mount.autoFire ?? false,
        beam: mount.beam ?? false,
      })),
      chassisStyle: ship.chassisStyle ?? 0,
      initiative: ship.initiative ?? ship.move * 10,
      acted: ship.acted ?? false,
    }))
  }
  if (parsed.assault) parsed.assault.planetaryShield ??= 0
  return parsed
}

export const SAVE_KEY = 'spaceforce-save-v1'
