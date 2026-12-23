import type { GameState } from './types'

export function nextId(state: GameState, prefix: string): string {
  const id = `${prefix}-${state.nextId}`
  state.nextId += 1
  return id
}

export function cloneState(state: GameState): GameState {
  return structuredClone(state)
}
