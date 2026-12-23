import {
  ANCIENT_COLOR,
  ANCIENT_EMPIRE_ID,
  MONSTER_BY_HULL,
  MONSTER_COLOR,
  MONSTER_EMPIRE_ID,
  RELIC_TECH_ID,
  VAULT_STAR_NAME,
  VAULT_WORLD_NAME,
  type HullId,
} from '../data'
import { pushNews } from './news'
import { dist, empireById, logLine, starById } from './query'
import { Rng } from './rng'
import type { Empire, Fleet, GameState, Star } from './types'

export function makeAncientEmpire(): Empire {
  return {
    id: ANCIENT_EMPIRE_ID,
    factionId: 'ancient',
    name: 'Ancient Guardian',
    color: ANCIENT_COLOR,
    isPlayer: false,
    treasury: 0,
    research: 0,
    researching: null,
    techs: [],
    designs: [],
    knownStars: [],
    alive: true,
  }
}

export function makeMonsterEmpire(): Empire {
  return {
    id: MONSTER_EMPIRE_ID,
    factionId: 'monster',
    name: 'Space Monsters',
    color: MONSTER_COLOR,
    isPlayer: false,
    treasury: 0,
    research: 0,
    researching: null,
    techs: [],
    designs: [],
    knownStars: [],
    alive: true,
  }
}

function spawnMonsterFleet(state: GameState, hullId: HullId, star: Star, name: string): Fleet {
  const def = MONSTER_BY_HULL[hullId]
  const hp = def?.hp ?? 50
  const fleet: Fleet = {
    id: `flt-${state.nextId++}`,
    name,
    empireId: hullId === 'guardian' ? ANCIENT_EMPIRE_ID : MONSTER_EMPIRE_ID,
    starId: star.id,
    destStarId: null,
    x: star.x,
    y: star.y,
    eta: 0,
    ships: [{ id: `shp-${state.nextId++}`, designId: hullId, hullId, hp, maxHp: hp }],
  }
  state.fleets.push(fleet)
  return fleet
}

export function placeAncientVault(state: GameState, rng: Rng, occupied: Set<string>) {
  const homes = state.colonies.map((c) => starById(state, c.starId))
  const candidates = state.stars
    .filter((s) => !occupied.has(s.id))
    .map((star) => ({
      star,
      score: Math.min(...homes.map((h) => dist(h, star))),
    }))
    .sort((a, b) => b.score - a.score)
  const pick = candidates[0]?.star ?? state.stars[state.stars.length - 1]
  if (!pick) return
  pick.vault = true
  pick.name = VAULT_STAR_NAME
  const world = pick.planets.find((p) => p.biome !== 'gas') ?? pick.planets[0]
  if (world) {
    world.biome = 'terran'
    world.size = 'huge'
    world.special = rng.chance(0.5) ? 'ultraRich' : 'artifacts'
    world.maxPop = 22
    world.name = VAULT_WORLD_NAME
    world.rings = true
    world.terraform = 0
  }
  if (!pick.planets.some((p) => p.special === 'artifacts') && pick.planets[1]) {
    pick.planets[1]!.special = 'artifacts'
    pick.planets[1]!.biome = pick.planets[1]!.biome === 'gas' ? 'barren' : pick.planets[1]!.biome
  }
  state.ancientVaultStarId = pick.id
  spawnMonsterFleet(state, 'guardian', pick, 'Vault Sentinel')
}

export function vaultLocked(state: GameState, starId: string): boolean {
  return state.ancientVaultStarId === starId && !state.ancientVaultConquered
}

export function tickMonsters(state: GameState) {
  if (state.turn >= 6 && state.monstersSpawned < 1) spawnRoamer(state, 'shard')
  if (state.turn >= 10 && state.monstersSpawned < 2) spawnRoamer(state, 'leviathan')
  moveRoamers(state)
  raidColonies(state)
}

function spawnRoamer(state: GameState, hullId: 'shard' | 'leviathan') {
  const rng = new Rng(state.rngState)
  const vaultId = state.ancientVaultStarId
  const edges = state.stars.filter((s) => s.id !== vaultId && !state.colonies.some((c) => c.starId === s.id))
  const star = edges.length ? rng.pick(edges) : rng.pick(state.stars)
  state.rngState = rng.state
  const def = MONSTER_BY_HULL[hullId]
  spawnMonsterFleet(state, hullId, star, def?.name ?? hullId)
  state.monstersSpawned += 1
  const player = empireById(state, state.playerEmpireId)
  if (!player.knownStars.includes(star.id)) player.knownStars.push(star.id)
  pushNews(state, 'monsterSighting', {
    title: `${def?.name ?? 'Space Monster'} Sighted`,
    body: `Long-range scopes catch a ${def?.name ?? 'monster'} near ${star.name}. Colonies down-lane should raise pickets.`,
    impact: `${def?.name ?? 'Monster'} is hunting colonies. Intercept it in tactical combat.`,
    payload: { starId: star.id, hullId },
  })
  logLine(state, `${def?.name ?? 'Monster'} sighted near ${star.name}.`)
}

function moveRoamers(state: GameState) {
  const roamers = state.fleets.filter((f) => f.empireId === MONSTER_EMPIRE_ID && f.starId && f.eta <= 0)
  for (const fleet of roamers) {
    if (!fleet.starId) continue
    const from = starById(state, fleet.starId)
    const prey = state.colonies
      .map((c) => starById(state, c.starId))
      .sort((a, b) => dist(from, a) - dist(from, b))[0]
    if (!prey || prey.id === fleet.starId) continue
    fleet.destStarId = prey.id
    fleet.eta = 1
    fleet.starId = null
  }
}

function raidColonies(state: GameState) {
  for (const fleet of state.fleets) {
    if (fleet.empireId !== MONSTER_EMPIRE_ID || !fleet.starId || fleet.eta > 0) continue
    const defenders = state.fleets.some(
      (f) => f.starId === fleet.starId && f.empireId !== MONSTER_EMPIRE_ID && f.empireId !== ANCIENT_EMPIRE_ID && f.ships.length > 0,
    )
    if (defenders) continue
    const colony = state.colonies.find((c) => c.starId === fleet.starId)
    if (!colony) continue
    colony.pop = Math.max(0.5, colony.pop - 0.8)
    colony.factories = Math.max(0, colony.factories - 0.2)
    logLine(state, `${fleet.name} ravaged ${starById(state, fleet.starId).name}.`)
  }
}

export function onGuardianDefeated(state: GameState, winnerEmpireId: string) {
  if (state.ancientVaultConquered) return
  state.ancientVaultConquered = true
  const winner = state.empires.find((e) => e.id === winnerEmpireId)
  if (winner && !winner.techs.includes(RELIC_TECH_ID)) {
    winner.techs.push(RELIC_TECH_ID)
  }
  const star = state.ancientVaultStarId ? starById(state, state.ancientVaultStarId) : null
  pushNews(state, 'vaultConquered', {
    body: `The guardian lattice over ${star?.name ?? 'the vault'} is dark. Paradise air and relic archives wait under a quiet sky.`,
    impact: `${winner?.name ?? 'The victor'} unlocked the Ancient Relic Codex. ${VAULT_WORLD_NAME} can now be colonized.`,
  })
  logLine(state, `Ancient Vault conquered at ${star?.name ?? 'Reliquary'}.`)
}
