import { MILESTONES, type MilestoneId } from '../data'
import { pushSummary } from './summary'
import type { GameState, NewsChoice, NewsItem } from './types'

const MAJOR_MILESTONES = new Set<MilestoneId>([
  'warDeclared',
  'monsterSighting',
  'vaultConquered',
  'councilCalled',
  'riftOpened',
  'riftRaid',
  'crisisVictory',
])

export function enqueueNews(state: GameState, item: NewsItem, modal = true) {
  state.newsLog.unshift(item)
  if (state.newsLog.length > 60) state.newsLog.length = 60
  if (!modal) return
  if (!state.pendingNews) state.pendingNews = item
  else state.newsQueue.push(item)
}

export function pushMilestone(
  state: GameState,
  id: MilestoneId,
  extra?: { body?: string; impact?: string; onceKey?: string; starId?: string },
) {
  const key = extra?.onceKey ?? id
  const repeating =
    id === 'firstContact' ||
    id === 'warDeclared' ||
    id === 'monsterSighting' ||
    id === 'spyBreakthrough' ||
    id === 'spyCaptured' ||
    id === 'riftRaid' ||
    id === 'leaderHired'
  if (!repeating && state.milestones.includes(key)) return
  if (repeating && extra?.onceKey && state.milestones.includes(extra.onceKey)) {
    return
  }
  if (!state.milestones.includes(key)) state.milestones.push(key)
  const def = MILESTONES[id]
  const item: NewsItem = {
    id: `news-${state.nextId++}`,
    turn: state.turn,
    kind: 'milestone',
    sourceId: id,
    title: def.title,
    ticker: def.ticker,
    body: extra?.body ?? def.body,
    impact: extra?.impact ?? def.impact,
    choices: [],
    resolved: true,
  }
  const modal = MAJOR_MILESTONES.has(id)
  enqueueNews(state, item, modal)
  if (!modal && id !== 'campaignOpen') {
    const kind = id === 'spyBreakthrough' || id === 'spyCaptured' ? 'spy' : id === 'firstContact' ? 'diplo' : 'other'
    pushSummary(state, kind, def.title, { starId: extra?.starId ?? null, open: id === 'firstContact' ? 'system' : null })
  }
}

export function pushEventNews(
  state: GameState,
  sourceId: string,
  title: string,
  ticker: string,
  body: string,
  impact: string,
  choices: NewsChoice[] = [],
) {
  const modal = choices.length > 0
  enqueueNews(
    state,
    {
      id: `news-${state.nextId++}`,
      turn: state.turn,
      kind: 'event',
      sourceId,
      title,
      ticker,
      body,
      impact,
      choices,
      resolved: choices.length === 0,
    },
    modal,
  )
  if (!modal) pushSummary(state, 'event', title)
}

export function dismissNews(state: GameState) {
  const pending = state.pendingNews
  if (!pending) return
  if (pending.choices.length > 0 && !pending.resolved) return
  state.pendingNews = state.newsQueue.shift() ?? null
}

export function resolveNewsChoice(state: GameState, choiceId: string) {
  const pending = state.pendingNews
  if (!pending || pending.resolved) return
  if (!pending.choices.some((c) => c.id === choiceId)) return
  pending.resolved = true
}
