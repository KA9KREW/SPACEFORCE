import { EVENT_BY_ID } from '../data'
import type { GameState, NewsItem } from './types'

export function pushNews(
  state: GameState,
  eventId: string,
  extras?: Partial<Pick<NewsItem, 'body' | 'impact' | 'title' | 'payload' | 'choices'>>,
) {
  const def = EVENT_BY_ID[eventId]
  if (!def) return
  if (def.once && state.firedEvents.includes(eventId)) return
  const item: NewsItem = {
    id: `news-${state.nextId++}`,
    turn: state.turn,
    eventId,
    title: extras?.title ?? def.title,
    ticker: def.ticker,
    body: extras?.body ?? def.body,
    impact: extras?.impact ?? def.impact,
    choices: extras?.choices ?? def.choices ?? [],
    resolved: !(extras?.choices ?? def.choices)?.length,
    choiceId: null,
    payload: extras?.payload ?? {},
  }
  if (def.once) state.firedEvents.push(eventId)
  state.newsLog.unshift(item)
  if (state.newsLog.length > 40) state.newsLog.length = 40
  if (!state.pendingNews) state.pendingNews = item
  else state.newsQueue.push(item)
}

export function dismissNews(state: GameState) {
  if (state.pendingNews && !state.pendingNews.resolved && state.pendingNews.choices.length > 0) return
  state.pendingNews = state.newsQueue.shift() ?? null
}

export function markNewsResolved(state: GameState, choiceId: string | null) {
  if (!state.pendingNews) return
  state.pendingNews.resolved = true
  state.pendingNews.choiceId = choiceId
  const logged = state.newsLog.find((n) => n.id === state.pendingNews?.id)
  if (logged) {
    logged.resolved = true
    logged.choiceId = choiceId
  }
}
