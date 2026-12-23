import { EVENTS, REMNANT_EMPIRE_ID } from '../data'
import { empireMods } from './bonuses'
import { pushNews, markNewsResolved } from './news'
import { dist, empireById, logLine, planetById, starById } from './query'
import { Rng } from './rng'
import type { Colony, GameState } from './types'

function playerColonies(state: GameState): Colony[] {
  return state.colonies.filter((c) => c.empireId === state.playerEmpireId)
}

function pickColony(state: GameState, rng: Rng): Colony | null {
  const list = playerColonies(state)
  if (list.length === 0) return null
  return rng.pick(list)
}

export function applyNewsChoice(state: GameState, choiceId: string) {
  const news = state.pendingNews
  if (!news || news.resolved) return
  if (!news.choices.some((c) => c.id === choiceId)) return
  const player = empireById(state, state.playerEmpireId)
  if (news.eventId === 'derelict') {
    if (choiceId === 'research') {
      player.research += 45
      news.impact = 'Archives decoded: +45 research.'
    } else {
      player.treasury += 55
      news.impact = 'Hull stripped: +55 treasury.'
    }
  } else if (news.eventId === 'solarFlare') {
    const colonyId = String(news.payload.colonyId ?? '')
    const colony = state.colonies.find((c) => c.id === colonyId)
    if (colony) {
      const shielded = colony.buildings.includes('planetaryShield')
      if (choiceId === 'brace') {
        player.treasury = Math.max(0, player.treasury - 12)
        colony.pop = Math.max(1, colony.pop - (shielded ? 0.1 : 0.35))
        news.impact = shielded
          ? 'Habitats braced behind the planetary shield. Minimal losses.'
          : 'Habitats braced. Light population loss, 12 credits spent.'
      } else {
        colony.pop = Math.max(1, colony.pop - (shielded ? 0.25 : 1.1))
        colony.factories = Math.max(0, colony.factories - (shielded ? 0 : 0.4))
        news.impact = shielded
          ? 'The barrier held most of the flare.'
          : 'Unshielded grids burned. Population and industry took the hit.'
      }
    }
  } else if (news.eventId === 'colonyPlague') {
    const colonyId = String(news.payload.colonyId ?? '')
    const colony = state.colonies.find((c) => c.id === colonyId)
    if (colony) {
      if (choiceId === 'quarantine') {
        colony.plague = Math.max(colony.plague, 3)
        news.impact = 'Rings sealed. Plague duration shortened if Eco crews stay on task.'
      } else {
        player.treasury = Math.max(0, player.treasury - 18)
        colony.plague = Math.max(1, colony.plague - 1)
        colony.pop = Math.max(1, colony.pop - 0.2)
        news.impact = 'Clinics rushed. Immediate cost, faster containment.'
      }
    }
  } else if (news.eventId === 'diploSummit') {
    const empireId = String(news.payload.empireId ?? '')
    const other = state.empires.find((e) => e.id === empireId)
    if (other) {
      const key = state.playerEmpireId < other.id ? `${state.playerEmpireId}|${other.id}` : `${other.id}|${state.playerEmpireId}`
      const rel = state.relations[key] ?? 0
      if (choiceId === 'gift') {
        player.treasury = Math.max(0, player.treasury - 20)
        state.relations[key] = Math.min(100, rel + 16)
        news.impact = `Tribute sent to ${other.name}. Relations improved.`
      } else {
        state.relations[key] = Math.min(100, rel + 6)
        news.impact = `Public toast with ${other.name}. Modest goodwill.`
      }
    }
  }
  markNewsResolved(state, choiceId)
  const logged = state.newsLog.find((n) => n.id === news.id)
  if (logged) logged.impact = news.impact
  logLine(state, `GNN: ${news.title} — ${news.impact}`)
}

function fireMineralStrike(state: GameState, rng: Rng) {
  const colony = pickColony(state, rng)
  if (!colony) return false
  const planet = planetById(state, colony.planetId)
  const upgraded = planet.special === 'none' || planet.special === 'poor' || planet.special === 'ultraPoor'
  if (upgraded) planet.special = 'rich'
  else colony.storedProd += 40
  pushNews(state, 'mineralStrike', {
    body: `Deep-core teams on ${planet.name} report a glittering seam. Assay drones confirm industrial-grade ore.`,
    impact: upgraded ? `${planet.name} is now rated Rich.` : `${planet.name} gains a 40-point production windfall.`,
    payload: { colonyId: colony.id },
  })
  return true
}

function fireDerelict(state: GameState) {
  pushNews(state, 'derelict')
  return true
}

function fireSolarFlare(state: GameState, rng: Rng) {
  const colony = pickColony(state, rng)
  if (!colony) return false
  const star = starById(state, colony.starId)
  pushNews(state, 'solarFlare', {
    body: `${star.name} is shedding a hard flare. ${planetById(state, colony.planetId).name} must brace or ride it out.`,
    payload: { colonyId: colony.id },
  })
  return true
}

function firePlague(state: GameState, rng: Rng) {
  const colony = pickColony(state, rng)
  if (!colony) return false
  colony.plague = Math.max(colony.plague, 4)
  const planet = planetById(state, colony.planetId)
  pushNews(state, 'colonyPlague', {
    body: `A fast fever is moving through ${planet.name}. Planetology labs and Eco spending can crush it.`,
    payload: { colonyId: colony.id },
  })
  return true
}

function firePirates(state: GameState, rng: Rng) {
  const player = empireById(state, state.playerEmpireId)
  const known = state.stars.filter((s) => player.knownStars.includes(s.id))
  if (known.length === 0) return false
  const star = rng.pick(known)
  const remnant = state.empires.find((e) => e.id === REMNANT_EMPIRE_ID)
  if (!remnant) return false
  state.fleets.push({
    id: `flt-${state.nextId++}`,
    name: 'Raider Pack',
    empireId: remnant.id,
    starId: star.id,
    destStarId: null,
    x: star.x,
    y: star.y,
    eta: 0,
    ships: [
      {
        id: `shp-${state.nextId++}`,
        designId: remnant.designs[0]?.id ?? 'raider',
        hullId: 'destroyer',
        hp: 18,
        maxHp: 18,
      },
    ],
  })
  const home = playerColonies(state)[0]
  if (home && dist(star, starById(state, home.starId)) < 8) {
    player.treasury = Math.max(0, player.treasury - 10)
  }
  pushNews(state, 'pirateAmbush', {
    body: `Unmarked hulls drop out of silent running near ${star.name}. Local pickets are requesting support.`,
    impact: `A raider pack is at ${star.name}. Intercept it or risk lane losses.`,
    payload: { starId: star.id },
  })
  return true
}

function fireTradeBoom(state: GameState) {
  const player = empireById(state, state.playerEmpireId)
  const pacts = state.treaties.filter((t) => t.kind === 'trade' && (t.a === player.id || t.b === player.id)).length
  const gain = 28 + pacts * 12
  player.treasury += gain
  pushNews(state, 'tradeBoom', {
    impact: `Treasury +${gain}${pacts ? ` (${pacts} trade pact bonus)` : ''}.`,
  })
  return true
}

function fireSummit(state: GameState, rng: Rng) {
  const others = state.empires.filter(
    (e) => e.alive && !e.isPlayer && e.factionId !== 'remnant' && e.factionId !== 'ancient' && e.factionId !== 'monster',
  )
  if (others.length === 0) return false
  const other = rng.pick(others)
  if (!state.metEmpireIds.includes(other.id)) state.metEmpireIds.push(other.id)
  pushNews(state, 'diploSummit', {
    body: `${other.name} envoys request a quiet table. A gift of credits or a public toast could warm the room.`,
    payload: { empireId: other.id },
  })
  return true
}

export function tickPlagues(state: GameState) {
  for (const colony of state.colonies) {
    if (colony.plague <= 0) continue
    const empire = empireById(state, colony.empireId)
    const mods = empireMods(empire)
    const eco = colony.sliders.eco / 100
    const cure = 0.35 + eco * 0.8 + mods.plagueResist
    colony.pop = Math.max(0.4, colony.pop - Math.max(0.08, 0.35 - cure * 0.15))
    colony.plague = Math.max(0, colony.plague - cure)
    if (colony.plague <= 0.05) {
      colony.plague = 0
      if (colony.empireId === state.playerEmpireId) {
        logLine(state, `Plague contained at ${starById(state, colony.starId).name}.`)
      }
    }
  }
}

export function tickRandomEvents(state: GameState) {
  const rng = new Rng(state.rngState)
  const chance = state.turn < 3 ? 0.08 : 0.28
  if (!rng.chance(chance)) {
    state.rngState = rng.state
    return
  }
  const pool = EVENTS.filter((e) => e.kind === 'random' && state.turn >= e.minTurn && (!e.once || !state.firedEvents.includes(e.id)))
  if (pool.length === 0) {
    state.rngState = rng.state
    return
  }
  const total = pool.reduce((sum, e) => sum + e.weight, 0)
  let roll = rng.next() * total
  let chosen = pool[0]!
  for (const event of pool) {
    roll -= event.weight
    if (roll <= 0) {
      chosen = event
      break
    }
  }
  if (chosen.id === 'mineralStrike') fireMineralStrike(state, rng)
  else if (chosen.id === 'derelict') fireDerelict(state)
  else if (chosen.id === 'solarFlare') fireSolarFlare(state, rng)
  else if (chosen.id === 'colonyPlague') firePlague(state, rng)
  else if (chosen.id === 'pirateAmbush') firePirates(state, rng)
  else if (chosen.id === 'tradeBoom') fireTradeBoom(state)
  else if (chosen.id === 'diploSummit') fireSummit(state, rng)
  state.rngState = rng.state
}

export function maybeBroadcastCouncil(state: GameState, summary: string) {
  pushNews(state, 'councilCalled', { impact: summary, body: summary })
}
