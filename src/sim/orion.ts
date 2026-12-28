import { ANCIENT_HOME_NAME, GUARDIAN_DEFENSE, GUARDIAN_HP, GUARDIAN_ID, TECH_CATALOG, TECH_FIELD_IDS } from '../data'
import { empireById, starById } from './query'
import { fieldLevel } from './techEffects'
import { Rng } from './rng'
import type { GameState, Star } from './types'

export function placeAncientHome(state: GameState, rng: Rng): void {
  const cx = state.width / 2
  const cy = state.height / 2
  const occupied = new Set(state.colonies.map((colony) => colony.starId))
  const ranked = state.stars
    .filter((star) => !occupied.has(star.id))
    .map((star) => ({ star, d: Math.hypot(star.x - cx, star.y - cy) }))
    .sort((a, b) => a.d - b.d)
  const pick = ranked[0]?.star ?? state.stars[0]
  if (!pick) return
  decorateAncient(pick)
  state.ancientStarId = pick.id
  state.guardianAlive = true
  const hp = GUARDIAN_HP[state.difficulty] ?? 8000
  state.fleets.push({
    id: 'fleet-guardian',
    ownerId: GUARDIAN_ID,
    starId: pick.id,
    destStarId: null,
    fromStarId: null,
    x: pick.x,
    y: pick.y,
    ships: { guardian: 1 },
    remaining: 0,
    speed: 0,
    arrived: false,
  })
  void rng
  void hp
}

function decorateAncient(star: Star): void {
  star.name = ANCIENT_HOME_NAME
  star.orion = true
  star.color = 'yellow'
  star.planet = {
    environment: 'terran',
    maxPop: 120,
    baseMaxPop: 120,
    special: 'ultraRich',
    fertile: true,
  }
}

export function guardianStackHp(state: GameState): number {
  return GUARDIAN_HP[state.difficulty] ?? 8000
}

export function guardianDefense(state: GameState): number {
  return GUARDIAN_DEFENSE[state.difficulty] ?? 7
}

export function awardGuardianSpoils(state: GameState, winnerId: string, rng: Rng): string[] {
  const empire = empireById(state, winnerId)
  const star = starById(state, state.ancientStarId)
  if (!empire || !star) return []
  state.guardianAlive = false
  star.orion = false
  state.fleets = state.fleets.filter((fleet) => fleet.ownerId !== GUARDIAN_ID)
  const awarded: string[] = []
  if (!empire.tech.known.includes('death-ray')) {
    empire.tech.known.push('death-ray')
    awarded.push('death-ray')
  }
  const extra = rng.int(2, 3)
  for (let i = 0; i < extra; i += 1) {
    const field = rng.pick(TECH_FIELD_IDS)
    const level = fieldLevel(empire, field)
    const pool = TECH_CATALOG.filter(
      (tech) => tech.field === field && tech.level >= 20 && tech.level <= 50 && tech.level <= level + 25 && !empire.tech.known.includes(tech.id),
    )
    if (pool.length === 0) continue
    const tech = rng.pick(pool)
    empire.tech.known.push(tech.id)
    awarded.push(tech.id)
  }
  if (empire.isPlayer) {
    state.events.push({
      id: `guardian-${state.turn}`,
      turn: state.turn,
      text: `The Ancient Guardian is destroyed. Ancient secrets recovered: ${awarded.join(', ')}.`,
      starId: star.id,
    })
    state.gnnQueue.push({
      kind: 'news',
      title: 'Ancient Homeworld',
      text: `${empire.name} defeated the Guardian of ${star.name}. The world is open for colonization.`,
      starId: star.id,
    })
  }
  return awarded
}
