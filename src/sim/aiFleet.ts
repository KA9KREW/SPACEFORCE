import { WEAPON_BY_ID, type SpecialId } from '../data'
import { launchTransports, orderFleet, redirectFleet } from './fleet'
import { colonyShipId } from './aiDesign'
import { combatShips } from './combat'
import { getLink } from './diplomacy'
import { groundBonus } from './ground'
import {
  canReach,
  colonyAt,
  colonyRebelling,
  dist,
  empireById,
  fuelRange,
  nearestColonyDistance,
  raceOf,
  starById,
} from './query'
import { Rng } from './rng'
import { fieldLevel } from './techEffects'
import type { Colony, Empire, Fleet, GameState, Star } from './types'

const HULL_W: Record<string, number> = { small: 1, medium: 5, large: 25, huge: 125, colony: 5 }
const SPECIAL_SCORE: Record<SpecialId, number> = {
  none: 20,
  ultraPoor: -10,
  poor: 5,
  rich: 50,
  ultraRich: 80,
  artifacts: 35,
}

type Front = { starId: string; relation: number }

function campaignYear(state: GameState): number {
  return state.turn
}

function hullWeight(state: GameState, ownerId: string, designId: string): number {
  if (designId === 'transport') return 5
  const hull = empireById(state, ownerId)?.designs.find((design) => design.id === designId)?.hull ?? 'small'
  return HULL_W[hull] ?? 1
}

/** 1oom turn_p1 ship threat: weapon tech × count, plus shield/hp, plus specials. Bombs ignored. */
export function shipThreat(state: GameState, ownerId: string, designId: string): number {
  const empire = empireById(state, ownerId)
  const design = empire?.designs.find((item) => item.id === designId)
  if (!design) return designId === 'transport' ? 0 : 1
  let value = 0
  for (const mount of design.weapons) {
    const weapon = WEAPON_BY_ID[mount.id]
    if (!weapon || weapon.kind === 'bomb' || weapon.kind === 'bio') continue
    value += weapon.level * mount.count
  }
  if (value !== 0) value += Math.floor(((design.shield + 10) * design.hp) / 50)
  value += design.specials.length * 4
  if (empire && !empire.isPlayer && state.council.convened) value *= 2
  if (empire && !empire.isPlayer && state.finalWar) value *= 2
  return Math.max(1, value)
}

function fleetThreat(state: GameState, fleet: Fleet): number {
  let sum = 0
  for (const [designId, count] of Object.entries(fleet.ships)) {
    if (count <= 0 || designId === 'transport') continue
    sum += shipThreat(state, fleet.ownerId, designId) * count
  }
  return sum
}

function orbitThreat(state: GameState, starId: string, ownerId: string): number {
  return state.fleets
    .filter((fleet) => fleet.ownerId === ownerId && fleet.starId === starId && !fleet.destStarId)
    .reduce((sum, fleet) => sum + fleetThreat(state, fleet), 0)
}

function enemyOrbitThreat(state: GameState, starId: string, empireId: string): number {
  let sum = 0
  for (const fleet of state.fleets) {
    if (fleet.starId !== starId || fleet.ownerId === empireId || fleet.destStarId) continue
    sum += fleetThreat(state, fleet)
  }
  const colony = colonyAt(state, starId)
  if (colony && colony.ownerId !== empireId) {
    const owner = empireById(state, colony.ownerId)
    const weapons = owner ? fieldLevel(owner, 'weapons') : 1
    sum += ((weapons * 5) + (colony.planetShield + 10) * 10) * colony.bases
  }
  return sum
}

function idleFleet(state: GameState, empireId: string, starId: string): Fleet | undefined {
  return state.fleets.find((fleet) => fleet.ownerId === empireId && fleet.starId === starId && !fleet.destStarId)
}

function armedShips(fleet: Fleet): Record<string, number> {
  const send: Record<string, number> = {}
  for (const [designId, count] of Object.entries(fleet.ships)) {
    if (count <= 0 || designId === 'colony' || designId === 'transport') continue
    send[designId] = count
  }
  return send
}

function sendArmed(state: GameState, fleet: Fleet, destStarId: string): boolean {
  const send = armedShips(fleet)
  if (combatShips(send) <= 0) return false
  return orderFleet(state, fleet.id, destStarId, send)
}

function empireCenter(state: GameState, empireId: string): { x: number; y: number } {
  const owned = state.colonies.filter((colony) => colony.ownerId === empireId)
  if (owned.length === 0) return { x: 0, y: 0 }
  let x = 0
  let y = 0
  for (const colony of owned) {
    const star = starById(state, colony.starId)
    if (!star) continue
    x += star.x
    y += star.y
  }
  return { x: x / owned.length, y: y / owned.length }
}

function nearestOwned(state: GameState, empireId: string, point: { x: number; y: number }, preferDefended: boolean): string | null {
  let best: string | null = null
  let bestDist = Infinity
  for (const colony of state.colonies) {
    if (colony.ownerId !== empireId) continue
    const star = starById(state, colony.starId)
    if (!star) continue
    if (preferDefended) {
      const defended = colony.bases > 0 || orbitThreat(state, colony.starId, empireId) > 0
      if (!defended) continue
    }
    const d = dist(star, point)
    if (d < bestDist) {
      bestDist = d
      best = colony.starId
    }
  }
  if (!best && preferDefended) return nearestOwned(state, empireId, point, false)
  return best
}

/** 1oom game_ai_classic_turn_p1_front */
export function findFronts(state: GameState, empire: Empire): Front[] {
  const own = empireCenter(state, empire.id)
  const warp = Math.max(1, empire.designs.reduce((max, design) => Math.max(max, design.warp), 1))
  const merge = warp * 2 + 2
  const fronts: { x: number; y: number; relation: number }[] = []
  for (const other of state.empires) {
    if (other.id === empire.id) continue
    if (!getLink(state, empire.id, other.id).contacted) continue
    const their = empireCenter(state, other.id)
    const x = (their.x * 4 + own.x * 6) / 10
    const y = (their.y * 4 + own.y * 6) / 10
    const relation = Math.min(0, getLink(state, empire.id, other.id).relations)
    const existing = fronts.find((front) => dist(front, { x, y }) <= merge)
    if (existing) existing.relation += relation
    else fronts.push({ x, y, relation })
  }
  if (fronts.length === 0) fronts.push({ x: own.x, y: own.y, relation: 80 })
  const resolved: Front[] = []
  for (const front of fronts) {
    const starId = nearestOwned(state, empire.id, front, true)
    if (!starId) continue
    const same = resolved.find((item) => item.starId === starId)
    if (same) same.relation += front.relation
    else resolved.push({ starId, relation: front.relation })
  }
  return resolved
}

function planetScore(colony: Colony, star: Star, attack: boolean): number {
  const special = SPECIAL_SCORE[star.planet?.special ?? 'none'] ?? 20
  return colony.pop - colony.bases * (attack ? 10 : 5) + special
}

const HOSTILE_ENV = ['barren', 'tundra', 'dead', 'inferno', 'toxic', 'radiated']

/** True when this empire's current colony-ship base can settle the world (1oom have_colony_for / design special). */
export function colonyShipCanSettle(empire: Empire, star: Star): boolean {
  if (!star.planet || star.orion) return false
  if (raceOf(empire).ignoreEnvironment) return true
  const env = star.planet.environment
  if (!HOSTILE_ENV.includes(env)) return true
  const design = empire.designs.find((item) => item.id === colonyShipId(empire)) ?? empire.designs.find((item) => item.specials.some((special) => special.startsWith('colony-')))
  const reach = design?.specials.find((special) => special.startsWith('colony-'))?.replace('colony-', '') ?? 'standard'
  if (reach === 'standard') return false
  return HOSTILE_ENV.indexOf(reach) >= HOSTILE_ENV.indexOf(env)
}

function claimedColonyTargets(state: GameState, empire: Empire): Set<string> {
  const claimed = new Set<string>()
  const colonyId = colonyShipId(empire)
  for (const fleet of state.fleets) {
    if (fleet.ownerId !== empire.id) continue
    if ((fleet.ships[colonyId] ?? 0) <= 0 && (fleet.ships.colony ?? 0) <= 0) continue
    if (fleet.destStarId) claimed.add(fleet.destStarId)
  }
  return claimed
}

function idleFleetsOf(state: GameState, empireId: string): Fleet[] {
  return state.fleets.filter((fleet) => fleet.ownerId === empireId && fleet.starId && !fleet.destStarId)
}

/** 1oom send_scout: unexplored empty worlds in range, skip Orion, send 1/4+1 of a nearby stack. */
function sendScouts(state: GameState, empire: Empire): void {
  const claimed = new Set<string>()
  let scouting = 0
  for (const fleet of state.fleets) {
    if (fleet.ownerId === empire.id && fleet.destStarId) {
      claimed.add(fleet.destStarId)
      scouting += 1
    }
  }
  const year = campaignYear(state)
  const idle = idleFleetsOf(state, empire.id)
  for (const star of state.stars) {
    if (scouting >= 8) break
    if (empire.explored.includes(star.id) || claimed.has(star.id)) continue
    if (star.orion && year < 150) continue
    if (nearestColonyDistance(state, empire.id, star) > fuelRange(empire) + 3.05) continue
    if (state.fleets.some((fleet) => fleet.starId === star.id && fleet.ownerId !== empire.id && combatShips(fleet.ships) > 0)) continue
    let best: Fleet | null = null
    let bestDist = Infinity
    for (const fleet of idle) {
      if (combatShips(fleet.ships) <= 0) continue
      const from = starById(state, fleet.starId)
      if (!from) continue
      const d = dist(from, star)
      if (d < bestDist) {
        bestDist = d
        best = fleet
      }
    }
    if (!best?.starId) continue
    const scoutId = (best.ships.scout ?? 0) > 0 ? 'scout' : Object.keys(best.ships).find((id) => (best!.ships[id] ?? 0) > 0 && id !== 'colony' && id !== 'transport')
    if (!scoutId) continue
    const have = best.ships[scoutId] ?? 0
    const send = Math.max(1, Math.floor(have / 4) + 1)
    if (orderFleet(state, best.id, star.id, { [scoutId]: Math.min(have, send) })) {
      claimed.add(star.id)
      scouting += 1
    }
  }
}

function underdevelopedPause(state: GameState, empire: Empire): boolean {
  if (empire.objective === 'expansionist') return false
  const owned = state.colonies.filter((colony) => colony.ownerId === empire.id)
  if (owned.length === 0) return false
  let developing = 0
  for (const colony of owned) {
    const star = starById(state, colony.starId)
    const maxPop = star?.planet?.maxPop ?? 1
    if (colony.bases < maxPop / 20 && colony.pop < (maxPop * 2) / 3) developing += 1
  }
  if (owned.length / 2 >= developing) return false
  return getLink(state, empire.id, state.playerId).contacted
}

/** 1oom send_colony_ships: first eligible planet in index order the colony base can settle. */
function sendColonyShips(state: GameState, empire: Empire): void {
  if (underdevelopedPause(state, empire)) return
  const colonyId = colonyShipId(empire)
  const claimed = claimedColonyTargets(state, empire)
  const reach = fuelRange(empire)
  for (const star of state.stars) {
    if (colonyAt(state, star.id) || !star.planet) continue
    if (claimed.has(star.id)) continue
    if (star.orion && state.guardianAlive) continue
    if (nearestColonyDistance(state, empire.id, star) > reach + 0.05) continue
    if (!colonyShipCanSettle(empire, star)) continue
    let best: Fleet | null = null
    let bestDist = Infinity
    for (const fleet of state.fleets) {
      if (fleet.ownerId !== empire.id || !fleet.starId || fleet.destStarId) continue
      const have = (fleet.ships[colonyId] ?? 0) + (colonyId === 'colony' ? 0 : fleet.ships.colony ?? 0)
      if (have <= 0) continue
      const from = starById(state, fleet.starId)
      if (!from) continue
      if (!canReach(state, fleet, star)) continue
      const d = dist(from, star)
      if (d < bestDist) {
        bestDist = d
        best = fleet
      }
    }
    if (!best) continue
    const sendId = (best.ships[colonyId] ?? 0) > 0 ? colonyId : 'colony'
    if (orderFleet(state, best.id, star.id, { [sendId]: 1 })) claimed.add(star.id)
  }
}

function needConquer(state: GameState, empire: Empire, rng: Rng): boolean {
  const difficulty = { simple: 0, easy: 1, average: 2, hard: 3, impossible: 4 }[state.difficulty]
  let conquer = rng.int(0, 7 - difficulty) === 0
  for (const star of state.stars) {
    if (colonyAt(state, star.id) || !star.planet) continue
    if (star.orion && state.guardianAlive) continue
    if (colonyShipCanSettle(empire, star)) {
      conquer = false
      break
    }
  }
  if (state.finalWar) conquer = false
  return conquer
}

type AttackTarget = { starId: string; score: number }

/** 1oom planet_w */
function attackTargets(state: GameState, empire: Empire, conquer: boolean): AttackTarget[] {
  const year = campaignYear(state)
  const targets: AttackTarget[] = []
  for (const colony of state.colonies) {
    if (colony.ownerId === empire.id) continue
    const star = starById(state, colony.starId)
    if (!star?.planet) continue
    const link = getLink(state, empire.id, colony.ownerId)
    if (!(link.treaty === 'war' || conquer || state.finalWar)) continue
    if (nearestColonyDistance(state, empire.id, star) > fuelRange(empire) + 0.05) continue
    if (!colonyShipCanSettle(empire, star) && !raceOf(empire).ignoreEnvironment) continue
    if (year <= 120 && star.orion) continue
    targets.push({ starId: colony.starId, score: planetScore(colony, star, true) })
  }
  targets.sort((a, b) => b.score - a.score)
  return targets
}

/** 1oom send_attack: only leave a front when own threat beats defender ships and bases. */
function sendAttacks(state: GameState, empire: Empire, fronts: Front[], targets: AttackTarget[], rng: Rng): void {
  const taken = new Set<string>()
  const launchFrom = new Set(fronts.map((front) => front.starId))
  for (const colony of state.colonies) {
    if (colony.ownerId === empire.id) launchFrom.add(colony.starId)
  }
  for (const starId of launchFrom) {
    const fleet = idleFleet(state, empire.id, starId)
    if (!fleet) continue
    const own = orbitThreat(state, starId, empire.id)
    const from = starById(state, starId)
    if (!from) continue
    for (const target of targets) {
      if (taken.has(target.starId)) continue
      const star = starById(state, target.starId)
      if (!star) continue
      if (dist(from, star) > fuelRange(empire) + 0.05) continue
      const colony = colonyAt(state, target.starId)
      if (!colony) continue
      const link = getLink(state, empire.id, colony.ownerId)
      if (link.treaty === 'alliance' || link.treaty === 'nap') continue
      // At war, press the attack; the 1oom 40% gate otherwise stalls offensives for many turns.
      if (link.treaty !== 'war' && !(rng.int(1, 100) < 40 || targets.length < 2)) continue
      const weight = enemyOrbitThreat(state, target.starId, empire.id)
      if (own <= weight) continue
      if (sendArmed(state, fleet, target.starId)) {
        taken.add(target.starId)
        break
      }
    }
  }
  for (const fleet of [...state.fleets]) {
    if (fleet.ownerId !== empire.id || !fleet.starId || fleet.destStarId) continue
    const colony = colonyAt(state, fleet.starId)
    if (!colony || colony.ownerId === empire.id) continue
    const own = orbitThreat(state, fleet.starId, empire.id)
    const from = starById(state, fleet.starId)
    if (!from) continue
    for (const target of targets) {
      if (taken.has(target.starId) || target.starId === fleet.starId) continue
      const star = starById(state, target.starId)
      if (!star) continue
      if (dist(from, star) > fuelRange(empire) + 0.05) continue
      if (rng.int(1, 100) >= 60) continue
      let weight = 0
      for (const other of state.fleets) {
        if (other.starId !== target.starId || other.ownerId === empire.id) continue
        for (const [designId, count] of Object.entries(other.ships)) {
          weight += count * hullWeight(state, other.ownerId, designId)
        }
      }
      if ((own * 3) / 2 <= weight) continue
      if (sendArmed(state, fleet, target.starId)) {
        taken.add(target.starId)
        break
      }
    }
  }
}

/** Retreat fleets sitting on a world whose defenders outmatch them. */
function retreatSuperior(state: GameState, empire: Empire): void {
  for (const fleet of [...state.fleets]) {
    if (fleet.ownerId !== empire.id || !fleet.starId || fleet.destStarId) continue
    const colony = colonyAt(state, fleet.starId)
    if (colony?.ownerId === empire.id) continue
    const own = orbitThreat(state, fleet.starId, empire.id)
    const enemy = enemyOrbitThreat(state, fleet.starId, empire.id)
    if (enemy <= own) continue
    const from = starById(state, fleet.starId)
    if (!from) continue
    const home = nearestOwned(state, empire.id, from, false)
    if (home && home !== fleet.starId) sendArmed(state, fleet, home)
  }
}

/** 1oom send_defend: incoming fleets/transports raise threat; send a stronger nearby idle fleet. */
function sendDefend(state: GameState, empire: Empire): void {
  const warp = Math.max(1, empire.designs.reduce((max, design) => Math.max(max, design.warp), 1))
  const reach = warp * 6 + 4
  const threat: Record<string, number> = {}
  for (const colony of state.colonies) {
    if (colony.ownerId !== empire.id) continue
    threat[colony.starId] = 0
    if (colony.bases < 5 && orbitThreat(state, colony.starId, empire.id) === 0) threat[colony.starId] = 50
  }
  for (const fleet of state.fleets) {
    if (fleet.ownerId === empire.id || !fleet.destStarId) continue
    if (colonyAt(state, fleet.destStarId)?.ownerId !== empire.id) continue
    threat[fleet.destStarId] = (threat[fleet.destStarId] ?? 0) + fleetThreat(state, fleet) + (fleet.ships.transport ?? 0) * 5
  }
  const defend = state.colonies
    .filter((colony) => colony.ownerId === empire.id && ((orbitThreat(state, colony.starId, empire.id) * 4) / 3) < (threat[colony.starId] ?? 0))
    .map((colony) => colony.starId)
  for (const fleet of [...state.fleets]) {
    if (fleet.ownerId !== empire.id || !fleet.starId || fleet.destStarId) continue
    const held = colonyAt(state, fleet.starId)
    if (held && held.ownerId !== empire.id) continue
    if ((threat[fleet.starId] ?? 0) > 0) continue
    const own = orbitThreat(state, fleet.starId, empire.id)
    if (own <= 0) continue
    const from = starById(state, fleet.starId)
    if (!from) continue
    const target = defend.find((starId) => {
      const star = starById(state, starId)
      return star && dist(from, star) <= reach && (threat[starId] ?? 0) * (5 / 3) < own
    })
    if (!target) continue
    if (sendArmed(state, fleet, target)) threat[target] = 1_000_000_000
  }
}

/** 1oom send_idle: mass leftover fleets at front colonies facing contacted empires. */
function sendIdle(state: GameState, empire: Empire, fronts: Front[]): void {
  if (fronts.length === 0) return
  const enroute = state.fleets.filter((fleet) => fleet.ownerId === empire.id && fleet.destStarId).length
  if (enroute >= 8) return
  const warp = Math.max(1, empire.designs.reduce((max, design) => Math.max(max, design.warp), 1))
  const speed = warp * 4 + 4
  let total = 0
  for (const fleet of state.fleets) {
    if (fleet.ownerId !== empire.id || !fleet.starId) continue
    const colony = colonyAt(state, fleet.starId)
    if (colony && colony.ownerId !== empire.id) continue
    total += fleetThreat(state, fleet)
  }
  let threshold = total / 25
  if (state.council.convened || state.finalWar) threshold /= 2
  const frontIds = new Set(fronts.map((front) => front.starId))
  for (const fleet of [...state.fleets]) {
    if (fleet.ownerId !== empire.id || !fleet.starId || fleet.destStarId) continue
    const held = colonyAt(state, fleet.starId)
    if (held && held.ownerId !== empire.id) continue
    if (frontIds.has(fleet.starId)) continue
    const own = orbitThreat(state, fleet.starId, empire.id)
    if (own < threshold) continue
    const from = starById(state, fleet.starId)
    if (!from) continue
    let best: Front | null = null
    let bestScore = Infinity
    for (const front of fronts) {
      const star = starById(state, front.starId)
      if (!star) continue
      const score = (dist(from, star) * 10) / speed + front.relation
      if (score < bestScore) {
        bestScore = score
        best = front
      }
    }
    if (best && best.starId !== fleet.starId) sendArmed(state, fleet, best.starId)
  }
}

function inboundTransports(state: GameState, empireId: string, starId: string): boolean {
  return state.fleets.some((fleet) => fleet.ownerId === empireId && fleet.destStarId === starId && (fleet.ships.transport ?? 0) > 0)
}

/** Safety margin over the PR #45/#51 ground-force formula, including race and tech. */
export function invasionTroops(state: GameState, attackerId: string, defenderId: string, defenderPop: number): number {
  const attack = Math.max(1, 100 + groundBonus(state, attackerId, false))
  const defend = Math.max(1, 100 + groundBonus(state, defenderId, true))
  return Math.max(1, Math.ceil((defenderPop * defend * 1.5) / attack))
}

function inboundTroopCount(state: GameState, empireId: string, starId: string): number {
  return state.fleets
    .filter((fleet) => fleet.ownerId === empireId && (fleet.destStarId === starId || fleet.starId === starId))
    .reduce((sum, fleet) => sum + (fleet.ships.transport ?? 0), 0)
}

function unloadTransports(state: GameState, fleet: Fleet): void {
  if (!fleet.starId) return
  const colony = colonyAt(state, fleet.starId)
  const troops = fleet.ships.transport ?? 0
  if (!colony || colony.ownerId !== fleet.ownerId || troops <= 0) return
  if (colonyRebelling(colony)) return
  const star = starById(state, fleet.starId)
  const cap = star?.planet?.maxPop ?? colony.pop + troops
  colony.pop = Math.min(cap, colony.pop + troops)
  fleet.ships.transport = 0
}

/** Return or redirect troop fleets that no longer have a valid invasion. */
function pruneStrandedTransports(state: GameState, empire: Empire): void {
  for (const fleet of [...state.fleets]) {
    if (fleet.ownerId !== empire.id) continue
    const troops = fleet.ships.transport ?? 0
    if (troops <= 0) continue
    if (fleet.starId) {
      const colony = colonyAt(state, fleet.starId)
      if (colony?.ownerId === empire.id) {
        if (!colonyRebelling(colony)) unloadTransports(state, fleet)
        continue
      }
      if (!colony) {
        const home = nearestOwned(state, empire.id, starById(state, fleet.starId) ?? { x: fleet.x, y: fleet.y }, false)
        if (home && home !== fleet.starId) orderFleet(state, fleet.id, home, { transport: troops })
        continue
      }
      const needed = invasionTroops(state, empire.id, colony.ownerId, colony.pop)
      const orbit = orbitThreat(state, fleet.starId, empire.id)
      if (orbit <= 0 || colony.bases > 0 || troops < needed) {
        const home = nearestOwned(state, empire.id, starById(state, fleet.starId) ?? { x: fleet.x, y: fleet.y }, false)
        if (home) orderFleet(state, fleet.id, home, { transport: troops })
      }
    } else if (fleet.destStarId) {
      const dest = colonyAt(state, fleet.destStarId)
      if (!dest || (dest.ownerId === empire.id && !colonyRebelling(dest))) {
        const home = nearestOwned(state, empire.id, { x: fleet.x, y: fleet.y }, false)
        if (home) redirectFleet(state, fleet.id, home)
      }
    }
  }
  state.fleets = state.fleets.filter((fleet) => Object.values(fleet.ships).some((count) => count > 0))
}

/** 1oom trans_en, sized with a safety margin over defending troops. */
function sendEnemyTransports(state: GameState, empire: Empire): void {
  pruneStrandedTransports(state, empire)
  const sources = state.colonies.filter((colony) => {
    const star = starById(state, colony.starId)
    const maxPop = star?.planet?.maxPop ?? 0
    return colony.ownerId === empire.id && colony.pop > 20 && colony.pop >= maxPop / 2 && !colonyRebelling(colony)
  })
  const used = new Set<string>()
  for (const colony of state.colonies) {
    if (colony.ownerId === empire.id) continue
    const star = starById(state, colony.starId)
    if (!star) continue
    const link = getLink(state, empire.id, colony.ownerId)
    if (link.treaty === 'alliance') continue
    if (colony.ownerId === state.playerId && link.treaty === 'peace' && link.peaceLeft > 0) continue
    if (!colonyShipCanSettle(empire, star) && !raceOf(empire).ignoreEnvironment) continue
    if (orbitThreat(state, colony.starId, empire.id) <= 0) continue
    if (colony.bases > 0) continue
    if (state.fleets.some((fleet) => fleet.starId === colony.starId && fleet.ownerId === colony.ownerId && combatShips(fleet.ships) > 0)) continue
    const needed = invasionTroops(state, empire.id, colony.ownerId, colony.pop)
    const already = inboundTroopCount(state, empire.id, colony.starId)
    if (already >= needed) continue
    let remaining = needed - already
    const ranked = sources
      .filter((source) => !used.has(source.starId))
      .map((source) => {
        const from = starById(state, source.starId)
        return { source, dist: from ? dist(from, star) : Infinity }
      })
      .filter((item) => item.dist <= fuelRange(empire) + 3.05)
      .sort((a, b) => a.dist - b.dist)
    for (const item of ranked) {
      if (remaining <= 0) break
      const available = Math.max(0, item.source.pop - 1)
      if (available <= 0) continue
      const send = Math.min(available, remaining)
      if (launchTransports(state, empire.id, item.source.starId, colony.starId, send)) {
        used.add(item.source.starId)
        remaining -= send
      }
    }
  }
}

/** Send enough troops, with invasion margin, from nearby colonies to quell a revolt. */
function sendQuellTransports(state: GameState, empire: Empire): void {
  const sources = state.colonies.filter((colony) => colony.ownerId === empire.id && !colonyRebelling(colony) && colony.pop > 1)
  const used = new Set<string>()
  for (const dest of state.colonies) {
    if (dest.ownerId !== empire.id || !colonyRebelling(dest)) continue
    const destStar = starById(state, dest.starId)
    if (!destStar) continue
    const needed = invasionTroops(state, empire.id, empire.id, dest.rebels)
    const already = inboundTroopCount(state, empire.id, dest.starId)
    if (already >= needed) continue
    let remaining = needed - already
    const ranked = sources
      .filter((source) => !used.has(source.starId) && source.starId !== dest.starId)
      .map((source) => {
        const from = starById(state, source.starId)
        return { source, dist: from ? dist(from, destStar) : Infinity }
      })
      .filter((item) => item.dist <= fuelRange(empire) + 3.05)
      .sort((a, b) => a.dist - b.dist)
    for (const item of ranked) {
      if (remaining <= 0) break
      const available = Math.max(0, item.source.pop - 1)
      if (available <= 0) continue
      const send = Math.min(available, remaining)
      if (launchTransports(state, empire.id, item.source.starId, dest.starId, send)) {
        used.add(item.source.starId)
        remaining -= send
      }
    }
  }
}

/** 1oom trans_own: one third of pop from colonies over 75% full to worlds under a third full. */
function sendOwnTransports(state: GameState, empire: Empire): void {
  const dests = state.colonies.filter((colony) => {
    if (colony.ownerId !== empire.id || colonyRebelling(colony)) return false
    const star = starById(state, colony.starId)
    const maxPop = star?.planet?.maxPop ?? 0
    return colony.pop < maxPop / 3
  })
  const sources = state.colonies.filter((colony) => {
    if (colony.ownerId !== empire.id || colonyRebelling(colony)) return false
    const star = starById(state, colony.starId)
    const maxPop = star?.planet?.maxPop ?? 0
    return colony.pop > (maxPop * 3) / 4
  })
  const used = new Set<string>()
  for (const dest of dests) {
    if (inboundTransports(state, empire.id, dest.starId)) continue
    const destStar = starById(state, dest.starId)
    if (!destStar) continue
    const source = sources.find((colony) => {
      if (used.has(colony.starId) || colony.starId === dest.starId) return false
      const from = starById(state, colony.starId)
      return Boolean(from && dist(from, destStar) <= fuelRange(empire) + 2)
    })
    if (!source) continue
    const moving = Math.max(1, Math.floor(source.pop / 3))
    if (launchTransports(state, empire.id, source.starId, dest.starId, moving)) used.add(source.starId)
  }
}

export function moveAiShips(state: GameState, empire: Empire): void {
  const rng = new Rng(state.rngState)
  sendScouts(state, empire)
  let fronts = findFronts(state, empire)
  sendColonyShips(state, empire)
  fronts = findFronts(state, empire)
  const conquer = needConquer(state, empire, rng)
  const targets = attackTargets(state, empire, conquer)
  if (targets.length > 0) sendAttacks(state, empire, fronts, targets, rng)
  retreatSuperior(state, empire)
  sendDefend(state, empire)
  sendIdle(state, empire, fronts)
  sendEnemyTransports(state, empire)
  sendQuellTransports(state, empire)
  sendOwnTransports(state, empire)
  pruneStrandedTransports(state, empire)
  state.rngState = rng.state
}

