import { GNN_EVENT_CHANCE, type GnnEventKind } from '../data'
import { colonyAt, empireById, empireGross, starById } from './query'
import { Rng } from './rng'
import type { GameState } from './types'

function enqueue(state: GameState, kind: GnnEventKind | 'news', title: string, text: string, starId?: string): void {
  state.gnnQueue.push({ kind, title, text, starId })
}

export function enqueueNews(state: GameState, title: string, text: string, starId?: string): void {
  enqueue(state, 'news', title, text, starId)
}

function pickVictim(state: GameState, rng: Rng, bad: boolean): string | null {
  const living = state.empires.filter((empire) => state.colonies.filter((colony) => colony.ownerId === empire.id).length > 4)
  if (living.length === 0) return null
  const weights = living.map((empire) => {
    const gross = Math.max(1, empireGross(state, empire.id))
    return bad ? gross * gross : 1 / (gross * gross)
  })
  const total = weights.reduce((sum, n) => sum + n, 0)
  let roll = rng.next() * total
  for (let i = 0; i < living.length; i += 1) {
    roll -= weights[i]!
    if (roll <= 0) return living[i]!.id
  }
  return living[living.length - 1]!.id
}

function applyEvent(state: GameState, kind: GnnEventKind, rng: Rng): void {
  if (kind === 'councilWarn') {
    enqueue(state, kind, 'Council Watch', 'GNN analysts warn that a Galactic Council session may be approaching.')
    return
  }
  const bad = kind === 'plague' || kind === 'mineralPoor' || kind === 'comet' || kind === 'monster' || kind === 'rebellion'
  const victimId = pickVictim(state, rng, bad)
  if (!victimId) return
  const colonies = state.colonies.filter((colony) => colony.ownerId === victimId)
  if (kind === 'boom') {
    const empire = empireById(state, victimId)
    if (!empire) return
    const gift = Math.max(50, state.turn * 10)
    empire.treasury += gift
    enqueue(state, kind, 'Economic Boom', `${empire.name} receives a merchant donation of ${gift} BC.`)
    return
  }
  if (colonies.length === 0) return
  const colony = rng.pick(colonies)
  const star = starById(state, colony.starId)
  if (kind === 'plague') {
    colony.plague = rng.int(6, 12)
    enqueue(state, kind, 'Plague Outbreak', `A plague has struck ${colony.name}. Population will fall until the outbreak burns out.`, colony.starId)
    return
  }
  if (kind === 'mineralRich' && star?.planet && star.planet.special !== 'rich' && star.planet.special !== 'ultraRich') {
    star.planet.special = 'rich'
    enqueue(state, kind, 'Mineral Survey', `${colony.name} is now rated Rich in minerals.`, colony.starId)
    return
  }
  if (kind === 'mineralPoor' && star?.planet && star.planet.special !== 'poor' && star.planet.special !== 'ultraPoor') {
    star.planet.special = 'poor'
    enqueue(state, kind, 'Depleted World', `${colony.name} minerals have been exhausted.`, colony.starId)
    return
  }
  if (kind === 'rebellion') {
    colony.rebels = Math.max(colony.rebels, Math.floor(colony.pop / 2))
    enqueue(state, kind, 'Colony Rebellion', `${colony.name} has erupted in rebellion.`, colony.starId)
    return
  }
  if (kind === 'comet') {
    state.comet = { starId: colony.starId, turns: rng.int(7, 15), hp: rng.int(400, 600) }
    enqueue(state, kind, 'Comet Alert', `A comet is on course for ${colony.name}. Impact in ${state.comet.turns} turns.`, colony.starId)
    return
  }
  if (kind === 'monster') {
    colony.pop = Math.max(1, Math.floor(colony.pop * 0.4))
    colony.factories = Math.max(0, Math.floor(colony.factories * 0.5))
    enqueue(state, kind, 'Space Monster', `A space monster ravaged ${colony.name} before vanishing into deep space.`, colony.starId)
  }
}

export function tickComet(state: GameState): void {
  if (!state.comet) return
  const colony = colonyAt(state, state.comet.starId)
  const fleets = state.fleets.filter((fleet) => fleet.starId === state.comet!.starId)
  let damage = 0
  for (const fleet of fleets) {
    for (const [designId, count] of Object.entries(fleet.ships)) {
      if (count <= 0 || designId === 'transport' || designId === 'colony' || designId === 'scout') continue
      damage += designId === 'guardian' ? 0 : 25 * count
    }
  }
  state.comet.hp -= damage
  state.comet.turns -= 1
  if (state.comet.hp <= 0) {
    enqueue(state, 'news', 'Comet Destroyed', 'Defending ships broke up the incoming comet.')
    state.comet = null
    return
  }
  if (state.comet.turns <= 0) {
    if (colony) {
      colony.pop = 0
      colony.factories = 0
      state.colonies = state.colonies.filter((item) => item.starId !== colony.starId)
      enqueue(state, 'comet', 'Comet Impact', `${colony.name} was destroyed by a comet.`, colony.starId)
    }
    state.comet = null
  }
}

export function tickGnn(state: GameState, rng: Rng): void {
  tickComet(state)
  if (state.turn < 50) return
  state.gnnChance += GNN_EVENT_CHANCE[state.difficulty] ?? 0.015
  if (!rng.chance(state.gnnChance)) return
  const unused = (['plague', 'mineralRich', 'mineralPoor', 'comet', 'monster', 'rebellion', 'boom', 'councilWarn'] as GnnEventKind[]).filter(
    (kind) => !state.gnnUsed.includes(kind),
  )
  if (unused.length === 0) return
  const kind = rng.pick(unused)
  state.gnnUsed.push(kind)
  state.gnnChance = 0
  applyEvent(state, kind, rng)
}

export function flushGnn(state: GameState): void {
  if (!state.pendingGnn && state.gnnQueue.length > 0) state.pendingGnn = state.gnnQueue.shift() ?? null
}

export function ackGnn(state: GameState): void {
  state.pendingGnn = state.gnnQueue.shift() ?? null
}

export function maybeDiplomaticNews(state: GameState, rng: Rng): void {
  if (rng.chance(0.04)) {
    const leader = [...state.empires].sort((a, b) => empireGross(state, b.id) - empireGross(state, a.id))[0]
    if (leader) enqueue(state, 'news', 'GNN Bulletin', `${leader.name} currently leads the galaxy in industrial output.`)
  }
}
