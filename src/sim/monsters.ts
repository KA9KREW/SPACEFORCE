import {
  ANCIENT_RELIC_TECH,
  ANCIENT_VAULT_NAME,
  GUARDIAN_COLOR,
  GUARDIAN_EMPIRE_ID,
  MONSTER_BY_ID,
  MONSTER_COLOR,
  MONSTER_EMPIRE_ID,
  SIZE_MAX_POP,
  type MonsterKind,
} from '../data'
import { dist, logLine, starById } from './query'
import { pushMilestone } from './news'
import { Rng } from './rng'
import type { Empire, Fleet, GameState, Star } from './types'

function monsterEmpire(id: string, name: string, color: string, factionId: Empire['factionId']): Empire {
  return {
    id,
    factionId,
    name,
    color,
    isPlayer: false,
    treasury: 0,
    research: 0,
    researching: null,
    techs: [],
    designs: [],
    knownStars: [],
    alive: true,
    traitIds: [],
    bonuses: { growth: 1, industry: 1, research: 1, combat: 1, diplomacy: 1, food: 1 },
    freighters: { total: 0, inUse: 0 },
    portraitId: 'custom',
  }
}

function spawnMonsterFleet(state: GameState, empireId: string, star: Star, kind: MonsterKind, name: string): Fleet {
  const def = MONSTER_BY_ID[kind]
  const fleet: Fleet = {
    id: `flt-${state.nextId++}`,
    name,
    empireId,
    starId: star.id,
    destStarId: null,
    x: star.x,
    y: star.y,
    eta: 0,
    admiralId: null,
    ships: [
      {
        id: `shp-${state.nextId++}`,
        designId: kind,
        hullId: 'battleship',
        hp: def.hp,
        maxHp: def.hp,
        unitKind: kind,
      },
    ],
  }
  state.fleets.push(fleet)
  return fleet
}

export function placeAncientVault(state: GameState, playerStar: Star) {
  const occupied = new Set(state.colonies.map((c) => c.starId))
  const ranked = state.stars
    .filter((s) => s.id !== playerStar.id && !occupied.has(s.id))
    .sort((a, b) => dist(playerStar, b) - dist(playerStar, a))
  const vault = ranked[0]
  if (!vault) return
  vault.ancientVault = true
  vault.name = ANCIENT_VAULT_NAME
  const world = vault.planets.find((p) => p.biome !== 'gas') ?? vault.planets[0]
  if (world) {
    world.biome = 'terran'
    world.size = 'huge'
    world.special = 'ultraRich'
    world.maxPop = SIZE_MAX_POP.huge
    world.name = `${ANCIENT_VAULT_NAME} Prime`
    world.rings = true
    if (vault.planets[1]) {
      vault.planets[1].special = 'artifacts'
      vault.planets[1].biome = vault.planets[1].biome === 'gas' ? 'ocean' : vault.planets[1].biome
    }
  }
  state.ancientVaultStarId = vault.id
  if (!state.empires.some((e) => e.id === GUARDIAN_EMPIRE_ID)) {
    state.empires.push(monsterEmpire(GUARDIAN_EMPIRE_ID, 'Orion Guardian', GUARDIAN_COLOR, 'guardian'))
  }
  spawnMonsterFleet(state, GUARDIAN_EMPIRE_ID, vault, 'guardian', 'Orion Guardian')
}

export function ensureMonsterEmpire(state: GameState) {
  if (!state.empires.some((e) => e.id === MONSTER_EMPIRE_ID)) {
    state.empires.push(monsterEmpire(MONSTER_EMPIRE_ID, 'Space Monsters', MONSTER_COLOR, 'monster'))
  }
}

function nearestColonyStar(state: GameState, from: Star): Star | null {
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

export function spawnRoamingMonster(state: GameState, kind: MonsterKind) {
  ensureMonsterEmpire(state)
  const playerColony = state.colonies.find((c) => c.empireId === state.playerEmpireId)
  if (!playerColony) return
  const home = starById(state, playerColony.starId)
  const rng = new Rng(state.rngState)
  const candidates = state.stars.filter((s) => s.id !== home.id && !s.ancientVault)
  const far = candidates.sort((a, b) => dist(home, b) - dist(home, a))
  const star = far[Math.min(2, far.length - 1)] ?? rng.pick(state.stars)
  state.rngState = rng.state
  const def = MONSTER_BY_ID[kind]
  spawnMonsterFleet(state, MONSTER_EMPIRE_ID, star, kind, def.name)
  state.monstersSpawned += 1
  const player = state.empires.find((e) => e.id === state.playerEmpireId)
  if (player && !player.knownStars.includes(star.id)) player.knownStars.push(star.id)
  pushMilestone(state, 'monsterSighting', {
    onceKey: `monster-${kind}-${state.monstersSpawned}`,
    body: `${def.name} broke from deep space near ${star.name} and is tracking colony heat.`,
    impact: `${def.desc} Intercept it in tactical combat before it reaches a world.`,
  })
  logLine(state, `${def.name} sighted near ${star.name}.`)
}

export function tickMonsters(state: GameState) {
  if (state.turn === 12 && state.monstersSpawned < 1) spawnRoamingMonster(state, 'crystal')
  if (state.turn === 18 && state.monstersSpawned < 2) spawnRoamingMonster(state, 'dragon')
  if (state.turn === 24 && state.monstersSpawned < 3) spawnRoamingMonster(state, 'eel')
  if (state.turn === 30 && state.monstersSpawned < 4) spawnRoamingMonster(state, 'amoeba')

  for (const fleet of state.fleets) {
    if (fleet.empireId !== MONSTER_EMPIRE_ID) continue
    if (fleet.eta > 0 || !fleet.starId) continue
    const here = starById(state, fleet.starId)
    const prey = nearestColonyStar(state, here)
    if (!prey || prey.id === here.id) {
      const colony = state.colonies.find((c) => c.starId === here.id && c.empireId === state.playerEmpireId)
      if (colony) {
        colony.pop = Math.max(1, colony.pop - 0.8)
        logLine(state, `${fleet.name} ravaged ${here.name}.`)
      }
      continue
    }
    const distance = dist(here, prey)
    fleet.destStarId = prey.id
    fleet.eta = Math.max(1, Math.ceil(distance / 18))
    fleet.starId = null
  }
}

export function grantVaultReward(state: GameState) {
  if (state.guardianDefeated) return
  state.guardianDefeated = true
  const player = state.empires.find((e) => e.id === state.playerEmpireId)
  if (player && !player.techs.includes(ANCIENT_RELIC_TECH)) {
    player.techs.push(ANCIENT_RELIC_TECH)
    player.research += 40
  }
  state.fleets = state.fleets.filter((f) => f.empireId !== GUARDIAN_EMPIRE_ID)
  const guardian = state.empires.find((e) => e.id === GUARDIAN_EMPIRE_ID)
  if (guardian) guardian.alive = false
  pushMilestone(state, 'vaultConquered')
  logLine(state, 'The Orion Guardian is destroyed. Aether Vault is open.')
}

export function vaultLocked(state: GameState, starId: string) {
  return Boolean(state.ancientVaultStarId === starId && !state.guardianDefeated)
}
