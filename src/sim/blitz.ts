import {
  BIOME_DEFS,
  FACTION_BY_ID,
  FACTIONS,
  SIZE_MAX_POP,
  SPECTRAL_CLASSES,
  SPECTRAL_WEIGHT,
  STARTING_TECHS,
  STAR_NAMES,
  type FactionId,
  type SpectralClass,
} from '../data'
import { salvageColonyTech } from './assault'
import { canBuild, defaultSliders, tickColony } from './colony'
import { autoResolveCombat, detectCombats } from './combat'
import { emptyCrisis, emptyEspionage, makeLeaderPool } from './leaders'
import { applyCommand } from './game'
import { designStats, dist, fleetFuel } from './query'
import { tickResearch } from './research'
import { Rng, hashSeed } from './rng'
import { starterDesigns } from './ships'
import { mergeIdleFleets, tickFleets } from './fleet'
import type { Command, Empire, Fleet, GameState, Planet, Star } from './types'

export const BLITZ_P1 = 'emp-p1'
export const BLITZ_P2 = 'emp-p2'
export const BLITZ_CENTER = { x: 60, y: 40 }
export const BLITZ_TURN_TIMERS = [45, 60, 90] as const
export type BlitzTurnTimer = (typeof BLITZ_TURN_TIMERS)[number]
export type BlitzMode = 'ranked' | 'private' | 'daily' | 'hotseat' | 'practice' | 'replay'

export type BlitzRuleset = {
  turnTimer: BlitzTurnTimer
  turnCap: number
  mode: BlitzMode
}

export type DraftAction = {
  slot: 0 | 1
  kind: 'ban' | 'pick'
  factionId: FactionId
}

export type BlitzDraft = {
  bans: FactionId[]
  picks: [FactionId | null, FactionId | null]
  actions: DraftAction[]
  complete: boolean
}

export type EmpireScore = {
  empireId: string
  colonies: number
  pop: number
  factories: number
  ships: number
  techs: number
  treasury: number
  vault: number
  total: number
}

export type BlitzResult = {
  winnerEmpireId: string | null
  victoryType: 'conquest' | 'score' | 'draw' | 'vault'
  scores: [EmpireScore, EmpireScore]
}

const DRAFT_FACTIONS: FactionId[] = FACTIONS.map((f) => f.id)
const MAP_PAIRS = 10

function pickSpectral(rng: Rng): SpectralClass {
  const roll = rng.next()
  let acc = 0
  for (const cls of SPECTRAL_CLASSES) {
    acc += SPECTRAL_WEIGHT[cls]
    if (roll <= acc) return cls
  }
  return 'G'
}

function makeBlitzEmpire(id: string, factionId: FactionId, isPlayer: boolean): Empire {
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
    freighters: { total: 5, inUse: 0 },
    portraitId: faction.portraitId,
  }
}

function makeWorld(star: Star, index: number, biome: Planet['biome'], size: Planet['size'], special: Planet['special']): Planet {
  const habit = BIOME_DEFS[biome].habitability
  return {
    id: `${star.id}-p${index}`,
    starId: star.id,
    name: `${star.name} ${index === 0 ? 'Prime' : ['II', 'III', 'IV'][index - 1] ?? index + 1}`,
    biome,
    size,
    special,
    maxPop: Math.round(SIZE_MAX_POP[size] * Math.max(habit, 0.2)),
    rings: biome === 'gas' || false,
    colonyId: null,
    kind: biome === 'gas' ? 'gas' : biome === 'asteroid' ? 'belt' : 'world',
    orbit: index,
    gravity: size === 'tiny' || size === 'small' ? 'low' : size === 'large' || size === 'huge' ? 'heavy' : 'normal',
  }
}

function homePlanets(star: Star): Planet[] {
  const worlds = [
    makeWorld(star, 0, 'terran', 'large', 'none'),
    makeWorld(star, 1, 'arid', 'medium', 'none'),
  ]
  worlds[0]!.gravity = 'normal'
  return worlds
}

function richPlanets(star: Star): Planet[] {
  return [
    makeWorld(star, 0, 'terran', 'large', 'ultraRich'),
    makeWorld(star, 1, 'ocean', 'medium', 'rich'),
  ]
}

function vaultPlanets(star: Star): Planet[] {
  return [
    makeWorld(star, 0, 'terran', 'huge', 'artifacts'),
    makeWorld(star, 1, 'ocean', 'large', 'rich'),
  ]
}

function wildPlanets(rng: Rng, star: Star): Planet[] {
  const biome = rng.pick(['terran', 'ocean', 'arid', 'tundra'] as const)
  const size = rng.pick(['small', 'medium', 'large'] as const)
  const specialRoll = rng.next()
  const special = specialRoll > 0.86 ? 'rich' : specialRoll > 0.7 ? 'gold' : 'none'
  return [makeWorld(star, 0, biome, size, special), makeWorld(star, 1, 'barren', 'small', 'poor')]
}

function clonePlanets(star: Star, source: Planet[]): Planet[] {
  return source.map((planet, index) => ({
    ...planet,
    id: `${star.id}-p${index}`,
    starId: star.id,
    name: `${star.name} ${index === 0 ? 'Prime' : 'II'}`,
    colonyId: null,
  }))
}

function spawnFleet(state: GameState, empire: Empire, star: Star): Fleet {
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
    ships: (['scout', 'colony', 'outpost', 'destroyer'] as const).map((hullId) => {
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

function reveal(state: GameState, empire: Empire, star: Star, radius: number) {
  for (const other of state.stars) {
    if (dist(star, other) <= radius && !empire.knownStars.includes(other.id)) {
      empire.knownStars.push(other.id)
    }
  }
}

function emptyBlitzState(seed: number, p1: FactionId): GameState {
  return {
    version: 1,
    seed,
    rngState: seed >>> 0,
    turn: 1,
    options: {
      seed,
      galaxySize: 'small',
      playerFactionId: p1,
      opponentCount: 1,
      difficulty: 'normal',
      crisisEnabled: false,
    },
    phase: 'galaxy',
    stars: [],
    empires: [],
    colonies: [],
    fleets: [],
    playerEmpireId: BLITZ_P1,
    selectedStarId: null,
    selectedPlanetId: null,
    selectedFleetId: null,
    combat: null,
    assault: null,
    log: [],
    nextId: 1,
    relations: {},
    treaties: [],
    metEmpireIds: [BLITZ_P2],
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
    guardianDefeated: true,
    monstersSpawned: 0,
    espionage: emptyEspionage(),
    leaders: makeLeaderPool(),
    crisis: emptyCrisis(false),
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
}

/** Symmetric 1v1 galaxy: mirrored homes, equidistant rich chokes, central Aether Vault. */
export function generateBlitzGalaxy(seed: number, p1Faction: FactionId, p2Faction: FactionId): GameState {
  const rng = new Rng(seed)
  const names = rng.shuffle(STAR_NAMES)
  const state = emptyBlitzState(seed, p1Faction)
  const stars: Star[] = []

  const homeA: Star = {
    id: 'star-home-a',
    name: names[0] ?? 'Helion',
    x: 18,
    y: 40,
    z: 0,
    spectral: 'G',
    planets: [],
    ancientVault: false,
    riftPortal: false,
  }
  const homeB: Star = {
    id: 'star-home-b',
    name: names[1] ?? 'Vespera',
    x: 102,
    y: 40,
    z: 0,
    spectral: 'G',
    planets: [],
    ancientVault: false,
    riftPortal: false,
  }
  const vault: Star = {
    id: 'star-vault',
    name: 'Aether Vault',
    x: BLITZ_CENTER.x,
    y: BLITZ_CENTER.y,
    z: 0,
    spectral: 'A',
    planets: [],
    ancientVault: true,
    riftPortal: false,
  }
  homeA.planets = homePlanets(homeA)
  homeB.planets = homePlanets(homeB)
  vault.planets = vaultPlanets(vault)
  stars.push(homeA, homeB, vault)

  const chokeOffsets = [
    { x: 40, y: 22 },
    { x: 40, y: 58 },
  ]
  chokeOffsets.forEach((pos, i) => {
    const left: Star = {
      id: `star-choke-a${i}`,
      name: names[2 + i] ?? `Choke ${i}`,
      x: pos.x,
      y: pos.y,
      z: rng.float(-2, 2),
      spectral: pickSpectral(rng),
      planets: [],
      ancientVault: false,
      riftPortal: false,
    }
    left.planets = richPlanets(left)
    const right: Star = {
      id: `star-choke-b${i}`,
      name: names[4 + i] ?? `Mirror ${i}`,
      x: BLITZ_CENTER.x * 2 - pos.x,
      y: pos.y,
      z: -left.z,
      spectral: left.spectral,
      planets: [],
      ancientVault: false,
      riftPortal: false,
    }
    right.planets = clonePlanets(right, left.planets).map((p, idx) => ({
      ...p,
      name: `${right.name} ${idx === 0 ? 'Prime' : 'II'}`,
    }))
    stars.push(left, right)
  })

  for (let i = 0; i < MAP_PAIRS - 2; i += 1) {
    let guard = 0
    let x = 28
    let y = 16
    while (guard < 200) {
      guard += 1
      x = rng.float(22, 52)
      y = rng.float(12, 68)
      const tooClose = stars.some((s) => dist(s, { x, y }) < 10)
      const nearCenter = dist({ x, y }, BLITZ_CENTER) < 12
      if (!tooClose && !nearCenter) break
    }
    const left: Star = {
      id: `star-a${i}`,
      name: names[6 + i] ?? `Rim ${i}`,
      x,
      y,
      z: rng.float(-3, 3),
      spectral: pickSpectral(rng),
      planets: [],
      ancientVault: false,
      riftPortal: false,
    }
    left.planets = wildPlanets(rng, left)
    const right: Star = {
      id: `star-b${i}`,
      name: names[14 + i] ?? `Far ${i}`,
      x: BLITZ_CENTER.x * 2 - x,
      y,
      z: -left.z,
      spectral: left.spectral,
      planets: [],
      ancientVault: false,
      riftPortal: false,
    }
    right.planets = clonePlanets(right, left.planets).map((p, idx) => ({
      ...p,
      name: `${right.name} ${idx === 0 ? 'Prime' : 'II'}`,
    }))
    stars.push(left, right)
  }

  state.stars = stars
  state.ancientVaultStarId = vault.id
  state.rngState = rng.state

  const p1 = makeBlitzEmpire(BLITZ_P1, p1Faction, true)
  const p2 = makeBlitzEmpire(BLITZ_P2, p2Faction, false)
  state.empires.push(p1, p2)
  foundColony(state, p1, homeA, homeA.planets[0]!)
  foundColony(state, p2, homeB, homeB.planets[0]!)
  spawnFleet(state, p1, homeA)
  spawnFleet(state, p2, homeB)
  reveal(state, p1, homeA, 30)
  reveal(state, p2, homeB, 30)
  state.selectedStarId = homeA.id
  state.selectedPlanetId = homeA.planets[0]!.id
  state.log.push({ turn: 1, text: 'Blitz begins on a mirrored galaxy. Seize the Aether Vault.' })
  return state
}

export function defaultRuleset(mode: BlitzMode = 'practice'): BlitzRuleset {
  return { turnTimer: 60, turnCap: 50, mode }
}

export function emptyDraft(): BlitzDraft {
  return { bans: [], picks: [null, null], actions: [], complete: false }
}

export function availableDraftFactions(draft: BlitzDraft): FactionId[] {
  const taken = new Set<FactionId>([...draft.bans, ...draft.picks.filter((p): p is FactionId => Boolean(p))])
  return DRAFT_FACTIONS.filter((id) => !taken.has(id))
}

export function applyDraftAction(draft: BlitzDraft, action: DraftAction): BlitzDraft {
  const next: BlitzDraft = {
    bans: [...draft.bans],
    picks: [...draft.picks] as [FactionId | null, FactionId | null],
    actions: [...draft.actions, action],
    complete: false,
  }
  if (action.kind === 'ban') next.bans.push(action.factionId)
  else next.picks[action.slot] = action.factionId
  next.complete = Boolean(next.picks[0] && next.picks[1])
  return next
}

export function autoDraft(seed: number): BlitzDraft {
  const rng = new Rng(seed ^ 0x9e3779b9)
  let draft = emptyDraft()
  const order: Array<{ slot: 0 | 1; kind: 'ban' | 'pick' }> = [
    { slot: 0, kind: 'ban' },
    { slot: 1, kind: 'ban' },
    { slot: 0, kind: 'pick' },
    { slot: 1, kind: 'pick' },
  ]
  for (const step of order) {
    const pool = availableDraftFactions(draft)
    const factionId = rng.pick(pool)
    draft = applyDraftAction(draft, { ...step, factionId })
  }
  return draft
}

export function empireScore(state: GameState, empireId: string): EmpireScore {
  const colonies = state.colonies.filter((c) => c.empireId === empireId)
  const pop = colonies.reduce((sum, c) => sum + c.pop, 0)
  const factories = colonies.reduce((sum, c) => sum + c.factories, 0)
  const ships = state.fleets.filter((f) => f.empireId === empireId).reduce((sum, f) => sum + f.ships.length, 0)
  const empire = state.empires.find((e) => e.id === empireId)
  const techs = empire?.techs.length ?? 0
  const treasury = empire?.treasury ?? 0
  const vaultHeld = state.colonies.some((c) => c.starId === state.ancientVaultStarId && c.empireId === empireId) ? 1 : 0
  const total = colonies.length * 50 + pop * 10 + factories * 8 + ships * 5 + techs * 12 + treasury * 0.2 + vaultHeld * 200
  return {
    empireId,
    colonies: colonies.length,
    pop,
    factories,
    ships,
    techs,
    treasury,
    vault: vaultHeld,
    total,
  }
}

export function blitzResult(state: GameState, ruleset: BlitzRuleset): BlitzResult | null {
  const p1Cols = state.colonies.filter((c) => c.empireId === BLITZ_P1)
  const p2Cols = state.colonies.filter((c) => c.empireId === BLITZ_P2)
  const scores: [EmpireScore, EmpireScore] = [empireScore(state, BLITZ_P1), empireScore(state, BLITZ_P2)]
  if (p1Cols.length === 0 && p2Cols.length === 0) return { winnerEmpireId: null, victoryType: 'draw', scores }
  if (p2Cols.length === 0) return { winnerEmpireId: BLITZ_P1, victoryType: 'conquest', scores }
  if (p1Cols.length === 0) return { winnerEmpireId: BLITZ_P2, victoryType: 'conquest', scores }
  const vault = state.colonies.find((c) => c.starId === state.ancientVaultStarId)
  if (vault && state.turn >= 12) {
    const holder = vault.empireId
    const other = holder === BLITZ_P1 ? BLITZ_P2 : BLITZ_P1
    const heldTurns = state.log.filter((e) => e.text.includes('holds Aether Vault') && e.text.includes(holder)).length
    if (heldTurns >= 8 && state.colonies.some((c) => c.empireId === other)) {
      return { winnerEmpireId: holder, victoryType: 'vault', scores }
    }
  }
  if (state.turn > ruleset.turnCap) {
    if (Math.abs(scores[0].total - scores[1].total) < 0.5) return { winnerEmpireId: null, victoryType: 'draw', scores }
    return {
      winnerEmpireId: scores[0].total > scores[1].total ? BLITZ_P1 : BLITZ_P2,
      victoryType: 'score',
      scores,
    }
  }
  return null
}

const SKIP_REPLAY: Set<Command['type']> = new Set(['selectStar', 'selectPlanet', 'selectFleet', 'combatSelect'])

export function isReplayCommand(command: Command): boolean {
  return !SKIP_REPLAY.has(command.type)
}

export function applyCommandAs(state: GameState, empireId: string, command: Command): GameState {
  const prevPlayer = state.playerEmpireId
  const empires = state.empires.map((e) => ({ ...e, isPlayer: e.id === empireId }))
  const prepared: GameState = { ...state, playerEmpireId: empireId, empires }
  const next = applyCommand(prepared, command)
  next.playerEmpireId = prevPlayer
  next.empires = next.empires.map((e) => ({ ...e, isPlayer: e.id === prevPlayer }))
  return next
}

function autoResolveOpenFights(state: GameState) {
  if (state.combat) {
    state.combat.playerInvolved = false
    autoResolveCombat(state)
    state.combat = null
    state.phase = 'galaxy'
  }
  if (state.assault) {
    state.assault = null
    state.phase = 'galaxy'
  }
}

function maybeAssault(state: GameState, empireId: string) {
  const fleets = state.fleets.filter((f) => f.empireId === empireId && f.starId)
  for (const fleet of fleets) {
    const colony = state.colonies.find((c) => c.starId === fleet.starId && c.empireId !== fleet.empireId)
    if (!colony) continue
    const defenders = state.fleets.some((f) => f.starId === fleet.starId && f.empireId === colony.empireId)
    if (defenders) continue
    if (!fleet.ships.some((s) => s.hullId !== 'scout' && s.hullId !== 'colony' && s.hullId !== 'outpost')) continue
    const planet = state.stars.flatMap((s) => s.planets).find((p) => p.id === colony.planetId)
    if (!planet) continue
    colony.pop = Math.max(0, colony.pop - 1)
    if (colony.pop <= 0 || fleet.ships.length >= 2) {
      planet.colonyId = colony.id
      const defenderId = colony.empireId
      colony.empireId = empireId
      colony.pop = Math.max(1, colony.pop)
      salvageColonyTech(state, empireId, defenderId, colony)
      state.log.unshift({ turn: state.turn, text: `${empireId} captured ${planet.name}.` })
    }
  }
}

/** Resolve a simultaneous Blitz turn after both sides have issued commands. */
export function resolveBlitzTurn(state: GameState, ruleset: BlitzRuleset): GameState {
  const next = structuredClone(state)
  if (next.phase !== 'galaxy' && next.phase !== 'victory' && next.phase !== 'defeat') {
    autoResolveOpenFights(next)
  }
  for (const empireId of [BLITZ_P1, BLITZ_P2]) {
    const empire = next.empires.find((e) => e.id === empireId)
    if (!empire?.alive) continue
    for (const colony of next.colonies.filter((c) => c.empireId === empireId)) tickColony(next, colony)
    tickResearch(next, empireId)
  }
  tickFleets(next)
  mergeIdleFleets(next)
  const prevPlayer = next.playerEmpireId
  next.playerEmpireId = BLITZ_P1
  for (let i = 0; i < 8; i += 1) {
    detectCombats(next)
    if (!next.combat) break
    autoResolveOpenFights(next)
  }
  maybeAssault(next, BLITZ_P1)
  maybeAssault(next, BLITZ_P2)
  next.playerEmpireId = prevPlayer
  const vault = next.colonies.find((c) => c.starId === next.ancientVaultStarId)
  if (vault) next.log.unshift({ turn: next.turn, text: `${vault.empireId} holds Aether Vault.` })
  next.turn += 1
  const result = blitzResult(next, ruleset)
  if (result) {
    next.phase = result.winnerEmpireId === next.playerEmpireId || result.winnerEmpireId === BLITZ_P1 ? 'victory' : result.winnerEmpireId ? 'defeat' : 'victory'
    if (!result.winnerEmpireId) next.phase = 'victory'
    next.log.unshift({
      turn: next.turn,
      text:
        result.victoryType === 'draw'
          ? 'Blitz ends in a draw.'
          : `Blitz ends by ${result.victoryType}. Winner: ${result.winnerEmpireId}.`,
    })
  } else {
    next.phase = 'galaxy'
    next.log.unshift({ turn: next.turn, text: `Turn ${next.turn} begins.` })
  }
  if (next.log.length > 80) next.log.length = 80
  return next
}

export function viewForFog(state: GameState, view: 'p1' | 'p2' | 'omniscient'): GameState {
  const clone = structuredClone(state)
  if (view === 'omniscient') {
    const all = clone.stars.map((s) => s.id)
    for (const empire of clone.empires) empire.knownStars = [...all]
    clone.playerEmpireId = BLITZ_P1
    return clone
  }
  const empireId = view === 'p1' ? BLITZ_P1 : BLITZ_P2
  clone.playerEmpireId = empireId
  clone.empires = clone.empires.map((e) => ({ ...e, isPlayer: e.id === empireId }))
  const home = clone.colonies.find((c) => c.empireId === empireId)
  clone.selectedStarId = home?.starId ?? clone.selectedStarId
  clone.selectedPlanetId = home?.planetId ?? clone.selectedPlanetId
  return clone
}

export function dailySeed(dayKey: string): number {
  return hashSeed(`spaceforce-daily-${dayKey}`)
}

export function utcDayKey(date = new Date()): string {
  return date.toISOString().slice(0, 10)
}

export function mapSymmetryReport(state: GameState): { ok: boolean; pairs: number; maxDelta: number } {
  const byId = new Map(state.stars.map((s) => [s.id, s]))
  const pairs: Array<[Star, Star]> = []
  const homeA = byId.get('star-home-a')
  const homeB = byId.get('star-home-b')
  if (homeA && homeB) pairs.push([homeA, homeB])
  for (let i = 0; i < 2; i += 1) {
    const a = byId.get(`star-choke-a${i}`)
    const b = byId.get(`star-choke-b${i}`)
    if (a && b) pairs.push([a, b])
  }
  for (let i = 0; i < MAP_PAIRS - 2; i += 1) {
    const a = byId.get(`star-a${i}`)
    const b = byId.get(`star-b${i}`)
    if (a && b) pairs.push([a, b])
  }
  let maxDelta = 0
  for (const [a, b] of pairs) {
    const mirrorX = BLITZ_CENTER.x * 2 - a.x
    maxDelta = Math.max(maxDelta, Math.abs(mirrorX - b.x), Math.abs(a.y - b.y))
    maxDelta = Math.max(maxDelta, Math.abs(a.planets.length - b.planets.length))
    for (let i = 0; i < Math.min(a.planets.length, b.planets.length); i += 1) {
      const pa = a.planets[i]!
      const pb = b.planets[i]!
      if (pa.biome !== pb.biome || pa.size !== pb.size || pa.special !== pb.special) maxDelta = Math.max(maxDelta, 1)
    }
    const vault = byId.get('star-vault')
    if (vault) {
      maxDelta = Math.max(maxDelta, Math.abs(dist(a, vault) - dist(b, vault)))
    }
  }
  const vault = byId.get('star-vault')
  const vaultCentered = Boolean(vault && vault.x === BLITZ_CENTER.x && vault.y === BLITZ_CENTER.y && vault.ancientVault)
  return { ok: maxDelta < 0.001 && vaultCentered && pairs.length === MAP_PAIRS + 1, pairs: pairs.length, maxDelta }
}

export function applyCommandList(state: GameState, empireId: string, commands: Command[]): GameState {
  let next = state
  for (const command of commands) next = applyCommandAs(next, empireId, command)
  return next
}

function nearestStar(
  state: GameState,
  fromId: string,
  range: number,
  pred: (star: Star) => boolean,
): string | null {
  const from = state.stars.find((s) => s.id === fromId)
  if (!from) return null
  let best: string | null = null
  let bestD = range
  for (const star of state.stars) {
    if (!pred(star)) continue
    const d = dist(from, star)
    if (d > 0.1 && d < bestD) {
      bestD = d
      best = star.id
    }
  }
  return best
}

/** Deterministic AI orders for Daily Ladder, practice, and demo caster replays. */
export function planAiBlitzCommands(state: GameState, empireId: string): Command[] {
  const commands: Command[] = []
  const empire = state.empires.find((e) => e.id === empireId)
  if (!empire) return commands
  for (const colony of state.colonies.filter((c) => c.empireId === empireId)) {
    if (canBuild(state, colony, 'hydroponic') === null && !colony.buildings.includes('hydroponic') && colony.queue.length < 2) {
      commands.push({ type: 'queueBuilding', colonyId: colony.id, buildingId: 'hydroponic' })
    } else if (canBuild(state, colony, 'factory') === null && colony.buildings.filter((b) => b === 'factory').length < 2 && colony.queue.length < 2) {
      commands.push({ type: 'queueBuilding', colonyId: colony.id, buildingId: 'factory' })
    } else if (canBuild(state, colony, 'lab') === null && !colony.buildings.includes('lab') && colony.queue.length < 2) {
      commands.push({ type: 'queueBuilding', colonyId: colony.id, buildingId: 'lab' })
    }
    const colonyShip = empire.designs.find((d) => d.hullId === 'colony')
    const destroyer = empire.designs.find((d) => d.hullId === 'destroyer')
    const hasColonyShip = state.fleets.some((f) => f.empireId === empireId && f.ships.some((s) => s.hullId === 'colony'))
    if (!hasColonyShip && colonyShip && colony.queue.length < 2) {
      commands.push({ type: 'queueShip', colonyId: colony.id, designId: colonyShip.id })
    } else if (destroyer && colony.queue.length < 2) {
      commands.push({ type: 'queueShip', colonyId: colony.id, designId: destroyer.id })
    }
  }
  if (!empire.researching) {
    commands.push({ type: 'setResearch', techId: 'hydroponics' })
  }
  for (const fleet of state.fleets.filter((f) => f.empireId === empireId && f.starId && f.eta <= 0)) {
    const here = state.stars.find((s) => s.id === fleet.starId)
    if (!here) continue
    const colonyHull = fleet.ships.find((s) => s.hullId === 'colony')
    if (colonyHull) {
      const local = here.planets.find((p) => p.kind === 'world' && !p.colonyId && BIOME_DEFS[p.biome].colonizable)
      if (local) {
        commands.push({ type: 'colonize', fleetId: fleet.id, planetId: local.id })
        continue
      }
      const target = nearestStar(state, here.id, fleetFuel(state, fleet) + 0.01, (star) =>
        star.planets.some((p) => p.kind === 'world' && !p.colonyId && BIOME_DEFS[p.biome].colonizable),
      )
      if (target) commands.push({ type: 'moveFleet', fleetId: fleet.id, starId: target })
      continue
    }
    const war = fleet.ships.some((s) => s.hullId !== 'scout' && s.hullId !== 'colony' && s.hullId !== 'outpost')
    if (!war) continue
    const preyColony = state.colonies.find((c) => c.empireId !== empireId)
    const vaultStar = state.stars.find((s) => s.ancientVault)
    const goal =
      state.turn > 8 && vaultStar && !state.colonies.some((c) => c.starId === vaultStar.id && c.empireId === empireId)
        ? vaultStar.id
        : preyColony?.starId
    if (!goal) continue
    const dest = nearestStar(state, here.id, fleetFuel(state, fleet) + 0.01, (star) => star.id === goal) ?? nearestStar(
      state,
      here.id,
      fleetFuel(state, fleet) + 0.01,
      (star) => dist(star, state.stars.find((s) => s.id === goal)!) < dist(here, state.stars.find((s) => s.id === goal)!),
    )
    if (dest) commands.push({ type: 'moveFleet', fleetId: fleet.id, starId: dest })
  }
  return commands
}
