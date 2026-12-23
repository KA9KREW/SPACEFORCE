import type { FactionId } from '../data'
import {
  applyCommandList,
  autoDraft,
  BLITZ_P1,
  BLITZ_P2,
  blitzResult,
  defaultRuleset,
  generateBlitzGalaxy,
  isReplayCommand,
  planAiBlitzCommands,
  resolveBlitzTurn,
  type BlitzDraft,
  type BlitzRuleset,
} from './blitz'
import type { Command, GameState } from './types'

export type ReplayPlayer = {
  id: string
  handle: string
  factionId: FactionId
  slot: 0 | 1
}

export type ReplayTurnActions = {
  turn: number
  p1: Command[]
  p2: Command[]
}

export type BlitzReplay = {
  version: 1
  id: string
  seed: number
  ruleset: BlitzRuleset
  players: [ReplayPlayer, ReplayPlayer]
  draft: BlitzDraft
  turnActions: ReplayTurnActions[]
}

export function hashState(state: GameState): string {
  const payload = {
    turn: state.turn,
    rngState: state.rngState,
    phase: state.phase,
    nextId: state.nextId,
    colonies: state.colonies.map((c) => [c.id, c.empireId, round4(c.pop), round4(c.factories), c.starId, c.queue.length]),
    fleets: state.fleets.map((f) => [f.id, f.empireId, f.starId, f.destStarId, f.eta, f.ships.map((s) => [s.id, s.hp, s.hullId])]),
    empires: state.empires.map((e) => [e.id, round4(e.treasury), round4(e.research), e.techs.slice().sort().join(','), e.alive]),
  }
  return fnv1a(stableStringify(payload))
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value)
  if (Array.isArray(value)) return `[${value.map((item) => stableStringify(item)).join(',')}]`
  const obj = value as Record<string, unknown>
  const keys = Object.keys(obj).sort()
  return `{${keys.map((key) => `${JSON.stringify(key)}:${stableStringify(obj[key])}`).join(',')}}`
}

function fnv1a(text: string): string {
  let h = 2166136261
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}

export function factionsFromDraft(draft: BlitzDraft): [FactionId, FactionId] {
  return [draft.picks[0] ?? 'terran', draft.picks[1] ?? 'varkhul']
}

export function createReplayShell(
  seed: number,
  ruleset: BlitzRuleset,
  players: [ReplayPlayer, ReplayPlayer],
  draft: BlitzDraft,
): BlitzReplay {
  return {
    version: 1,
    id: `rpl-${seed.toString(16)}-${ruleset.mode}`,
    seed,
    ruleset,
    players,
    draft,
    turnActions: [],
  }
}

export function initialReplayState(replay: BlitzReplay): GameState {
  const [p1, p2] = factionsFromDraft(replay.draft)
  return generateBlitzGalaxy(replay.seed, p1, p2)
}

export function applyReplayTurn(state: GameState, replay: BlitzReplay, turnIndex: number): GameState {
  const step = replay.turnActions[turnIndex]
  if (!step) return state
  let next = applyCommandList(state, BLITZ_P1, step.p1.filter(isReplayCommand))
  next = applyCommandList(next, BLITZ_P2, step.p2.filter(isReplayCommand))
  return resolveBlitzTurn(next, replay.ruleset)
}

export function reconstructReplay(replay: BlitzReplay, throughTurn = replay.turnActions.length): GameState {
  let state = initialReplayState(replay)
  const limit = Math.max(0, Math.min(throughTurn, replay.turnActions.length))
  for (let i = 0; i < limit; i += 1) state = applyReplayTurn(state, replay, i)
  return state
}

export function replayStateHashes(replay: BlitzReplay): string[] {
  const hashes = [hashState(initialReplayState(replay))]
  let state = initialReplayState(replay)
  for (let i = 0; i < replay.turnActions.length; i += 1) {
    state = applyReplayTurn(state, replay, i)
    hashes.push(hashState(state))
  }
  return hashes
}

export function recordAiBlitzReplay(seed: number, turns = 12, ruleset: BlitzRuleset = defaultRuleset('replay')): BlitzReplay {
  const draft = autoDraft(seed)
  const [p1Faction, p2Faction] = factionsFromDraft(draft)
  const replay = createReplayShell(
    seed,
    ruleset,
    [
      { id: 'caster-p1', handle: 'Caster One', factionId: p1Faction, slot: 0 },
      { id: 'caster-p2', handle: 'Caster Two', factionId: p2Faction, slot: 1 },
    ],
    draft,
  )
  let state = initialReplayState(replay)
  for (let i = 0; i < turns; i += 1) {
    if (blitzResult(state, ruleset)) break
    const p1 = planAiBlitzCommands(state, BLITZ_P1)
    const p2 = planAiBlitzCommands(state, BLITZ_P2)
    replay.turnActions.push({ turn: state.turn, p1, p2 })
    state = applyReplayTurn(state, replay, replay.turnActions.length - 1)
  }
  return replay
}

export function parseReplay(raw: string): BlitzReplay {
  const parsed = JSON.parse(raw) as BlitzReplay
  if (parsed.version !== 1 || !parsed.seed || !parsed.turnActions || !parsed.players) {
    throw new Error('Unsupported replay')
  }
  parsed.ruleset ??= defaultRuleset('replay')
  parsed.draft ??= autoDraft(parsed.seed)
  return parsed
}

export function serializeReplay(replay: BlitzReplay): string {
  return JSON.stringify(replay)
}

export const DEMO_REPLAY_SEED = 0xb1172
export const LOCAL_REPLAY_KEY = 'spaceforce-replays-v1'
export const LOCAL_RATING_KEY = 'spaceforce-glicko-v1'
export const LOCAL_DAILY_KEY = 'spaceforce-daily-v1'
export const LOCAL_HANDLE_KEY = 'spaceforce-handle-v1'
