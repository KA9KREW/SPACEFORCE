import {
  CRISIS_RAID_INTERVAL,
  CRISIS_START_TURN,
  INVADER_COLOR,
  INVADER_EMPIRE_ID,
  INVADER_NAME,
  INVADER_UNITS,
  RIFT_STAR_NAME,
  type InvaderUnitKind,
} from '../data'
import { dist, logLine, starById } from './query'
import { pushMilestone } from './news'
import { Rng } from './rng'
import type { Empire, Fleet, GameState, Star } from './types'

function invaderEmpire(): Empire {
  return {
    id: INVADER_EMPIRE_ID,
    factionId: 'invader',
    name: INVADER_NAME,
    color: INVADER_COLOR,
    isPlayer: false,
    treasury: 0,
    research: 0,
    researching: null,
    techs: [],
    designs: [],
    knownStars: [],
    alive: true,
    traitIds: [],
    bonuses: { growth: 1, industry: 1, research: 1, combat: 1.15, diplomacy: 0.4, food: 1 },
    freighters: { total: 0, inUse: 0 },
    portraitId: 'custom',
  }
}

function spawnInvaderFleet(
  state: GameState,
  star: Star,
  kind: InvaderUnitKind,
  name: string,
  extras: InvaderUnitKind[] = [],
): Fleet {
  const units = [kind, ...extras]
  const fleet: Fleet = {
    id: `flt-${state.nextId++}`,
    name,
    empireId: INVADER_EMPIRE_ID,
    starId: star.id,
    destStarId: null,
    x: star.x,
    y: star.y,
    eta: 0,
    admiralId: null,
    ships: units.map((unit) => {
      const def = INVADER_UNITS[unit]
      return {
        id: `shp-${state.nextId++}`,
        designId: unit,
        hullId: 'battleship',
        hp: def.hp,
        maxHp: def.hp,
        unitKind: unit,
      }
    }),
  }
  state.fleets.push(fleet)
  return fleet
}

export function openRift(state: GameState) {
  if (!state.crisis.enabled || state.crisis.opened) return
  const playerColony = state.colonies.find((c) => c.empireId === state.playerEmpireId)
  if (!playerColony) return
  const home = starById(state, playerColony.starId)
  const ranked = state.stars
    .filter((s) => s.id !== home.id && !s.ancientVault)
    .sort((a, b) => dist(home, b) - dist(home, a))
  const star = ranked[Math.min(2, ranked.length - 1)]
  if (!star) return
  if (!state.empires.some((e) => e.id === INVADER_EMPIRE_ID)) state.empires.push(invaderEmpire())
  star.riftPortal = true
  star.name = RIFT_STAR_NAME
  state.crisis.opened = true
  state.crisis.portalStarId = star.id
  state.crisis.portalAlive = true
  spawnInvaderFleet(state, star, 'rift', 'Invader Rift Portal', ['raider', 'invaderCruiser'])
  const player = state.empires.find((e) => e.id === state.playerEmpireId)
  if (player && !player.knownStars.includes(star.id)) player.knownStars.push(star.id)
  pushMilestone(state, 'riftOpened', {
    body: `A dimensional wound opened at ${star.name}. Rift Invaders are translating dreadnoughts into the galaxy.`,
    impact: 'Raid fleets will hunt colonies. Collapse the portal in tactical combat for Crisis Victory.',
  })
  logLine(state, `Rift Invaders opened a portal at ${star.name}.`)
}

function nearestPlayerStar(state: GameState, from: Star): Star | null {
  let best: Star | null = null
  let bestD = 999
  for (const colony of state.colonies) {
    if (colony.empireId !== state.playerEmpireId) continue
    const star = starById(state, colony.starId)
    const d = dist(from, star)
    if (d < bestD) {
      bestD = d
      best = star
    }
  }
  return best
}

export function spawnRaid(state: GameState) {
  if (!state.crisis.portalAlive || !state.crisis.portalStarId) return
  const portal = starById(state, state.crisis.portalStarId)
  const prey = nearestPlayerStar(state, portal)
  if (!prey) return
  const rng = new Rng(state.rngState)
  const tier: InvaderUnitKind = state.crisis.raids >= 4 ? 'dreadnought' : state.crisis.raids >= 2 ? 'invaderCruiser' : 'raider'
  const extras: InvaderUnitKind[] = rng.chance(0.5) ? [tier === 'dreadnought' ? 'invaderCruiser' : 'raider'] : []
  const fleet = spawnInvaderFleet(state, portal, tier, 'Rift Raid', extras)
  state.rngState = rng.state
  fleet.destStarId = prey.id
  fleet.eta = Math.max(1, Math.ceil(dist(portal, prey) / 16))
  fleet.starId = null
  state.crisis.raids += 1
  state.crisis.lastRaidTurn = state.turn
  pushMilestone(state, 'riftRaid', {
    onceKey: `raid-${state.crisis.raids}`,
    body: `Rift dreadnoughts translated toward ${prey.name}.`,
    impact: 'Meet the raid in tactical combat or the colony will be bombarded.',
  })
  logLine(state, `Rift raid inbound toward ${prey.name}.`)
}

export function tickInvaders(state: GameState) {
  if (!state.crisis.enabled) return
  if (!state.crisis.opened && state.turn >= CRISIS_START_TURN) openRift(state)
  if (!state.crisis.opened) return

  if (state.crisis.portalAlive && state.turn - state.crisis.lastRaidTurn >= CRISIS_RAID_INTERVAL) {
    spawnRaid(state)
  }

  for (const fleet of state.fleets) {
    if (fleet.empireId !== INVADER_EMPIRE_ID) continue
    if (fleet.ships.some((s) => s.unitKind === 'rift')) continue
    if (fleet.eta > 0 || !fleet.starId) continue
    const here = starById(state, fleet.starId)
    const colony = state.colonies.find((c) => c.starId === here.id && c.empireId === state.playerEmpireId)
    if (colony) {
      colony.pop = Math.max(1, colony.pop - 1.1)
      colony.factories = Math.max(0, colony.factories - 0.4)
      logLine(state, `${fleet.name} scorched ${here.name}.`)
      continue
    }
    const prey = nearestPlayerStar(state, here)
    if (!prey || prey.id === here.id) continue
    fleet.destStarId = prey.id
    fleet.eta = Math.max(1, Math.ceil(dist(here, prey) / 16))
    fleet.starId = null
  }
}

export function grantCrisisVictory(state: GameState) {
  if (!state.crisis.portalAlive) return
  state.crisis.portalAlive = false
  const portalStar = state.crisis.portalStarId
    ? state.stars.find((s) => s.id === state.crisis.portalStarId)
    : undefined
  if (portalStar) portalStar.riftPortal = false
  state.fleets = state.fleets.filter((f) => f.empireId !== INVADER_EMPIRE_ID)
  const empire = state.empires.find((e) => e.id === INVADER_EMPIRE_ID)
  if (empire) empire.alive = false
  pushMilestone(state, 'crisisVictory')
  logLine(state, 'The Invader Rift Portal collapsed. Crisis Victory.')
  state.phase = 'crisis'
}

export function riftLocked(state: GameState, starId: string) {
  return Boolean(state.crisis.portalStarId === starId && state.crisis.portalAlive)
}
