import { ENVIRONMENT_DEFS, MAX_DESIGNS, WEAPON_BY_ID } from '../data'
import { canColonize, colonyAt, dist, empireById, fuelRange, nearestColonyDistance, raceOf, starById, starContested } from './query'
import { orderFleet } from './fleet'
import { autoReserveEco, foundColony } from './colony'
import { canFitDesign, colonyEnvOf, designOptions, quoteDesign, type DesignDraft } from './design'
import { getLink } from './diplomacy'
import { combatShips } from './combat'
import type { Empire, GameState } from './types'

export function runAi(state: GameState): void {
  for (const empire of state.empires) {
    if (empire.isPlayer) continue
    designShips(state, empire)
    manageColonies(state, empire.id)
    moveShips(state, empire.id)
    tryColonize(state, empire.id)
  }
}

function designShips(state: GameState, empire: Empire): void {
  const options = designOptions(empire)
  const hull = options.bestWarp >= 3 || empire.tech.known.length > 18 ? 'medium' : 'small'
  const weapon = bestWeapon(options.weapons)
  const draft: DesignDraft = {
    name: hull === 'medium' ? 'War Cruiser' : 'Interceptor',
    hull,
    computer: options.bestComputer,
    shield: options.bestShield,
    ecm: options.bestEcm,
    armor: options.bestArmor,
    engine: options.bestWarp,
    maneuver: Math.min(options.bestWarp, Math.max(1, options.bestComputer)),
    weapons: weapon ? [{ id: weapon, count: hull === 'medium' ? 2 : 1, heavy: false }] : [{ id: 'laser', count: 1, heavy: false }],
    specials: options.specials.includes('battle-scanner') ? ['battle-scanner'] : [],
  }
  fitDraft(empire, draft)
  const quoted = quoteDesign(empire, draft, `ai-${empire.id}-${state.turn}`)
  if (!quoted.legal) return
  const current = bestWarship(empire)
  if (current && quoted.attack + quoted.warp + quoted.hp / 20 <= current.attack + current.warp + current.hp / 20 + 0.2) return
  if (!canFitDesign(empire)) {
    const scrap = empire.designs.find((design) => design.id !== 'scout' && design.id !== 'colony' && design.id !== 'fighter' && design.id !== current?.id)
    if (!scrap) return
    empire.designs = empire.designs.filter((design) => design.id !== scrap.id)
    for (const colony of state.colonies) {
      if (colony.ownerId === empire.id && colony.buildDesignId === scrap.id) colony.buildDesignId = quoted.id
    }
  }
  if (empire.designs.length < MAX_DESIGNS) empire.designs.push(quoted)
}

function fitDraft(empire: Empire, draft: DesignDraft): void {
  for (let guard = 0; guard < 12; guard += 1) {
    const quote = quoteDesign(empire, draft)
    if (quote.legal) return
    const mount = draft.weapons[0]
    if (mount && mount.count > 1) {
      mount.count -= 1
      continue
    }
    if (draft.specials.length > 0) {
      draft.specials = []
      continue
    }
    if (draft.shield > 0) {
      draft.shield = 0
      continue
    }
    if (draft.ecm > 0) {
      draft.ecm = 0
      continue
    }
    if (draft.computer > 1) {
      draft.computer = 1
      continue
    }
    draft.armor = 'titanium'
  }
}

function bestWeapon(ids: string[]): string | null {
  let best: string | null = ids.includes('laser') ? 'laser' : ids[0] ?? 'laser'
  let score = 0
  for (const id of ids) {
    const weapon = WEAPON_BY_ID[id]
    if (!weapon) continue
    const value = weapon.max * weapon.shots + weapon.level
    if (value >= score) {
      score = value
      best = id
    }
  }
  return best
}

function bestWarship(empire: Empire) {
  return empire.designs
    .filter((design) => design.weapons.length > 0)
    .sort((a, b) => b.attack + b.warp + b.hp / 20 - (a.attack + a.warp + a.hp / 20))[0]
}

function manageColonies(state: GameState, empireId: string): void {
  const empire = empireById(state, empireId)
  if (!empire) return
  const warship = bestWarship(empire)
  const expandTarget = pickColonyTarget(state, empireId, state.colonies.find((colony) => colony.ownerId === empireId)?.starId ?? '')
  const colonyShips = state.fleets.filter((fleet) => fleet.ownerId === empireId).reduce((sum, fleet) => sum + (fleet.ships.colony ?? 0), 0)
  const needColonyShip = Boolean(expandTarget) && colonyShips < 2
  const atWar = state.empires.some((other) => other.id !== empireId && getLink(state, empireId, other.id).treaty === 'war')
  for (const colony of state.colonies) {
    if (colony.ownerId !== empireId) continue
    const star = starById(state, colony.starId)
    if (!star?.planet) continue
    const developed = colony.factories >= colony.pop * 2 && colony.pop >= star.planet.maxPop * 0.8
    if (colony.justColonized || colony.pop < 20) {
      colony.sliders = { ship: 12, def: 0, ind: 54, eco: 24, tech: 10 }
      colony.buildDesignId = needColonyShip ? 'colony' : 'scout'
    } else if (!developed) {
      colony.sliders = { ship: needColonyShip ? 28 : 18, def: 6, ind: needColonyShip ? 38 : 48, eco: 14, tech: 14 }
      colony.buildDesignId = needColonyShip ? 'colony' : colony.pop > 30 ? 'scout' : 'fighter'
    } else if (needColonyShip) {
      colony.sliders = { ship: 36, def: 8, ind: 12, eco: 12, tech: 32 }
      colony.buildDesignId = 'colony'
    } else if (atWar || empire.objective === 'militarist') {
      colony.sliders = { ship: 45, def: 12, ind: 8, eco: 10, tech: 25 }
      colony.buildDesignId = warship?.id ?? 'fighter'
    } else {
      colony.sliders = { ship: 28, def: 10, ind: 10, eco: 12, tech: 40 }
      colony.buildDesignId = warship && colony.pop > 40 ? warship.id : 'scout'
    }
    colony.justColonized = false
  }
  const contacted = state.empires.some((other) => other.id !== empireId && getLink(state, empireId, other.id).contacted)
  if (!contacted || fuelRange(empire) < 6) {
    empire.tech.sliders = { computers: 12, construction: 14, forceFields: 10, planetology: 16, propulsion: 32, weapons: 16 }
  } else if (empire.objective === 'technologist') empire.tech.sliders = { computers: 22, construction: 12, forceFields: 12, planetology: 12, propulsion: 16, weapons: 26 }
  else if (empire.objective === 'militarist') empire.tech.sliders = { computers: 14, construction: 18, forceFields: 16, planetology: 10, propulsion: 16, weapons: 26 }
  else if (empire.objective === 'expansionist') empire.tech.sliders = { computers: 12, construction: 16, forceFields: 10, planetology: 24, propulsion: 22, weapons: 16 }
}

function moveShips(state: GameState, empireId: string): void {
  const empire = empireById(state, empireId)
  if (!empire) return
  const claimed = new Set<string>()
  for (const fleet of [...state.fleets]) {
    if (fleet.ownerId !== empireId || !fleet.starId || fleet.destStarId) continue
    const scouts = fleet.ships.scout ?? 0
    if (scouts > 0) {
      const target = pickScoutTarget(state, empireId, fleet.starId, claimed)
      if (target) {
        claimed.add(target)
        orderFleet(state, fleet.id, target, { scout: 1, colony: 0 })
      }
    }
    const liveColony = state.fleets.find((item) => item.ownerId === empireId && item.starId === fleet.starId && (item.ships.colony ?? 0) > 0)
    if (liveColony) {
      const target = pickColonyTarget(state, empireId, liveColony.starId!)
      if (target) orderFleet(state, liveColony.id, target, { colony: 1 })
    }
    const warTarget = pickWarTarget(state, empireId, fleet.starId)
    if (warTarget) {
      const live = state.fleets.find((item) => item.ownerId === empireId && item.starId === fleet.starId && !item.destStarId)
      if (!live) continue
      const send: Record<string, number> = {}
      for (const [designId, count] of Object.entries(live.ships)) {
        if (count <= 0 || designId === 'scout' || designId === 'colony' || designId === 'transport') continue
        send[designId] = count
      }
      if (combatShips(send) >= 2) orderFleet(state, live.id, warTarget, send)
    }
  }
}

function pickScoutTarget(state: GameState, empireId: string, fromId: string, claimed: Set<string>): string | null {
  const from = starById(state, fromId)
  const empire = empireById(state, empireId)
  if (!from || !empire) return null
  const options = state.stars
    .filter((star) => !empire.explored.includes(star.id) && !claimed.has(star.id))
    .map((star) => ({ star, range: nearestColonyDistance(state, empireId, star), d: dist(from, star) }))
    .filter((item) => item.range <= fuelRange(empire) + 3.05)
    .sort((a, b) => a.d - b.d)
  return options[0]?.star.id ?? null
}

function pickColonyTarget(state: GameState, empireId: string, fromId: string): string | null {
  const from = starById(state, fromId)
  const empire = empireById(state, empireId)
  if (!empire) return null
  const reach = fuelRange(empire)
  const options = state.stars
    .filter((star) => !colonyAt(state, star.id) && star.planet && (empire.explored.includes(star.id) ? canColonize(empire, star) : true))
    .map((star) => ({
      star,
      range: nearestColonyDistance(state, empireId, star),
      d: from ? dist(from, star) : 0,
      score: (star.planet?.maxPop ?? 0) + (empire.explored.includes(star.id) ? 20 : 0),
    }))
    .filter((item) => item.range <= reach + 0.05)
    .sort((a, b) => b.score - a.score || a.d - b.d)
  return options[0]?.star.id ?? null
}

function pickWarTarget(state: GameState, empireId: string, fromId: string): string | null {
  const from = starById(state, fromId)
  const empire = empireById(state, empireId)
  if (!from || !empire) return null
  const enemies = state.colonies.filter((colony) => {
    if (colony.ownerId === empireId) return false
    const link = getLink(state, empireId, colony.ownerId)
    return link.treaty === 'war' || ((empire.personality === 'aggressive' || empire.personality === 'ruthless') && link.relations < -20 && link.contacted)
  })
  const options = enemies
    .map((colony) => {
      const star = starById(state, colony.starId)
      return star ? { star, range: nearestColonyDistance(state, empireId, star), d: dist(from, star) } : null
    })
    .filter((item): item is { star: NonNullable<ReturnType<typeof starById>>; range: number; d: number } => Boolean(item))
    .filter((item) => item.range <= fuelRange(empire) + 0.05)
    .sort((a, b) => a.d - b.d)
  return options[0]?.star.id ?? null
}

function tryColonize(state: GameState, empireId: string): void {
  const empire = empireById(state, empireId)
  if (!empire) return
  for (const fleet of state.fleets) {
    if (fleet.ownerId !== empireId || !fleet.starId) continue
    if ((fleet.ships.colony ?? 0) <= 0) continue
    const star = starById(state, fleet.starId)
    if (!star || colonyAt(state, star.id) || !canColonize(empire, star)) continue
    if (starContested(state, star.id, empireId)) continue
    if (!fleetCanSettle(state, fleet, star.id)) continue
    const founded = foundColony(state, star.id, empireId, star.name)
    autoReserveEco(state, founded)
    fleet.ships.colony = (fleet.ships.colony ?? 1) - 1
    state.events.push({
      id: `ai-col-${state.turn}-${star.id}`,
      turn: state.turn,
      text: `${empire.name} founded a colony on ${star.name}.`,
      starId: star.id,
    })
  }
}

function fleetCanSettle(state: GameState, fleet: { ownerId: string; ships: Record<string, number> }, starId: string): boolean {
  const empire = empireById(state, fleet.ownerId)
  const star = starById(state, starId)
  if (!empire || !star?.planet) return false
  if (raceOf(empire).ignoreEnvironment || !ENVIRONMENT_DEFS[star.planet.environment].hostile) return true
  const order = ['barren', 'tundra', 'dead', 'inferno', 'toxic', 'radiated']
  const need = order.indexOf(star.planet.environment)
  for (const [designId, count] of Object.entries(fleet.ships)) {
    if (count <= 0) continue
    const design = empire.designs.find((item) => item.id === designId)
    if (!design) continue
    const reach = colonyEnvOf(design.specials)
    if (reach === 'standard') continue
    if (order.indexOf(reach) >= need) return true
  }
  return false
}

export function playerColonizeReady(state: GameState): { starId: string; fleetId: string } | null {
  const player = state.playerId
  for (const fleet of state.fleets) {
    if (fleet.ownerId !== player || !fleet.starId) continue
    if ((fleet.ships.colony ?? 0) <= 0) continue
    const star = starById(state, fleet.starId)
    const empire = empireById(state, player)
    if (!star || !empire || colonyAt(state, star.id) || !canColonize(empire, star)) continue
    if (starContested(state, star.id, player)) continue
    if (!fleetCanSettle(state, fleet, star.id)) continue
    return { starId: star.id, fleetId: fleet.id }
  }
  return null
}
