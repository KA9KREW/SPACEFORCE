import {
  BIOME_DEFS,
  FACTION_BY_ID,
  FACTIONS,
  factionPortraitId,
  isSpeciesPortraitId,
  PLANET_SIZES,
  REMNANT_COLOR,
  REMNANT_EMPIRE_ID,
  SIZE_MAX_POP,
  SPECIALS,
  SPECTRAL_CLASSES,
  SPECTRAL_WEIGHT,
  STARTING_TECHS,
  STAR_NAMES,
  WORLD_BIOMES,
  bonusesFromTraits,
  hasTrait,
  type BiomeId,
  type FactionId,
  type GravityId,
  type PlanetKind,
  type PlanetSize,
  type SpecialId,
  type SpectralClass,
} from '../data'
import { defaultSliders } from './colony'
import { defaultFreighters, raceGravity } from './query'
import { emptyCrisis, emptyEspionage, makeLeaderPool } from './leaders'
import { placeAncientVault } from './monsters'
import { pushMilestone } from './news'
import { designStats, dist } from './query'
import { Rng } from './rng'
import { starterDesigns } from './ships'
import type { Empire, Fleet, GalaxySize, GameState, NewGameOptions, Planet, Star } from './types'

const SIZE_STARS: Record<GalaxySize, number> = { small: 20, medium: 32, large: 45 }
const ORBIT_NAMES = ['Prime', 'II', 'III', 'IV', 'V']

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
      ancientVault: false,
      riftPortal: false,
    })
  }
  return stars
}

function rollSpecial(rng: Rng, home: boolean): SpecialId {
  if (home) return 'none'
  const specialRoll = rng.next()
  const special =
    specialRoll > 0.92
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
  return SPECIALS.includes(special) ? special : 'none'
}

function rollGravity(rng: Rng, kind: PlanetKind, size: PlanetSize): GravityId {
  if (kind === 'gas') return 'heavy'
  if (kind === 'belt') return 'low'
  const roll = rng.next()
  if (size === 'tiny' || size === 'small') return roll < 0.62 ? 'low' : 'normal'
  if (size === 'large' || size === 'huge') return roll < 0.5 ? 'heavy' : 'normal'
  return roll < 0.18 ? 'low' : roll > 0.82 ? 'heavy' : 'normal'
}

function makeBody(
  rng: Rng,
  star: Star,
  index: number,
  kind: PlanetKind,
  homeworld: boolean,
): Planet {
  const biome: BiomeId =
    kind === 'gas' ? 'gas' : kind === 'belt' ? 'asteroid' : homeworld && index === 0 ? 'terran' : rng.pick(WORLD_BIOMES)
  const size = kind === 'gas' ? 'huge' : kind === 'belt' ? 'small' : homeworld && index === 0 ? 'large' : rng.pick(PLANET_SIZES)
  const habit = BIOME_DEFS[biome].habitability
  const suffix = kind === 'belt' ? 'Belt' : kind === 'gas' ? 'Giant' : (ORBIT_NAMES[index] ?? `${index + 1}`)
  return {
    id: `${star.id}-p${index}`,
    starId: star.id,
    name: `${star.name} ${suffix}`,
    biome,
    size,
    special: kind === 'world' ? rollSpecial(rng, homeworld && index === 0) : kind === 'belt' && rng.chance(0.35) ? 'gold' : 'none',
    maxPop: kind === 'world' ? Math.round(SIZE_MAX_POP[size] * Math.max(habit, 0.2)) : 0,
    rings: kind === 'gas' || kind === 'belt' || rng.chance(0.18),
    colonyId: null,
    kind,
    orbit: index,
    gravity: rollGravity(rng, kind, size),
  }
}

function makePlanets(rng: Rng, star: Star, homeworld: boolean): Planet[] {
  const count = rng.int(2, 5)
  const kinds: PlanetKind[] = []
  kinds.push('world')
  if (count >= 3 && rng.chance(0.7)) kinds.push('gas')
  if (count >= 3 && rng.chance(0.55)) kinds.push('belt')
  while (kinds.length < count) kinds.push(rng.chance(0.18) ? (rng.chance(0.5) ? 'gas' : 'belt') : 'world')
  if (!kinds.includes('world')) kinds[0] = 'world'
  const planets = kinds.map((kind, i) => makeBody(rng, star, i, kind, homeworld))
  if (homeworld) {
    const home = planets.find((p) => p.kind === 'world') ?? planets[0]!
    home.biome = 'terran'
    home.size = 'large'
    home.special = 'none'
    home.maxPop = SIZE_MAX_POP.large
    home.name = `${star.name} Prime`
    home.kind = 'world'
    home.gravity = 'normal'
  }
  return planets
}

function defaultBonuses() {
  return { growth: 1, industry: 1, research: 1, combat: 1, diplomacy: 1, food: 1 }
}

function makeEmpire(
  id: string,
  factionId: FactionId | 'remnant',
  isPlayer: boolean,
  options: NewGameOptions,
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
      traitIds: [],
      bonuses: defaultBonuses(),
      freighters: defaultFreighters(),
      portraitId: 'custom',
    }
  }
  if (factionId === 'custom' && isPlayer && options.customRace) {
    const race = options.customRace
    return {
      id,
      factionId: 'custom',
      name: race.name.trim() || 'Custom Compact',
      color: race.color,
      isPlayer,
      treasury: 120,
      research: 0,
      researching: 'researchNet',
      techs: [...STARTING_TECHS],
      designs: starterDesigns(id),
      knownStars: [],
      alive: true,
      traitIds: [...race.traitIds],
      bonuses: bonusesFromTraits(race.traitIds),
      freighters: defaultFreighters(),
      portraitId: isSpeciesPortraitId(race.portraitId) ? race.portraitId : 'custom',
    }
  }
  const faction = FACTION_BY_ID[factionId === 'custom' ? 'terran' : factionId]
  return {
    id,
    factionId: faction.id,
    name: faction.name,
    color: faction.color,
    isPlayer,
    treasury: 120,
    research: 0,
    researching: 'researchNet',
    techs: [...STARTING_TECHS],
    designs: starterDesigns(id),
    knownStars: [],
    alive: true,
    traitIds: [],
    bonuses: { ...faction.bonuses },
    freighters: defaultFreighters(),
    portraitId: factionPortraitId(faction.id),
  }
}

function spawnFleet(state: GameState, empire: Empire, star: Star, hulls: Array<'scout' | 'colony' | 'outpost' | 'destroyer'>): Fleet {
  const fleet: Fleet = {
    id: `flt-${state.nextId++}`,
    name: `${empire.name} Fleet`,
    empireId: empire.id,
    starId: star.id,
    destStarId: null,
    x: star.x,
    y: star.y,
    eta: 0,
    admiralId: null,
    ships: hulls.map((hullId) => {
      const design = empire.designs.find((d) => d.hullId === hullId) ?? empire.designs[0]!
      const hp = Math.round(designStats(design, empire).hp)
      return { id: `shp-${state.nextId++}`, designId: design.id, hullId, hp, maxHp: hp, unitKind: 'ship' as const }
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
    storedShipProd: 0,
    storedBuildProd: 0,
    storedDefProd: 0,
    food: 6,
    plagueTurns: 0,
    governorId: null,
    foodImport: 0,
    foodExport: 0,
  })
}

function applyHomeworldTraits(empire: Empire, planet: Planet) {
  if (hasTrait(empire.traitIds, 'richHome')) planet.special = 'rich'
  if (hasTrait(empire.traitIds, 'poorHome')) planet.special = 'poor'
  planet.gravity = raceGravity(empire)
  if (hasTrait(empire.traitIds, 'lowG')) {
    planet.size = 'medium'
    planet.maxPop = SIZE_MAX_POP.medium
    planet.gravity = 'low'
  }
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
  const crisisEnabled = options.crisisEnabled !== false
  const state: GameState = {
    version: 1,
    seed: options.seed,
    rngState: rng.state,
    turn: 1,
    options: { ...options, crisisEnabled },
    phase: 'galaxy',
    stars,
    empires: [],
    colonies: [],
    fleets: [],
    playerEmpireId: 'emp-player',
    selectedStarId: null,
    selectedPlanetId: null,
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
    newsQueue: [],
    pendingNews: null,
    firedEvents: [],
    lastMajorEventTurn: 0,
    eventCooldown: 0,
    turnSummary: [],
    milestones: [],
    ancientVaultStarId: null,
    guardianDefeated: false,
    monstersSpawned: 0,
    espionage: emptyEspionage(),
    leaders: makeLeaderPool(),
    crisis: emptyCrisis(crisisEnabled),
    outposts: [],
    pendingColonizeStarId: null,
    pendingColonize: null,
    pendingColonizeQueue: [],
    colonistTransits: [],
    pendingTechCutscene: null,
    techCutsceneQueue: [],
    pendingStellarCinema: null,
    dismissedAssaultPlanetIds: [],
    diplomacyNote: null,
  }

  for (const star of stars) star.planets = makePlanets(rng, star, false)

  const ranked = stars.slice().sort((a, b) => a.x - b.x)
  const playerStar = ranked[0]!
  playerStar.planets = makePlanets(rng, playerStar, true)
  const player = makeEmpire('emp-player', options.playerFactionId, true, options)
  state.empires.push(player)
  const home = playerStar.planets.find((p) => p.kind === 'world') ?? playerStar.planets[0]!
  applyHomeworldTraits(player, home)
  foundColony(state, player, playerStar, home)
  spawnFleet(state, player, playerStar, ['scout', 'colony', 'outpost', 'destroyer'])
  reveal(state, player, playerStar, 28)
  state.selectedStarId = playerStar.id
  state.selectedPlanetId = home.id

  const blocked = options.playerFactionId === 'custom' ? null : options.playerFactionId
  const aiFactions = rng.shuffle(FACTIONS.filter((f) => f.id !== blocked).map((f) => f.id))
  const aiStars = ranked.slice().reverse()
  for (let i = 0; i < options.opponentCount; i += 1) {
    const star = aiStars[i]!
    star.planets = makePlanets(rng, star, true)
    const factionId = aiFactions[i] ?? 'aetheri'
    const empire = makeEmpire(`emp-ai-${i}`, factionId, false, options)
    state.empires.push(empire)
    const aiHome = star.planets.find((p) => p.kind === 'world') ?? star.planets[0]!
    applyHomeworldTraits(empire, aiHome)
    foundColony(state, empire, star, aiHome)
    spawnFleet(state, empire, star, ['scout', 'colony', 'outpost', 'destroyer'])
    reveal(state, empire, star, 28)
  }

  const remnant = makeEmpire(REMNANT_EMPIRE_ID, 'remnant', false, options)
  state.empires.push(remnant)
  const candidates = stars.filter((s) => s.id !== playerStar.id && !state.colonies.some((c) => c.starId === s.id))
  const near = candidates
    .slice()
    .sort((a, b) => dist(playerStar, a) - dist(playerStar, b))
  const outpost = near[0]
  if (outpost) {
    const world = outpost.planets.find((p) => p.kind === 'world') ?? outpost.planets[0]
    if (world) {
      world.kind = 'world'
      world.biome = world.biome === 'gas' || world.biome === 'asteroid' ? 'barren' : world.biome
      world.maxPop = Math.max(world.maxPop, 6)
      foundColony(state, remnant, outpost, world)
      spawnFleet(state, remnant, outpost, ['destroyer'])
    }
  }
  const patrol = near[1]
  if (patrol) spawnFleet(state, remnant, patrol, ['scout', 'destroyer'])

  placeAncientVault(state, playerStar)

  rng.state = rng.state
  state.rngState = rng.state
  for (const empire of state.empires) {
    if (!empire.isPlayer && empire.factionId !== 'remnant') state.metEmpireIds.push(empire.id)
  }
  state.log.push({ turn: 1, text: `Campaign begins in the ${options.galaxySize} galaxy.` })
  pushMilestone(state, 'campaignOpen')
  return state
}
