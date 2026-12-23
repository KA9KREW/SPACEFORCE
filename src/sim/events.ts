import { BIOME_DEFS, EVENT_BY_ID, GAME_EVENTS, REMNANT_EMPIRE_ID } from '../data'
import { dist, empireById, logLine, planetById } from './query'
import { pushEventNews, resolveNewsChoice } from './news'
import { Rng } from './rng'
import { techEffects } from './techEffects'
import type { Colony, GameState } from './types'
import { setRelation } from './diplomacy'

function playerColonies(state: GameState): Colony[] {
  return state.colonies.filter((c) => c.empireId === state.playerEmpireId)
}

function pickColony(state: GameState, rng: Rng): Colony | undefined {
  const cols = playerColonies(state)
  if (cols.length === 0) return undefined
  return rng.pick(cols)
}

function applyImmediate(state: GameState, eventId: string, rng: Rng) {
  const player = empireById(state, state.playerEmpireId)
  if (eventId === 'mineralStrike') {
    const colony = pickColony(state, rng)
    if (!colony) return
    const planet = planetById(state, colony.planetId)
    planet.special = planet.special === 'ultraRich' ? 'ultraRich' : 'rich'
    logLine(state, `Mineral strike on ${planet.name}.`)
    return
  }
  if (eventId === 'tradeBoom') {
    player.treasury += 40
    logLine(state, 'Trade boom: +40 treasury.')
    return
  }
  if (eventId === 'colonyPlague') {
    const colony = pickColony(state, rng)
    if (!colony) return
    if (techEffects(player).plagueCare) {
      colony.plagueTurns = 0
      logLine(state, 'Eco Restoration snuffed a colony plague.')
    } else {
      colony.plagueTurns = 4
      colony.pop = Math.max(1, colony.pop - 0.6)
      logLine(state, 'A colony plague is spreading.')
    }
    return
  }
  if (eventId === 'pirateAmbush') {
    const colony = pickColony(state, rng)
    const remnant = state.empires.find((e) => e.id === REMNANT_EMPIRE_ID)
    if (!colony || !remnant) return
    const star = state.stars.find((s) => s.id === colony.starId)
    if (!star) return
    const near = state.stars
      .filter((s) => s.id !== star.id)
      .sort((a, b) => dist(star, a) - dist(star, b))[0]
    const spawn = near ?? star
    state.fleets.push({
      id: `flt-${state.nextId++}`,
      name: 'Raider Pack',
      empireId: remnant.id,
      starId: spawn.id,
      destStarId: star.id,
      x: spawn.x,
      y: spawn.y,
      eta: 1,
      admiralId: null,
      ships: [
        {
          id: `shp-${state.nextId++}`,
          designId: remnant.designs[0]?.id ?? 'raider',
          hullId: 'destroyer',
          hp: 40,
          maxHp: 40,
          unitKind: 'ship',
        },
      ],
    })
    logLine(state, `Raiders inbound toward ${star.name}.`)
  }
}

function applyChoice(state: GameState, eventId: string, choiceId: string) {
  const player = empireById(state, state.playerEmpireId)
  if (eventId === 'derelictVessel') {
    if (choiceId === 'research') player.research += 70
    else player.treasury += 55
    return
  }
  if (eventId === 'solarFlare') {
    if (choiceId === 'shield') {
      player.treasury = Math.max(0, player.treasury - 30)
    } else {
      for (const colony of playerColonies(state)) colony.storedProd = 0
    }
    return
  }
  if (eventId === 'diploSummit') {
    for (const id of state.metEmpireIds) {
      const other = state.empires.find((e) => e.id === id)
      if (!other || other.factionId === 'remnant' || other.factionId === 'guardian' || other.factionId === 'monster' || other.factionId === 'invader') continue
      const bump = choiceId === 'warm' ? 12 : 4
      const key = state.playerEmpireId < id ? `${state.playerEmpireId}|${id}` : `${id}|${state.playerEmpireId}`
      const rel = state.relations[key] ?? 0
      setRelation(state, state.playerEmpireId, id, rel + bump)
    }
    if (choiceId === 'hardline') player.treasury += 20
  }
}

export function tickEvents(state: GameState) {
  if (state.pendingNews?.choices.length && !state.pendingNews.resolved) return
  const rng = new Rng(state.rngState)
  if (state.eventCooldown > 0) state.eventCooldown -= 1
  if (state.turn <= 10 || state.eventCooldown > 0 || !rng.chance(0.07)) {
    state.rngState = rng.state
    return
  }
  const eligible = GAME_EVENTS.filter((event) => {
    if (state.turn < event.minTurn) return false
    if (event.once && state.firedEvents.includes(event.id)) return false
    if (event.id === 'mineralStrike') {
      return playerColonies(state).some((c) => {
        const planet = planetById(state, c.planetId)
        return planet.special !== 'rich' && planet.special !== 'ultraRich'
      })
    }
    if (event.id === 'colonyPlague') return playerColonies(state).some((c) => c.plagueTurns <= 0)
    return playerColonies(state).length > 0
  })
  if (eligible.length === 0) {
    state.rngState = rng.state
    return
  }
  const total = eligible.reduce((sum, e) => sum + e.weight, 0)
  let roll = rng.next() * total
  let chosen = eligible[0]!
  for (const event of eligible) {
    roll -= event.weight
    if (roll <= 0) {
      chosen = event
      break
    }
  }
  state.firedEvents.push(chosen.id)
  if (!chosen.choices) applyImmediate(state, chosen.id, rng)
  state.lastMajorEventTurn = state.turn
  state.eventCooldown = rng.int(12, 18)
  state.rngState = rng.state
  pushEventNews(state, chosen.id, chosen.title, chosen.ticker, chosen.body, chosen.impact, chosen.choices ?? [])
}

export function tickPlagues(state: GameState) {
  const player = empireById(state, state.playerEmpireId)
  const care = techEffects(player).plagueCare
  for (const colony of state.colonies) {
    if (colony.plagueTurns <= 0) continue
    if (care && colony.empireId === player.id) {
      colony.plagueTurns = 0
      continue
    }
    colony.pop = Math.max(1, colony.pop - 0.45)
    colony.plagueTurns -= 1
  }
}

export function applyNewsChoice(state: GameState, choiceId: string) {
  const pending = state.pendingNews
  if (!pending || pending.kind !== 'event' || pending.resolved) return
  const def = EVENT_BY_ID[pending.sourceId]
  if (!def?.choices?.some((c) => c.id === choiceId)) return
  applyChoice(state, pending.sourceId, choiceId)
  resolveNewsChoice(state, choiceId)
  logLine(state, `${pending.title}: ${def.choices.find((c) => c.id === choiceId)?.label ?? choiceId}.`)
}

export function biomeColonizable(biome: keyof typeof BIOME_DEFS, techs: string[]): boolean {
  const def = BIOME_DEFS[biome]
  if (!def.colonizable) return false
  return !def.colonizeTech || techs.includes(def.colonizeTech)
}
