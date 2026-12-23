import { maybeBroadcastCouncil } from './events'
import { pushNews } from './news'
import { empireById, logLine } from './query'
import type { GameState, TreatyKind } from './types'

export function relKey(a: string, b: string) {
  return a < b ? `${a}|${b}` : `${b}|${a}`
}

export function getRelation(state: GameState, a: string, b: string) {
  if (a === b) return 100
  return state.relations[relKey(a, b)] ?? 0
}

export function setRelation(state: GameState, a: string, b: string, value: number) {
  state.relations[relKey(a, b)] = Math.max(-100, Math.min(100, Math.round(value)))
}

export function hasTreaty(state: GameState, a: string, b: string, kind: TreatyKind) {
  return state.treaties.some((t) => t.kind === kind && ((t.a === a && t.b === b) || (t.a === b && t.b === a)))
}

export function meetEmpire(state: GameState, empireId: string) {
  if (empireId === state.playerEmpireId) return
  if (!state.metEmpireIds.includes(empireId)) {
    state.metEmpireIds.push(empireId)
    const empire = state.empires.find((e) => e.id === empireId)
    if (empire && empire.factionId !== 'ancient' && empire.factionId !== 'monster' && empire.factionId !== 'remnant') {
      logLine(state, `First contact with ${empire.name}.`)
      pushNews(state, 'firstContact', {
        title: `First Contact: ${empire.name}`,
        body: `Translation lattices lock with ${empire.name}. A new flag now has a name, a voice, and a place on the council rolls.`,
        impact: `Diplomatic channels open with ${empire.name}.`,
        payload: { empireId },
      })
    } else if (empire) {
      logLine(state, `Contact: ${empire.name}.`)
    }
  }
}

export function applyDiplomacy(state: GameState, empireId: string, action: 'trade' | 'nap' | 'war' | 'peace') {
  const player = state.playerEmpireId
  if (empireId === player) return
  const other = empireById(state, empireId)
  if (!state.metEmpireIds.includes(empireId) && other.factionId !== 'remnant') return
  const rel = getRelation(state, player, empireId)
  if (action === 'trade') {
    if (rel < -10) return
    if (!hasTreaty(state, player, empireId, 'trade')) state.treaties.push({ a: player, b: empireId, kind: 'trade' })
    setRelation(state, player, empireId, rel + 12)
    empireById(state, player).treasury += 15
    logLine(state, `Trade pact signed with ${other.name}.`)
  } else if (action === 'nap') {
    if (rel < -20) return
    if (!hasTreaty(state, player, empireId, 'nap')) state.treaties.push({ a: player, b: empireId, kind: 'nap' })
    setRelation(state, player, empireId, rel + 8)
    logLine(state, `Non-aggression pact with ${other.name}.`)
  } else if (action === 'war') {
    state.treaties = state.treaties.filter((t) => !((t.a === player && t.b === empireId) || (t.a === empireId && t.b === player)))
    state.treaties.push({ a: player, b: empireId, kind: 'war' })
    setRelation(state, player, empireId, Math.min(rel, -40))
    logLine(state, `War declared on ${other.name}.`)
    pushNews(state, 'warDeclared', {
      title: `War with ${other.name}`,
      body: `The lane treaties with ${other.name} are ash. Fleets are already plotting intercept courses.`,
      impact: `War state is active against ${other.name}.`,
      payload: { empireId },
    })
  } else if (action === 'peace') {
    state.treaties = state.treaties.filter((t) => t.kind !== 'war' || !((t.a === player && t.b === empireId) || (t.a === empireId && t.b === player)))
    setRelation(state, player, empireId, Math.max(rel, -5))
    logLine(state, `Peace restored with ${other.name}.`)
  }
}

export function tickDiplomacy(state: GameState) {
  const player = state.empires.find((e) => e.id === state.playerEmpireId)
  if (!player) return
  for (const colony of state.colonies) {
    if (player.knownStars.includes(colony.starId)) meetEmpire(state, colony.empireId)
  }
  for (const fleet of state.fleets) {
    if (fleet.starId && player.knownStars.includes(fleet.starId)) meetEmpire(state, fleet.empireId)
  }
  if (state.councilCooldown > 0) state.councilCooldown -= 1
}

export function callCouncil(state: GameState) {
  if (state.councilCooldown > 0) return
  const player = state.playerEmpireId
  const voters = state.empires.filter((e) => e.alive && e.factionId !== 'remnant')
  let yes = 0
  for (const empire of voters) {
    if (empire.id === player) {
      yes += 1
      continue
    }
    const rel = getRelation(state, player, empire.id)
    const trade = hasTreaty(state, player, empire.id, 'trade')
    if (rel >= 20 || trade) yes += 1
  }
  state.councilCooldown = 8
  const summary = `Galactic Council vote: ${yes}/${voters.length} in favor.`
  logLine(state, summary)
  maybeBroadcastCouncil(state, summary)
  if (yes > voters.length / 2) {
    state.phase = 'council'
  }
}

export function attitudeLabel(rel: number, war: boolean) {
  if (war) return 'War'
  if (rel >= 40) return 'Friendly'
  if (rel >= 10) return 'Cordial'
  if (rel <= -40) return 'Hostile'
  if (rel <= -10) return 'Wary'
  return 'Neutral'
}
