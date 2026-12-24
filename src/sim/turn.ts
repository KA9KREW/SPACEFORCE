import { tickColony, tickFreighters } from './colony'
import { detectCombats } from './combat'
import { mergeIdleFleets, scanPlayerColonizePrompts, tickFleets } from './fleet'
import { checkEnd, maybeOfferAssault } from './assault'
import { aiAssaultIfPresent, runAiEmpire, runRemnants } from './ai'
import { tickResearch } from './research'
import { empireById, logLine } from './query'
import { tickDiplomacy } from './diplomacy'
import { tickEvents, tickPlagues } from './events'
import { tickEspionage } from './espionage'
import { tickInvaders } from './invaders'
import { tickLeaderUpkeep } from './leaders'
import { tickMonsters } from './monsters'
import { clearTurnSummary } from './summary'
import type { GameState } from './types'

export function endTurn(state: GameState) {
  if (state.phase !== 'galaxy') return
  if (state.pendingNews && state.pendingNews.choices.length > 0 && !state.pendingNews.resolved) return
  clearTurnSummary(state)
  const player = empireById(state, state.playerEmpireId)
  for (const colony of state.colonies.filter((c) => c.empireId === player.id)) tickColony(state, colony)
  tickResearch(state, player.id)
  tickLeaderUpkeep(state)
  tickEspionage(state)
  for (const empire of state.empires) {
    if (empire.isPlayer || !empire.alive) continue
    runAiEmpire(state, empire)
  }
  runRemnants(state)
  tickFreighters(state)
  tickFleets(state)
  tickMonsters(state)
  tickInvaders(state)
  mergeIdleFleets(state)
  detectCombats(state)
  const playerCombatOpen = (state.phase as string) === 'combat' || Boolean(state.combat?.playerInvolved && !state.combat.winnerEmpireId)
  if (!playerCombatOpen) maybeOfferAssault(state)
  aiAssaultIfPresent(state)
  tickDiplomacy(state)
  tickPlagues(state)
  tickEvents(state)
  state.turn += 1
  if (state.combat?.playerInvolved && !state.combat.winnerEmpireId) {
    state.phase = 'combat'
    return
  }
  if (state.assault?.playerInvolved && !state.assault.resolved) {
    state.phase = 'assault'
    return
  }
  const ended = checkEnd(state)
  if ((state.phase as string) !== 'crisis') state.phase = ended
  if (state.phase === 'galaxy') {
    scanPlayerColonizePrompts(state)
    logLine(state, `Turn ${state.turn} begins.`)
  }
}
