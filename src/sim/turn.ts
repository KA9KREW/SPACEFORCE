import { tickColony } from './colony'
import { detectCombats } from './combat'
import { mergeIdleFleets, tickFleets } from './fleet'
import { checkEnd, maybeOfferAssault } from './assault'
import { aiAssaultIfPresent, runAiEmpire, runRemnants } from './ai'
import { tickResearch } from './research'
import { empireById, logLine } from './query'
import { tickDiplomacy } from './diplomacy'
import { tickPlagues, tickRandomEvents } from './events'
import { tickMonsters } from './monsters'
import type { GameState } from './types'

export function endTurn(state: GameState) {
  if (state.phase !== 'galaxy') return
  const player = empireById(state, state.playerEmpireId)
  for (const colony of state.colonies.filter((c) => c.empireId === player.id)) tickColony(state, colony)
  tickResearch(state, player.id)
  for (const empire of state.empires) {
    if (empire.isPlayer || !empire.alive) continue
    runAiEmpire(state, empire)
  }
  runRemnants(state)
  tickMonsters(state)
  tickFleets(state)
  mergeIdleFleets(state)
  detectCombats(state)
  if ((state.phase as string) === 'combat') {
    state.turn += 1
    return
  }
  maybeOfferAssault(state)
  if ((state.phase as string) === 'assault') {
    state.turn += 1
    return
  }
  aiAssaultIfPresent(state)
  tickDiplomacy(state)
  tickPlagues(state)
  tickRandomEvents(state)
  state.turn += 1
  state.phase = checkEnd(state)
  if (state.phase === 'galaxy') logLine(state, `Turn ${state.turn} begins.`)
}
