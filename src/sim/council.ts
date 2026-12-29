import { applyCouncilVoteRelations, getLink, shareFinalWarTech } from './diplomacy'
import { colonyRebelling, empireById } from './query'
import { Rng } from './rng'
import type { CouncilState, GameState } from './types'

export function empireVotes(state: GameState, empireId: string): number {
  const pop = state.colonies
    .filter((colony) => colony.ownerId === empireId && !colonyRebelling(colony))
    .reduce((sum, colony) => sum + colony.pop, 0)
  if (pop <= 0) return 0
  return Math.ceil(pop / 100)
}

export function habitableStars(state: GameState): number {
  return state.stars.filter((star) => star.planet).length
}

export function colonizedHabitable(state: GameState): number {
  return state.colonies.filter((colony) => state.stars.find((star) => star.id === colony.starId)?.planet).length
}

export function livingEmpires(state: GameState): string[] {
  return state.empires.filter((empire) => state.colonies.some((colony) => colony.ownerId === empire.id)).map((empire) => empire.id)
}

export function shouldConveneCouncil(state: GameState): boolean {
  if (state.finalWar || state.winnerId) return false
  const living = livingEmpires(state)
  if (living.length < 3) return false
  const need = Math.floor((habitableStars(state) * 2) / 3)
  if (!state.council.convened) return colonizedHabitable(state) >= need
  return state.year % 25 === 0 && state.year !== state.council.lastYear
}

function difficultyVoteBonus(state: GameState): number {
  if (state.difficulty === 'simple') return 12.5
  if (state.difficulty === 'easy') return 10
  if (state.difficulty === 'average') return 7.5
  if (state.difficulty === 'hard') return 5
  return 2.5
}

function ownsAncient(state: GameState, empireId: string): boolean {
  if (!state.ancientStarId) return false
  return state.colonies.some((colony) => colony.starId === state.ancientStarId && colony.ownerId === empireId)
}

function voteChance(state: GameState, voterId: string, candidateId: string): number {
  const relations = getLink(state, voterId, candidateId).relations
  let chance = (relations / 100) * 40
  if (getLink(state, voterId, candidateId).lastVote === candidateId) chance += 60
  if (ownsAncient(state, candidateId)) chance += 20
  if (empireById(state, candidateId)?.raceId === 'terran') chance += 20
  if (candidateId === state.playerId) chance += difficultyVoteBonus(state)
  return chance
}

export function aiCouncilVote(state: GameState, voterId: string, candidates: [string, string], rng: Rng): string | null {
  const [first, second] = candidates
  if (voterId === first || voterId === second) return voterId
  const alliedFirst = getLink(state, voterId, first).treaty === 'alliance'
  const alliedSecond = getLink(state, voterId, second).treaty === 'alliance'
  if (alliedFirst && !alliedSecond) return first
  if (alliedSecond && !alliedFirst) return second
  const warFirst = getLink(state, voterId, first).treaty === 'war'
  const warSecond = getLink(state, voterId, second).treaty === 'war'
  if (warFirst && !warSecond) return second
  if (warSecond && !warFirst) return first
  const roll1 = rng.int(1, 100)
  const chance1 = voteChance(state, voterId, first)
  if (chance1 >= 0 && roll1 <= chance1) return first
  if (chance1 < 0 && roll1 <= -chance1) return second
  const roll2 = rng.int(1, 100)
  const chance2 = voteChance(state, voterId, second)
  if (chance2 >= 0 && roll2 <= chance2) return second
  if (chance2 < 0 && roll2 <= -chance2) return first
  return null
}

export function tallyCouncil(state: GameState, council: CouncilState): void {
  const totals: Record<string, number> = { [council.candidateIds[0]]: 0, [council.candidateIds[1]]: 0 }
  let cast = 0
  for (const empire of state.empires) {
    const votes = empireVotes(state, empire.id)
    cast += votes
    const pick = council.votes[empire.id]
    if (pick && totals[pick] !== undefined) totals[pick] += votes
  }
  council.totals = totals
  council.needed = Math.floor((cast * 2) / 3)
  const [a, b] = council.candidateIds
  if ((totals[a] ?? 0) >= council.needed) council.winnerId = a
  else if ((totals[b] ?? 0) >= council.needed) council.winnerId = b
  else council.winnerId = null
}

export function openCouncil(state: GameState, rng: Rng): void {
  const ranked = livingEmpires(state)
    .map((id) => ({ id, votes: empireVotes(state, id) }))
    .sort((a, b) => b.votes - a.votes)
  if (ranked.length < 2) return
  const candidates: [string, string] = [ranked[0]!.id, ranked[1]!.id]
  const council: CouncilState = {
    candidateIds: candidates,
    votes: {},
    totals: {},
    needed: 0,
    playerVoted: false,
    winnerId: null,
  }
  for (const empire of state.empires) {
    if (!livingEmpires(state).includes(empire.id)) continue
    if (empire.isPlayer) continue
    council.votes[empire.id] = aiCouncilVote(state, empire.id, candidates, rng)
  }
  tallyCouncil(state, council)
  state.pendingCouncil = council
  state.council.convened = true
  state.council.lastYear = state.year
  state.gnnQueue.push({
    kind: 'councilWarn',
    title: 'Galactic Council',
    text: `The Galactic Council convenes. ${empireById(state, candidates[0])?.name} and ${empireById(state, candidates[1])?.name} are nominated.`,
  })
}

export function castPlayerVote(state: GameState, candidateId: string | null): void {
  const council = state.pendingCouncil
  if (!council) return
  council.votes[state.playerId] = candidateId
  council.playerVoted = true
  applyCouncilVoteRelations(state, state.playerId, candidateId, council.candidateIds)
  for (const empire of state.empires) {
    const pick = council.votes[empire.id] ?? null
    for (const other of state.empires) {
      if (other.id === empire.id) continue
      getLink(state, empire.id, other.id).lastVote = pick
    }
  }
  tallyCouncil(state, council)
  const winner = council.winnerId
  state.pendingCouncil = null
  if (!winner) return
  if (winner === state.playerId) {
    state.winnerId = winner
    state.victoryKind = 'diplomatic'
    return
  }
  state.pendingCouncilVerdict = { winnerId: winner }
}

export function resolveCouncilVerdict(state: GameState, accept: boolean): void {
  const pending = state.pendingCouncilVerdict
  state.pendingCouncilVerdict = null
  if (!pending) return
  if (accept) {
    state.winnerId = pending.winnerId
    state.victoryKind = 'councilLoss'
    return
  }
  shareFinalWarTech(state)
  state.finalWar = true
  state.events.push({
    id: `final-war-${state.turn}`,
    turn: state.turn,
    text: 'The New Republic declares Final War. Diplomacy is closed.',
  })
}

export function checkVictory(state: GameState): void {
  if (state.winnerId) return
  const living = livingEmpires(state)
  const playerAlive = living.includes(state.playerId)
  if (!playerAlive && state.pendingColonize) return
  if (!playerAlive) {
    state.winnerId = living[0] ?? null
    state.victoryKind = 'defeat'
    return
  }
  if (living.length === 1 && living[0] === state.playerId) {
    state.winnerId = state.playerId
    state.victoryKind = 'conquest'
  }
}

export function empireScore(state: GameState, empireId: string): number {
  const empire = empireById(state, empireId)
  const pop = state.colonies.filter((colony) => colony.ownerId === empireId).reduce((sum, colony) => sum + colony.pop, 0)
  const colonies = state.colonies.filter((colony) => colony.ownerId === empireId).length
  const techs = empire?.tech.known.length ?? 0
  return pop * 2 + colonies * 25 + techs * 8 + Math.floor((empire?.treasury ?? 0) / 10)
}

export function campaignScore(state: GameState): number {
  return empireScore(state, state.playerId)
}
