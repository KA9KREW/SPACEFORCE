import {
  clampOpponents,
  EMPIRE_COLORS,
  ENVIRONMENT_DEFS,
  ENVIRONMENTS,
  GALAXY_SIZES,
  HOME_STAR_NAME,
  RACE_BY_ID,
  OBJECTIVES,
  PERSONALITIES,
  RACE_PERSONALITY_WEIGHTS,
  RACES,
  STAR_COLOR_HEX,
  STAR_NAMES,
  startingDp,
  startingTech,
  STARTING_FLEET,
  STARTING_WARP,
  type EnvironmentId,
  type GalaxySize,
  type RaceId,
  type SpecialId,
  type StarColor,
} from '../data'
import { autoReserveEco, defaultLocks, defaultSliders, foundColony } from './colony'
import { starterDesigns } from './design'
import { emptyLink, linkKey } from './diplomacy'
import { placeAncientHome } from './orion'
import { rollTechTree } from './research'
import { dist, refreshExplored } from './query'
import { Rng } from './rng'
import type { Colony, DiploLink, Empire, Fleet, GameState, NewGameOptions, Planet, Star } from './types'
import type { Personality } from '../data'

const SIZE_COLOR_WEIGHT: Record<GalaxySize, Record<StarColor, number>> = {
  small: { red: 7, green: 6, yellow: 4, blue: 4, white: 2, neutron: 1 },
  medium: { red: 15, green: 12, yellow: 7, blue: 7, white: 5, neutron: 2 },
  large: { red: 21, green: 18, yellow: 11, blue: 11, white: 7, neutron: 2 },
  huge: { red: 33, green: 27, yellow: 16, blue: 16, white: 11, neutron: 5 },
}

function pickColor(rng: Rng, size: GalaxySize): StarColor {
  const weights = SIZE_COLOR_WEIGHT[size]
  const total = Object.values(weights).reduce((sum, n) => sum + n, 0)
  let roll = rng.next() * total
  for (const color of Object.keys(weights) as StarColor[]) {
    roll -= weights[color]
    if (roll <= 0) return color
  }
  return 'yellow'
}

function envForStar(rng: Rng, color: StarColor): EnvironmentId | null {
  if (color === 'neutron' && rng.chance(0.55)) return null
  const hostile: EnvironmentId[] = ['radiated', 'toxic', 'inferno', 'dead', 'tundra', 'barren']
  const normal: EnvironmentId[] = ['minimal', 'desert', 'steppe', 'arid', 'ocean', 'jungle', 'terran']
  if (color === 'red') return rng.chance(0.55) ? rng.pick(hostile) : rng.pick(['minimal', 'desert', 'steppe', 'arid'] as EnvironmentId[])
  if (color === 'green') return rng.pick([...normal, 'tundra', 'barren'] as EnvironmentId[])
  if (color === 'yellow') return rng.pick(['arid', 'ocean', 'jungle', 'terran', 'steppe', 'desert'] as EnvironmentId[])
  if (color === 'blue') return rng.chance(0.4) ? rng.pick(hostile) : rng.pick(normal)
  if (color === 'white') return rng.chance(0.5) ? rng.pick(hostile) : rng.pick(normal)
  return rng.pick(ENVIRONMENTS)
}

function rollSpecial(rng: Rng, env: EnvironmentId, inNebula: boolean): SpecialId {
  const richOk = ['minimal', 'desert', 'steppe', 'arid', 'ocean', 'jungle', 'terran'].includes(env) ? inNebula || rng.chance(0.35) : true
  const roll = rng.next()
  if (roll < 0.08 && richOk) return rng.chance(0.25) ? 'ultraRich' : 'rich'
  if (roll < 0.18) return rng.chance(0.3) ? 'ultraPoor' : 'poor'
  if (roll < 0.26) return 'artifacts'
  return 'none'
}

function makePlanet(rng: Rng, color: StarColor, inNebula: boolean, home: boolean): Planet | null {
  if (home) {
    return { environment: 'terran', maxPop: 100, baseMaxPop: 100, special: 'none', fertile: false }
  }
  const environment = envForStar(rng, color)
  if (!environment) return null
  const def = ENVIRONMENT_DEFS[environment]
  const steps = Math.floor((def.maxPop - def.minPop) / 5)
  const maxPop = def.minPop + rng.int(0, steps) * 5
  const fertile = !def.hostile && rng.chance(1 / 12)
  const sized = fertile ? Math.min(300, Math.ceil((maxPop * 1.25) / 5) * 5) : maxPop
  return {
    environment,
    maxPop: sized,
    baseMaxPop: maxPop,
    special: rollSpecial(rng, environment, inNebula),
    fertile,
  }
}

function placeStars(rng: Rng, size: GalaxySize): Star[] {
  const spec = GALAXY_SIZES[size]
  const names = rng.shuffle(STAR_NAMES.filter((name) => name !== HOME_STAR_NAME)).slice(0, spec.stars)
  const stars: Star[] = []
  const minDist = size === 'huge' ? 2.4 : size === 'large' ? 2.5 : 2.6
  let guard = 0
  while (stars.length < spec.stars && guard < 12000) {
    guard += 1
    const x = rng.float(2.2, spec.width - 2.2)
    const y = rng.float(2.2, spec.height - 2.2)
    if (stars.some((star) => dist(star, { x, y }) < minDist)) continue
    const color = pickColor(rng, size)
    const inNebula = rng.chance(0.08)
    const id = `star-${stars.length}`
    stars.push({
      id,
      name: names[stars.length] ?? `Star ${stars.length + 1}`,
      x,
      y,
      z: rng.float(-1.2, 1.2),
      color,
      planet: makePlanet(rng, color, inNebula, false),
      inNebula,
      orion: false,
    })
  }
  return stars
}

function nearestHomeDistance(homes: Star[], star: Star): number {
  if (homes.length === 0) return Number.POSITIVE_INFINITY
  return Math.min(...homes.map((home) => dist(home, star)))
}

function pickFarthestHomes(rng: Rng, pool: Star[], count: number, minDist: number): Star[] {
  const remaining = rng.shuffle(pool.slice())
  const homes: Star[] = []
  const first = remaining.shift()
  if (!first) return homes
  homes.push(first)
  while (homes.length < count && remaining.length > 0) {
    let bestIdx = -1
    let bestScore = -1
    for (let i = 0; i < remaining.length; i += 1) {
      const star = remaining[i]!
      const nearest = nearestHomeDistance(homes, star)
      if (nearest < minDist) continue
      if (nearest > bestScore) {
        bestScore = nearest
        bestIdx = i
      }
    }
    if (bestIdx < 0) break
    homes.push(remaining.splice(bestIdx, 1)[0]!)
  }
  return homes
}

function pickHomeStars(rng: Rng, stars: Star[], count: number, width: number, height: number): Star[] {
  const want = Math.min(count, stars.length)
  const candidates = stars.filter((star) => {
    if (star.x < 4 || star.y < 4 || star.x > width - 4 || star.y > height - 4) return false
    const near3 = stars.filter((other) => other.id !== star.id && dist(star, other) <= 3.05).length
    const near4 = stars.filter((other) => other.id !== star.id && dist(star, other) <= 4).length
    const near6 = stars.filter((other) => other.id !== star.id && dist(star, other) <= 6).length
    return near3 >= 1 && near4 >= 1 && near6 >= 2
  })
  const pool = rng.shuffle(candidates.length >= want ? candidates : stars.slice())
  const homes: Star[] = []
  for (const star of pool) {
    if (homes.every((home) => dist(home, star) >= 6)) homes.push(star)
    if (homes.length >= want) break
  }
  if (homes.length >= want) return homes

  const interior = stars.filter((star) => star.x >= 4 && star.y >= 4 && star.x <= width - 4 && star.y <= height - 4)
  const preferred = candidates.length >= want ? candidates : interior.length >= want ? interior : stars.slice()
  let minDist = 5.4
  let spaced = pickFarthestHomes(rng, preferred, want, minDist)
  while (spaced.length < want && minDist > 3.15) {
    minDist -= 0.45
    spaced = pickFarthestHomes(rng, preferred, want, minDist)
  }
  if (spaced.length >= want) return spaced

  const used = new Set(spaced.map((home) => home.id))
  const rest = stars.filter((star) => !used.has(star.id))
  while (spaced.length < want && rest.length > 0) {
    rest.sort((a, b) => nearestHomeDistance(spaced, b) - nearestHomeDistance(spaced, a))
    spaced.push(rest.shift()!)
  }
  return spaced
}

function ensureColonizableNeighbor(stars: Star[], home: Star, reserved: Set<string>): void {
  const neighbors = stars
    .filter((star) => star.id !== home.id && dist(home, star) <= 3.05)
    .sort((a, b) => dist(home, a) - dist(home, b))
  const ready = neighbors.find((star) => star.planet && !ENVIRONMENT_DEFS[star.planet.environment].hostile && !star.orion && !reserved.has(star.id))
  if (ready) return
  const target =
    neighbors.find((star) => !star.orion && !reserved.has(star.id)) ??
    stars.filter((star) => star.id !== home.id && !reserved.has(star.id)).sort((a, b) => dist(home, a) - dist(home, b))[0]
  if (!target) return
  target.planet = {
    environment: 'arid',
    maxPop: 60,
    baseMaxPop: 60,
    special: 'none',
    fertile: false,
  }
}

function claimEmpireColor(preferred: string, used: Set<string>): string {
  const keyOf = (color: string) => color.trim().toLowerCase()
  for (const color of [preferred, ...EMPIRE_COLORS, ...RACES.map((race) => race.color)]) {
    const key = keyOf(color)
    if (!used.has(key)) {
      used.add(key)
      return color
    }
  }
  used.add(keyOf(preferred))
  return preferred
}

function pickPersonality(rng: Rng, raceId: RaceId): Personality {
  const weights = RACE_PERSONALITY_WEIGHTS[raceId]
  const entries = PERSONALITIES.map((id) => ({ id, w: weights[id] ?? 1 }))
  const total = entries.reduce((sum, item) => sum + item.w, 0)
  let roll = rng.next() * total
  for (const item of entries) {
    roll -= item.w
    if (roll <= 0) return item.id
  }
  return 'honorable'
}

function makeEmpire(id: string, raceId: RaceId, color: string, leaderName: string, homeworldName: string, isPlayer: boolean, rng: Rng): Empire {
  const race = RACE_BY_ID[raceId]
  return {
    id,
    raceId,
    name: race.name,
    leaderName,
    homeworldName,
    color,
    isPlayer,
    treasury: 50,
    taxRate: 0,
    tech: startingTech(),
    designs: [],
    explored: [],
    intel: {},
    personality: isPlayer ? 'honorable' : pickPersonality(rng, raceId),
    objective: rng.pick(OBJECTIVES),
    securityPct: isPlayer ? 0 : 4,
  }
}

export function generateGame(options: NewGameOptions): GameState {
  const seed = options.seed ?? (Date.now() >>> 0)
  const rng = new Rng(seed)
  const spec = GALAXY_SIZES[options.galaxySize]
  const stars = placeStars(rng, options.galaxySize)
  const opponents = Math.min(clampOpponents(options.galaxySize, options.opponents), RACES.length - 1)
  const homes = pickHomeStars(rng, stars, opponents + 1, spec.width, spec.height)
  const usedColors = new Set<string>()
  const aiRaces = rng.shuffle(RACES.map((race) => race.id).filter((id) => id !== options.raceId))
  const playerColor = claimEmpireColor(options.color, usedColors)
  const empires: Empire[] = [
    makeEmpire('emp-0', options.raceId, playerColor, options.leaderName || RACE_BY_ID[options.raceId].defaultLeader, options.homeworldName || RACE_BY_ID[options.raceId].homeworld, true, rng),
  ]
  for (let i = 0; i < opponents; i += 1) {
    const raceId = aiRaces[i]
    if (!raceId) break
    const race = RACE_BY_ID[raceId]
    empires.push(makeEmpire(`emp-${i + 1}`, raceId, claimEmpireColor(race.color, usedColors), race.defaultLeader, race.homeworld, false, rng))
  }

  const colonies: Colony[] = []
  const fleets: Fleet[] = []
  const reservedHomes = new Set(homes.map((star) => star.id))
  homes.forEach((star, index) => {
    const empire = empires[index]
    if (!empire) return
    star.color = 'yellow'
    star.planet = makePlanet(rng, 'yellow', false, true)
    star.name = index === 0 ? HOME_STAR_NAME : star.name
    ensureColonizableNeighbor(stars, star, reservedHomes)
    const colony = foundColony({ stars, colonies }, star.id, empire.id, empire.homeworldName)
    colony.pop = 50
    colony.factories = 30
    colony.buildDesignId = 'scout'
    colony.justColonized = false
    empire.explored.push(star.id)
    for (const other of stars) {
      if (dist(star, other) <= 3.2 && !empire.explored.includes(other.id)) empire.explored.push(other.id)
    }
    fleets.push({
      id: `fleet-${empire.id}-home`,
      ownerId: empire.id,
      starId: star.id,
      destStarId: null,
      fromStarId: null,
      x: star.x,
      y: star.y,
      ships: { ...STARTING_FLEET },
      remaining: 0,
      speed: STARTING_WARP,
      arrived: false,
    })
  })

  for (const empire of empires) {
    rollTechTree(rng, empire)
    empire.designs = starterDesigns(empire)
  }

  const links: Record<string, DiploLink> = {}
  for (const a of empires) {
    for (const b of empires) {
      if (a.id === b.id) continue
      links[linkKey(a.id, b.id)] = emptyLink(startingDp(a.raceId, b.raceId))
    }
  }

  const playerHome = homes[0]
  const state: GameState = {
    version: 3,
    seed,
    rngState: rng.state,
    turn: 1,
    year: 2300,
    galaxySize: options.galaxySize,
    difficulty: options.difficulty,
    width: spec.width,
    height: spec.height,
    stars,
    colonies,
    fleets,
    empires,
    playerId: 'emp-0',
    events: [{ id: 'start', turn: 1, text: `The ${empires[0]!.name} begin on ${empires[0]!.homeworldName}.`, starId: playerHome?.id }],
    pendingColonize: null,
    pendingBattle: null,
    pendingBattleReport: null,
    pendingBombard: null,
    bombardReport: null,
    pendingInvasion: null,
    pendingTech: null,
    techQueue: [],
    pendingSalvage: null,
    midTurn: false,
    settledStars: [],
    winnerId: null,
    selectedStarId: playerHome?.id ?? stars[0]?.id ?? null,
    links,
    pendingAudience: null,
    pendingCouncil: null,
    pendingCouncilVerdict: null,
    pendingGnn: null,
    gnnQueue: [],
    pendingSpy: null,
    spyQueue: [],
    pendingSabotage: null,
    pendingSteal: null,
    council: { convened: false, lastYear: 0 },
    finalWar: false,
    guardianAlive: true,
    ancientStarId: null,
    gnnChance: 0,
    gnnUsed: [],
    victoryKind: null,
    comet: null,
  }
  placeAncientHome(state, rng)
  refreshExplored(state)
  for (const colony of state.colonies) autoReserveEco(state, colony)
  state.rngState = rng.state
  return state
}

export { STAR_COLOR_HEX, defaultLocks, defaultSliders }
