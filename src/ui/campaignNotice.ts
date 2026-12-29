import type { GameState } from '../sim'

export type CampaignNotice = 'tech' | 'salvage' | 'spy' | 'gnn' | null

export function campaignNotice(state: GameState): CampaignNotice {
  if (state.pendingTech) return 'tech'
  if (state.pendingSalvage) return 'salvage'
  if (state.pendingSteal || state.pendingSabotage || state.pendingSpy) return 'spy'
  if (state.pendingGnn && !state.pendingCouncil) return 'gnn'
  return null
}
