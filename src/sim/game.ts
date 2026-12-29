import { generateGame } from './galaxy'
import { autoReserveEco, rebalanceSliders } from './colony'
import { orderFleet, recallFleet, redirectFleet } from './fleet'
import { acceptColonize, cloneState, endTurn, resumeAfterUi, resumeTurn, sanitizeLoadedGame } from './turn'
import {
  answerAudience,
  breakTreaty,
  declareWar,
  exchangeTech,
  getLink,
  demandTribute,
  giveTribute,
  greeting,
  offerTrade,
  proposeTreaty,
  threaten,
} from './diplomacy'
import { finishSabotage, finishSteal, setSpyMission, setSpySpend, skipCovert } from './espionage'
import { ackGnn } from './events'
import { castPlayerVote, resolveCouncilVerdict } from './council'
import { canReach, colonyAt, designWarp, empireById, fleetWarp, starById } from './query'
import { canFitDesign, quoteDesign } from './design'
import { equalizeResearch, rebalanceResearch } from './research'
import { availableProjects } from './techEffects'
import { resolveBombardment } from './bombard'
import {
  ackBattleReport,
  advanceAi,
  aiAct,
  autoResolveBattle,
  doneStack,
  fireAt,
  moveStack,
  retreatStack,
  activateSpecial,
  waitStack,
} from './combat'
import type { Command, GameState, NewGameOptions } from './types'
import { MAX_DESIGNS } from '../data'

export function createGame(options: NewGameOptions): GameState {
  return generateGame(options)
}

function afterCombat(state: GameState, advance = true): GameState {
  if (state.pendingBattle && !state.pendingBattle.done && advance) advanceAi(state)
  // Battles often end during AI resolution (missile impacts, the 50-round
  // timeout, the last enemy ship dying on the AI's turn). Resume the
  // interrupted turn whenever combat is no longer waiting on the player.
  if (state.pendingBattle || state.pendingBattleReport) return state
  return resumeTurn(state)
}

export function applyCommand(state: GameState, command: Command): GameState {
  if (command.type === 'endTurn') return endTurn(state)
  if (command.type === 'colonize') return acceptColonize(state, command.accept, command.name)
  const next = cloneState(state)
  switch (command.type) {
    case 'selectStar':
      next.selectedStarId = command.starId
      return next
    case 'setSlider': {
      const colony = colonyAt(next, command.starId)
      if (colony && colony.ownerId === next.playerId && !colony.locks[command.slider]) {
        rebalanceSliders(colony, command.slider, command.value)
        if (command.slider !== 'eco') autoReserveEco(next, colony)
      }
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
    case 'recallFleet':
      recallFleet(next, command.fleetId)
      return next
    case 'redirectFleet':
      redirectFleet(next, command.fleetId, command.destStarId)
      return next
    case 'sendTransports': {
      const from = colonyAt(next, command.fromStarId)
      const toStar = starById(next, command.toStarId)
      const to = colonyAt(next, command.toStarId)
      if (!from || !toStar || from.ownerId !== next.playerId) return next
      const moving = Math.max(0, Math.min(from.pop - 1, Math.floor(command.pop)))
      if (moving <= 0) return next
      if (to && to.ownerId === next.playerId) {
        from.pop -= moving
        to.pop += moving
        const dest = starById(next, to.starId)
        if (dest?.planet && to.pop > dest.planet.maxPop) {
          from.pop += to.pop - dest.planet.maxPop
          to.pop = dest.planet.maxPop
        }
        return next
      }
      if (!to || to.ownerId === next.playerId) return next
      const origin = starById(next, from.starId)
      if (!origin) return next
      from.pop -= moving
      const fleet = {
        id: `trans-${next.turn}-${next.fleets.length}`,
        ownerId: next.playerId,
        starId: null as string | null,
        destStarId: to.starId,
        fromStarId: from.starId,
        x: origin.x,
        y: origin.y,
        ships: { transport: moving },
        remaining: 1,
        speed: 1,
        arrived: false,
      }
      if (!canReach(next, { ...fleet, starId: from.starId, destStarId: null }, toStar)) {
        from.pop += moving
        return next
      }
      fleet.speed = fleetWarp(next, { ...fleet, starId: from.starId })
      fleet.remaining = Math.max(1, Math.ceil(Math.hypot(origin.x - toStar.x, origin.y - toStar.y) / Math.max(1, fleet.speed)))
      next.fleets.push(fleet)
      void designWarp
      return next
    }
    case 'transferReserve': {
      const colony = colonyAt(next, command.starId)
      const empire = empireById(next, next.playerId)
      if (!colony || !empire || colony.ownerId !== empire.id) return next
      const amount = Math.max(0, Math.min(empire.treasury, Math.floor(command.amount)))
      empire.treasury -= amount
      colony.reserve += amount
      autoReserveEco(next, colony)
      return next
    }
    case 'setTax': {
      const empire = empireById(next, next.playerId)
      if (empire) empire.taxRate = Math.max(0, Math.min(0.2, command.rate))
      return next
    }
    case 'setResearchSlider': {
      const empire = empireById(next, next.playerId)
      if (empire) rebalanceResearch(empire, command.field, command.value)
      return next
    }
    case 'toggleResearchLock': {
      const empire = empireById(next, next.playerId)
      if (empire) empire.tech.locks[command.field] = !empire.tech.locks[command.field]
      return next
    }
    case 'equalizeResearch': {
      const empire = empireById(next, next.playerId)
      if (empire) equalizeResearch(empire)
      return next
    }
    case 'setProject': {
      const empire = empireById(next, next.playerId)
      if (!empire) return next
      const options = availableProjects(empire, command.field)
      if (options.some((tech) => tech.id === command.techId) || command.techId.startsWith('advanced:')) {
        empire.tech.project[command.field] = command.techId
      }
      return next
    }
    case 'ackTech': {
      next.pendingTech = next.techQueue.shift() ?? null
      return next
    }
    case 'ackSalvage': {
      next.pendingSalvage = null
      return resumeTurn(next)
    }
    case 'saveDesign': {
      const empire = empireById(next, next.playerId)
      if (!empire || !canFitDesign(empire)) return next
      const id = `des-${next.turn}-${empire.designs.length}-${next.rngState % 997}`
      const design = quoteDesign(empire, command.draft, id)
      if (!design.legal) return next
      empire.designs.push(design)
      return next
    }
    case 'scrapDesign': {
      const empire = empireById(next, next.playerId)
      if (!empire) return next
      const design = empire.designs.find((item) => item.id === command.designId)
      if (!design) return next
      if (empire.designs.length <= 1) return next
      let refund = 0
      for (const fleet of next.fleets) {
        if (fleet.ownerId !== empire.id) continue
        const count = fleet.ships[design.id] ?? 0
        refund += Math.floor(design.cost * count * 0.25)
        delete fleet.ships[design.id]
      }
      empire.treasury += refund
      empire.designs = empire.designs.filter((item) => item.id !== design.id)
      next.fleets = next.fleets.filter((fleet) => Object.values(fleet.ships).some((n) => n > 0))
      for (const colony of next.colonies) {
        if (colony.ownerId === empire.id && colony.buildDesignId === design.id) colony.buildDesignId = empire.designs[0]?.id ?? ''
      }
      return next
    }
    case 'combatMove':
      if (next.pendingBattle?.activeId === command.stackId) moveStack(next, command.stackId, command.x, command.y)
      return afterCombat(next)
    case 'combatFire':
      if (next.pendingBattle?.activeId === command.stackId) fireAt(next, command.stackId, command.targetId)
      return afterCombat(next)
    case 'combatWait':
      if (next.pendingBattle?.activeId === command.stackId) waitStack(next, command.stackId)
      return afterCombat(next)
    case 'combatRetreat':
      if (next.pendingBattle?.activeId === command.stackId) retreatStack(next, command.stackId)
      return afterCombat(next)
    case 'combatDone':
      if (next.pendingBattle?.activeId === command.stackId) doneStack(next, command.stackId)
      return afterCombat(next)
    case 'combatSpecial':
      if (next.pendingBattle?.activeId === command.stackId) activateSpecial(next, command.stackId, command.special, command.targetId)
      return afterCombat(next)
    case 'combatAuto':
      if (next.pendingBattle) aiAct(next)
      return afterCombat(next)
    case 'combatStep':
      if (next.pendingBattle && !next.pendingBattle.done) aiAct(next)
      return afterCombat(next, false)
    case 'combatResumeAi':
      return afterCombat(next, true)
    case 'combatResolve':
      if (next.pendingBattle) autoResolveBattle(next)
      return afterCombat(next)
    case 'ackBattleReport':
      ackBattleReport(next)
      return resumeTurn(next)
    case 'bombard': {
      const pending = next.pendingBombard
      next.pendingBombard = null
      if (pending && !next.settledStars.includes(pending.starId)) next.settledStars.push(pending.starId)
      if (pending && command.accept) resolveBombardment(next, pending.starId, pending.attackerId)
      return resumeTurn(next)
    }
    case 'ackInvasion': {
      const report = next.pendingInvasion
      next.pendingInvasion = null
      if (report?.captured && report.attackerId === next.playerId && report.salvage.length > 0) {
        const attacker = empireById(next, report.attackerId)
        next.pendingSalvage = {
          techs: [...report.salvage],
          raceId: attacker?.raceId ?? next.empires.find((empire) => empire.isPlayer)!.raceId,
        }
        return next
      }
      return resumeTurn(next)
    }
    case 'setSecurity': {
      const empire = empireById(next, next.playerId)
      if (empire) empire.securityPct = Math.max(0, Math.min(20, Math.round(command.pct)))
      return next
    }
    case 'setSpySpend':
      setSpySpend(next, command.targetId, command.pct)
      return next
    case 'setSpyMission':
      setSpyMission(next, command.targetId, command.mission)
      return next
    case 'openAudience': {
      if (next.finalWar) return next
      const target = empireById(next, command.targetId)
      if (!target) return next
      const link = getLink(next, target.id, next.playerId)
      next.pendingAudience = {
        fromId: target.id,
        toId: next.playerId,
        kind: 'greeting',
        text: greeting(target, link.relations),
      }
      return next
    }
    case 'closeAudience':
      next.pendingAudience = null
      return resumeAfterUi(next)
    case 'proposeTreaty': {
      const text = proposeTreaty(next, next.playerId, command.targetId, command.treaty)
      if (next.pendingAudience) next.pendingAudience = { ...next.pendingAudience, text }
      return next
    }
    case 'breakTreaty': {
      const text = breakTreaty(next, next.playerId, command.targetId, command.what)
      if (next.pendingAudience) next.pendingAudience = { ...next.pendingAudience, text }
      return next
    }
    case 'declareWar':
      declareWar(next, next.playerId, command.targetId)
      if (next.pendingAudience) next.pendingAudience = { ...next.pendingAudience, kind: 'war', text: 'You declare war.' }
      return next
    case 'offerTrade': {
      const text = offerTrade(next, next.playerId, command.targetId, command.amount)
      if (next.pendingAudience) next.pendingAudience = { ...next.pendingAudience, text }
      return next
    }
    case 'exchangeTech': {
      const text = exchangeTech(next, next.playerId, command.targetId, command.giveId, command.takeId)
      if (next.pendingAudience) next.pendingAudience = { ...next.pendingAudience, text }
      return next
    }
    case 'giveTribute': {
      const text = giveTribute(next, next.playerId, command.targetId, command.bc, command.techId)
      if (next.pendingAudience) next.pendingAudience = { ...next.pendingAudience, text }
      return next
    }
    case 'demandTribute': {
      const text = demandTribute(next, next.playerId, command.targetId)
      if (next.pendingAudience) next.pendingAudience = { ...next.pendingAudience, text }
      return next
    }
    case 'threaten': {
      const text = threaten(next, next.playerId, command.targetId)
      if (next.pendingAudience) next.pendingAudience = { ...next.pendingAudience, text }
      return next
    }
    case 'answerAudience':
      answerAudience(next, command.accept)
      return resumeAfterUi(next)
    case 'voteCouncil':
      castPlayerVote(next, command.candidateId)
      return resumeAfterUi(next)
    case 'councilVerdict':
      resolveCouncilVerdict(next, command.accept)
      return resumeAfterUi(next)
    case 'ackGnn':
      ackGnn(next)
      return resumeAfterUi(next)
    case 'ackSpy':
      next.pendingSpy = next.spyQueue.shift() ?? null
      return resumeAfterUi(next)
    case 'chooseSabotage':
      finishSabotage(next, command.starId, command.mode)
      return resumeAfterUi(next)
    case 'chooseSteal':
      finishSteal(next, command.field)
      return resumeAfterUi(next)
    case 'skipCovert':
      skipCovert(next)
      return resumeAfterUi(next)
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
    if (parsed?.version !== 3 || !Array.isArray(parsed.stars) || !Array.isArray(parsed.empires)) return null
    parsed.settledStars ??= []
    parsed.techQueue ??= []
    parsed.pendingSalvage ??= null
    parsed.pendingBattleReport ??= null
    if (parsed.pendingBattle) parsed.pendingBattle.basesAtStart ??= 0
    parsed.midTurn ??= false
    parsed.links ??= {}
    parsed.gnnQueue ??= []
    parsed.spyQueue ??= []
    parsed.gnnUsed ??= []
    parsed.council ??= { convened: false, lastYear: 0 }
    for (const colony of parsed.colonies ?? []) {
      colony.shieldPaid ??= 0
      colony.planetShield ??= 0
      colony.baseProgress ??= 0
      colony.factoryProgress ??= 0
      colony.refitPaid ??= 0
      colony.upgradePaid ??= 0
      colony.atmoPaid ??= 0
      colony.soilPaid ??= 0
      colony.relocStarId ??= null
      colony.reserve ??= 0
    }
    for (const empire of parsed.empires ?? []) {
      empire.intel ??= {}
    }
    for (const colony of parsed.colonies ?? []) {
      const empire = parsed.empires.find((item) => item.id === colony.ownerId)
      if (!empire) continue
      colony.factoryControls ??= 0
      colony.baseFit ??= 0
    }
    const extra = parsed as GameState & Record<string, unknown>
    delete extra.zoom
    delete extra.camera
    delete extra.combatZoom
    delete extra.galaxyZoom
    delete extra.galaxyCamera
    delete extra.combatCamera
    delete extra.viewZoom
    return sanitizeLoadedGame(parsed)
  } catch (error) {
    console.error('Failed to load spaceforce-moo1-save-v3', error)
    return null
  }
}

export const SAVE_KEY = 'spaceforce-moo1-save-v3'

export { MAX_DESIGNS }
