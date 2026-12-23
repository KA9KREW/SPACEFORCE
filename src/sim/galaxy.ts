import {
  BIOMES,
  FACTION_BY_ID,
  FACTIONS,
  PLANET_SIZES,
  REMNANT_COLOR,
  REMNANT_EMPIRE_ID,
  SIZE_MAX_POP,
  SPECIALS,
  SPECTRAL_CLASSES,
  SPECTRAL_WEIGHT,
  STARTING_TECHS,
  STAR_NAMES,
  type FactionId,
  type SpectralClass,
} from '../data'
import { defaultSliders } from './colony'
import { makeAncientEmpire, makeMonsterEmpire, placeAncientVault } from './monsters'
import { pushNews } from './news'
import { dist } from './query'
import { Rng } from './rng'
import { starterDesigns } from './ships'
import type { Empire, Fleet, GalaxySize, GameState, NewGameOptions, Planet, Star } from './types'

const SIZE_STARS: Record<GalaxySize, number> = { small: 20, medium: 32, large: 45 }

function pickSpectral(rng: Rng): SpectralClass {
  const roll = rng.next()
  let acc = 0
  for (const cls of SPECTRAL_CLASSES) {
    acc += SPECTRAL_WEIGHT[cls]
    if (roll <= acc) return cls
  }
  return 'G'
}

function placeStars(rng: Rng, count: number): Star[] {
  const names = rng.shuffle(STAR_NAMES).slice(0, count)
  const stars: Star[] = []
  let guard = 0
  while (stars.length < count && guard < 4000) {
    guard += 1
    const x = rng.float(8, 112)
    const y = rng.float(8, 72)
    if (stars.some((s) => dist(s, { x, y }) < 11)) continue
    const id = `star-${stars.length}`
    stars.push({
      id,
      name: names[stars.length] ?? `Star ${stars.length}`,
      x,
      y,
      z: rng.float(-4, 4),
      spectral: pickSpectral(rng),
      planets: [],
      vault: false,
    })
  }
  return stars
}

function makePlanets(rng: Rng, star: Star, homeworld: boolean): Planet[] {
  const count = homeworld ? rng.int(2, 4) : rng.int(1, 5)
  const planets: Planet[] = []
  for (let i = 0; i < count; i += 1) {
    const biome = homeworld && i === 0 ? 'terran' : rng.pick(BIOMES)
    const size = homeworld && i === 0 ? 'large' : rng.pick(PLANET_SIZES)
    const specialRoll = rng.next()
    const special =
      homeworld && i === 0
        ? 'none'
        : specialRoll > 0.92
          ? 'ultraRich'
          : specialRoll > 0.84
            ? 'rich'
            : specialRoll > 0.78
              ? 'artifacts'
              : specialRoll > 0.72
                ? 'gold'
                : specialRoll > 0.68
                  ? 'gems'
                  : specialRoll > 0.58
                    ? 'poor'
                    : specialRoll > 0.54
                      ? 'ultraPoor'
                      : 'none'
    const habit = biome === 'gas' ? 0 : 1
    planets.push({
      id: `${star.id}-p${i}`,
      starId: star.id,
      name: `${star.name} ${['Prime', 'II', 'III', 'IV', 'V'][i] ?? i}`,
      biome,
      size,
      special: SPECIALS.includes(special) ? special : 'none',
      maxPop: Math.round(SIZE_MAX_POP[size] * habit),
      rings: biome === 'gas' || rng.chance(0.18),
      colonyId: null,
      terraform: 0,
    })
  }
  return planets
}

function makeEmpire(
  id: string,
  factionId: FactionId | 'remnant',
  isPlayer: boolean,
): Empire {
  if (factionId === 'remnant') {
    return {
      id,
      factionId,
      name: 'Void Remnants',
      color: REMNANT_COLOR,
      isPlayer: false,
      treasury: 0,
      research: 0,
      researching: null,
      techs: ['engineering'],
      designs: starterDesigns(id),
      knownStars: [],
      alive: true,
    }
  }
  const faction = FACTION_BY_ID[factionId]
  return {
    id,
    factionId,
    name: faction.name,
    color: faction.color,
    isPlayer,
    treasury: 120,
    research: 0,
    researching: 'battleComp',
    techs: [...STARTING_TECHS],
    designs: starterDesigns(id),
    knownStars: [],
    alive: true,
  }
}

function spawnFleet(state: GameState, empire: Empire, star: Star, hulls: Array<'scout' | 'colony' | 'destroyer'>): Fleet {
  const fleet: Fleet = {
    id: `flt-${state.nextId++}`,
    name: `${empire.name} Fleet`,
    empireId: empire.id,
    starId: star.id,
    destStarId: null,
    x: star.x,
    y: star.y,
    eta: 0,
    ships: hulls.map((hullId) => {
      const design = empire.designs.find((d) => d.hullId === hullId) ?? empire.designs[0]!
      const hp = hullId === 'destroyer' ? 22 : hullId === 'colony' ? 12 : 8
      return { id: `shp-${state.nextId++}`, designId: design.id, hullId, hp, maxHp: hp }
    }),
  }
  state.fleets.push(fleet)
  return fleet
}

function foundColony(state: GameState, empire: Empire, star: Star, planet: Planet) {
  const colonyId = `col-${state.nextId++}`
  planet.colonyId = colonyId
  state.colonies.push({
    id: colonyId,
    planetId: planet.id,
    starId: star.id,
    empireId: empire.id,
    pop: 4,
    maxPop: planet.maxPop,
    factories: 2,
    sliders: defaultSliders(),
    buildings: ['shipyard'],
    queue: [],
    storedProd: 0,
    food: 6,
    plague: 0,
  })
}

function reveal(state: GameState, empire: Empire, star: Star, radius: number) {
  for (const other of state.stars) {
    if (dist(star, other) <= radius && !empire.knownStars.includes(other.id)) {
      empire.knownStars.push(other.id)
    }
  }
}

export function generateGame(options: NewGameOptions): GameState {
  const rng = new Rng(options.seed)
  const starCount = SIZE_STARS[options.galaxySize]
  const stars = placeStars(rng, starCount)
  const state: GameState = {
    version: 1,
    seed: options.seed,
    rngState: rng.state,
    turn: 1,
    options,
    phase: 'galaxy',
    stars,
    empires: [],
    colonies: [],
    fleets: [],
    playerEmpireId: 'emp-player',
    selectedStarId: null,
    selectedFleetId: null,
    combat: null,
    assault: null,
    log: [],
    nextId: 1,
    relations: {},
    treaties: [],
    metEmpireIds: [],
    councilCooldown: 0,
    newsLog: [],
    pendingNews: null,
    newsQueue: [],
    firedEvents: [],
    ancientVaultStarId: null,
    ancientVaultConquered: false,
    monstersSpawned: 0,
  }

  for (const star of stars) star.planets = makePlanets(rng, star, false)

  const ranked = stars.slice().sort((a, b) => a.x - b.x)
  const playerStar = ranked[0]!
  playerStar.planets = makePlanets(rng, playerStar, true)
  const player = makeEmpire('emp-player', options.playerFactionId, true)
  state.empires.push(player)
  foundColony(state, player, playerStar, playerStar.planets[0]!)
  spawnFleet(state, player, playerStar, ['scout', 'colony', 'destroyer'])
  reveal(state, player, playerStar, 28)
  state.selectedStarId = playerStar.id

  const aiFactions = rng.shuffle(FACTIONS.filter((f) => f.id !== options.playerFactionId).map((f) => f.id))
  const aiStars = ranked.slice().reverse()
  for (let i = 0; i < options.opponentCount; i += 1) {
    const star = aiStars[i]!
    star.planets = makePlanets(rng, star, true)
    const factionId = aiFactions[i] ?? 'aetheri'
    const empire = makeEmpire(`emp-ai-${i}`, factionId, false)
    state.empires.push(empire)
    foundColony(state, empire, star, star.planets[0]!)
    spawnFleet(state, empire, star, ['scout', 'colony', 'destroyer'])
    reveal(state, empire, star, 28)
  }

  const remnant = makeEmpire(REMNANT_EMPIRE_ID, 'remnant', false)
  state.empires.push(remnant)
  state.empires.push(makeAncientEmpire())
  state.empires.push(makeMonsterEmpire())
  const candidates = stars.filter((s) => s.id !== playerStar.id && !state.colonies.some((c) => c.starId === s.id))
  const near = candidates
    .slice()
    .sort((a, b) => dist(playerStar, a) - dist(playerStar, b))
  const outpost = near[0]
  if (outpost) {
    const world = outpost.planets.find((p) => p.biome !== 'gas') ?? outpost.planets[0]
    if (world) {
      world.biome = world.biome === 'gas' ? 'barren' : world.biome
      foundColony(state, remnant, outpost, world)
      spawnFleet(state, remnant, outpost, ['destroyer'])
    }
  }
  const patrol = near[1]
  if (patrol) spawnFleet(state, remnant, patrol, ['scout', 'destroyer'])

  const occupied = new Set(state.colonies.map((c) => c.starId))
  occupied.add(playerStar.id)
  if (outpost) occupied.add(outpost.id)
  if (patrol) occupied.add(patrol.id)
  placeAncientVault(state, rng, occupied)
  if (state.ancientVaultStarId && !player.knownStars.includes(state.ancientVaultStarId)) {
    player.knownStars.push(state.ancientVaultStarId)
  }

  rng.state = rng.state
  state.rngState = rng.state
  state.log.push({ turn: 1, text: `Campaign begins in the ${options.galaxySize} galaxy.` })
  pushNews(state, 'campaignOpen')
  return state
}
