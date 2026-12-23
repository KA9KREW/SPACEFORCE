import type { GameState, TurnSummaryItem, TurnSummaryKind } from './types'

export function clearTurnSummary(state: GameState) {
  state.turnSummary = []
}

export function pushSummary(
  state: GameState,
  kind: TurnSummaryKind,
  text: string,
  extra?: Partial<Omit<TurnSummaryItem, 'id' | 'kind' | 'text'>>,
) {
  state.turnSummary.push({
    id: `sum-${state.nextId++}`,
    kind,
    text,
    starId: extra?.starId ?? null,
    planetId: extra?.planetId ?? null,
    colonyId: extra?.colonyId ?? null,
    fleetId: extra?.fleetId ?? null,
    open: extra?.open ?? null,
  })
  if (state.turnSummary.length > 24) state.turnSummary.shift()
}

export function dismissSummary(state: GameState) {
  state.turnSummary = []
}
